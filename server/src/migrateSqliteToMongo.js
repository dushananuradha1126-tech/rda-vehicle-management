const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const { RDA_COLUMNS } = require('./columnMapping');
const {
  connectMongo,
  mongoose,
  Vehicle,
  VehicleHistory,
  ImportBatch,
  AppMeta,
  cleanVal,
} = require('./mongo');

const SQLITE_PATH = path.join(__dirname, '..', 'data', 'rda_fleet.sqlite');

async function migrate() {
  if (!fs.existsSync(SQLITE_PATH)) {
    console.log('No SQLite database found at', SQLITE_PATH);
    return;
  }

  await connectMongo();
  const sqlite = new DatabaseSync(SQLITE_PATH);

  const sqliteVehicles = sqlite.prepare('SELECT * FROM vehicles ORDER BY id ASC').all();
  const sqliteHistory = sqlite.prepare('SELECT * FROM vehicle_history ORDER BY id ASC').all();
  const sqliteBatches = sqlite.prepare('SELECT * FROM import_batches ORDER BY id ASC').all();

  console.log(
    `SQLite source: ${sqliteVehicles.length} vehicles, ${sqliteHistory.length} history rows, ${sqliteBatches.length} import batches.`
  );

  const existingMongoCount = await Vehicle.countDocuments({});
  if (existingMongoCount > 0) {
    console.log(`MongoDB already has ${existingMongoCount} vehicles. Skipping duplicate migration.`);
    await mongoose.disconnect();
    return;
  }

  const colKeys = RDA_COLUMNS.map((c) => c.key);
  const idMap = new Map();

  // Batch insert vehicles while preserving order so we can map SQLite id -> Mongo _id
  const CHUNK_SIZE = 500;
  for (let i = 0; i < sqliteVehicles.length; i += CHUNK_SIZE) {
    const chunk = sqliteVehicles.slice(i, i + CHUNK_SIZE);
    const docsToInsert = chunk.map((row) => {
      const doc = {
        source_sheet: cleanVal(row.source_sheet),
        is_demo: Number(row.is_demo || 0),
      };
      for (const k of colKeys) {
        doc[k] = cleanVal(row[k]);
      }
      return doc;
    });

    const inserted = await Vehicle.insertMany(docsToInsert, { ordered: true });
    for (let j = 0; j < chunk.length; j++) {
      idMap.set(chunk[j].id, inserted[j]._id);
    }
  }

  // Batch insert history rows linked to new Mongo vehicle ObjectIds
  const historyDocs = [];
  for (const h of sqliteHistory) {
    const mongoVehId = idMap.get(h.vehicle_id);
    if (!mongoVehId) continue;
    historyDocs.push({
      vehicle_id: mongoVehId,
      event_type: cleanVal(h.event_type) || 'GENERAL_UPDATE',
      event_date: cleanVal(h.event_date),
      title: cleanVal(h.title) || 'Event',
      description: cleanVal(h.description),
      from_location: cleanVal(h.from_location),
      to_location: cleanVal(h.to_location),
      officer_or_driver: cleanVal(h.officer_or_driver),
      workshop_or_entity: cleanVal(h.workshop_or_entity),
      cost_rs: cleanVal(h.cost_rs),
      recorded_by: cleanVal(h.recorded_by) || 'System',
    });
  }

  for (let i = 0; i < historyDocs.length; i += 1000) {
    const chunk = historyDocs.slice(i, i + 1000);
    await VehicleHistory.insertMany(chunk, { ordered: false });
  }

  if (sqliteBatches.length > 0) {
    const batchDocs = sqliteBatches.map((b) => ({
      filename: cleanVal(b.filename),
      sheets_imported: cleanVal(b.sheets_imported),
      rows_inserted: Number(b.rows_inserted || 0),
      rows_updated: Number(b.rows_updated || 0),
      rows_skipped: Number(b.rows_skipped || 0),
      duplicate_mode: cleanVal(b.duplicate_mode) || 'update',
    }));
    await ImportBatch.insertMany(batchDocs, { ordered: true });
  }

  await AppMeta.updateOne(
    { key: 'initial_seed_done' },
    { $set: { value: '1' } },
    { upsert: true }
  );

  console.log(
    `Migration complete! MongoDB now has ${await Vehicle.countDocuments({})} vehicles and ${await VehicleHistory.countDocuments({})} history events.`
  );
  await mongoose.disconnect();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
