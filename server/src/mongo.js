const mongoose = require('mongoose');
const { RDA_COLUMNS } = require('./columnMapping');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/rda_fleet';

function cleanVal(v) {
  if (v === undefined || v === null) return '';
  return String(v).trim();
}

const vehicleFields = {};
for (const col of RDA_COLUMNS) {
  vehicleFields[col.key] = { type: String, default: '' };
}

const vehicleSchema = new mongoose.Schema(
  {
    ...vehicleFields,
    source_sheet: { type: String, default: '' },
    is_demo: { type: Number, default: 0 },
  },
  {
    collection: 'vehicles',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

vehicleSchema.index({ registration_number: 1 });
vehicleSchema.index({ assets_code: 1 });
vehicleSchema.index({ province: 1 });
vehicleSchema.index({ condition_status: 1 });

const vehicleHistorySchema = new mongoose.Schema(
  {
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    event_type: { type: String, required: true, default: 'GENERAL_UPDATE' },
    event_date: { type: String, default: '' },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    from_location: { type: String, default: '' },
    to_location: { type: String, default: '' },
    officer_or_driver: { type: String, default: '' },
    workshop_or_entity: { type: String, default: '' },
    cost_rs: { type: String, default: '' },
    recorded_by: { type: String, default: 'System' },
  },
  {
    collection: 'vehicle_history',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

vehicleHistorySchema.index({ vehicle_id: 1, event_date: -1 });

const importBatchSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    sheets_imported: { type: String, default: '' },
    rows_inserted: { type: Number, default: 0 },
    rows_updated: { type: Number, default: 0 },
    rows_skipped: { type: Number, default: 0 },
    duplicate_mode: { type: String, default: 'update' },
  },
  {
    collection: 'import_batches',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

const appMetaSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: String, default: '' },
  },
  { collection: 'app_meta' }
);

const Vehicle = mongoose.models.Vehicle || mongoose.model('Vehicle', vehicleSchema);
const VehicleHistory =
  mongoose.models.VehicleHistory || mongoose.model('VehicleHistory', vehicleHistorySchema);
const ImportBatch =
  mongoose.models.ImportBatch || mongoose.model('ImportBatch', importBatchSchema);
const AppMeta = mongoose.models.AppMeta || mongoose.model('AppMeta', appMetaSchema);

function serializeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.id = String(obj._id);
  delete obj._id;
  delete obj.__v;
  if (obj.vehicle_id && typeof obj.vehicle_id === 'object' && obj.vehicle_id._id) {
    obj.vehicle_id = String(obj.vehicle_id._id);
  } else if (obj.vehicle_id) {
    obj.vehicle_id = String(obj.vehicle_id);
  }
  if (obj.created_at instanceof Date) obj.created_at = obj.created_at.toISOString();
  if (obj.updated_at instanceof Date) obj.updated_at = obj.updated_at.toISOString();
  return obj;
}

function buildInitialHistoryDocs(vehicleId, data, recordedBy = 'System') {
  const events = [];

  if (cleanVal(data.date_reg_sri_lanka)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'REGISTRATION',
      event_date: cleanVal(data.date_reg_sri_lanka),
      title: 'Registered in Sri Lanka',
      description: `Vehicle ${cleanVal(data.registration_number) || 'record'} registered in Sri Lanka (${cleanVal(data.make_model) || 'RDA Vehicle'}).`,
      from_location: '',
      to_location: '',
      officer_or_driver: '',
      workshop_or_entity: 'Department of Motor Traffic (DMT)',
      recorded_by: recordedBy,
    });
  }

  if (cleanVal(data.received_from_project) || cleanVal(data.received_dated_rda)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'HANDOVER',
      event_date: cleanVal(data.received_dated_rda) || cleanVal(data.date_taken_over_rda) || '',
      title: 'Received from Project',
      description: cleanVal(data.received_from_project)
        ? `Received from project: ${cleanVal(data.received_from_project)}.`
        : 'Vehicle received into RDA inventory.',
      from_location: cleanVal(data.received_from_project),
      to_location: cleanVal(data.location_1) || cleanVal(data.current_location),
      officer_or_driver: '',
      workshop_or_entity: cleanVal(data.ownership) || 'RDA',
      recorded_by: recordedBy,
    });
  }

  if (cleanVal(data.date_taken_over_rda)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'TAKEN_OVER',
      event_date: cleanVal(data.date_taken_over_rda),
      title: 'Taken Over by RDA',
      description: `Officially taken over by Road Development Authority. Assets Code: ${cleanVal(data.assets_code) || 'N/A'}.`,
      from_location: cleanVal(data.received_from_project),
      to_location: cleanVal(data.location_1) || cleanVal(data.division) || cleanVal(data.province),
      officer_or_driver: '',
      workshop_or_entity: 'Road Development Authority',
      recorded_by: recordedBy,
    });
  }

  const locChain = [
    cleanVal(data.location_1),
    cleanVal(data.location_2),
    cleanVal(data.current_location),
  ].filter(Boolean);

  if (locChain.length >= 2) {
    for (let i = 1; i < locChain.length; i++) {
      if (locChain[i] !== locChain[i - 1]) {
        events.push({
          vehicle_id: vehicleId,
          event_type: 'LOCATION_TRANSFER',
          event_date: cleanVal(data.reg_date),
          title: `Transferred to ${locChain[i]}`,
          description: `Recorded location progression from ${locChain[i - 1]} to ${locChain[i]}.`,
          from_location: locChain[i - 1],
          to_location: locChain[i],
          officer_or_driver: cleanVal(data.driver),
          workshop_or_entity: cleanVal(data.division) || cleanVal(data.province),
          recorded_by: recordedBy,
        });
      }
    }
  } else if (cleanVal(data.current_location)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'LOCATION_TRANSFER',
      event_date: cleanVal(data.reg_date) || cleanVal(data.date_taken_over_rda),
      title: `Stationed at ${cleanVal(data.current_location)}`,
      description: `Current stationed location: ${cleanVal(data.current_location)}${cleanVal(data.division) ? ` (${cleanVal(data.division)})` : ''}.`,
      from_location: '',
      to_location: cleanVal(data.current_location),
      officer_or_driver: cleanVal(data.driver),
      workshop_or_entity: cleanVal(data.ho_project_plant_emu),
      recorded_by: recordedBy,
    });
  }

  if (
    cleanVal(data.assigned_status).toLowerCase() === 'yes' ||
    cleanVal(data.assigned_person_name) ||
    cleanVal(data.assigned_designation)
  ) {
    const assignee = [cleanVal(data.assigned_person_name), cleanVal(data.assigned_designation)]
      .filter(Boolean)
      .join(' — ');
    events.push({
      vehicle_id: vehicleId,
      event_type: 'ASSIGNMENT',
      event_date: cleanVal(data.reg_date),
      title: 'Vehicle Assigned',
      description: `Assigned${assignee ? ` to ${assignee}` : ''}${cleanVal(data.driver) ? ` | Driver: ${cleanVal(data.driver)}` : ''}.`,
      from_location: '',
      to_location: cleanVal(data.current_location) || cleanVal(data.division),
      officer_or_driver: assignee || cleanVal(data.driver),
      workshop_or_entity: cleanVal(data.pd_ce_ee),
      recorded_by: recordedBy,
    });
  }

  if (cleanVal(data.under_repair).toLowerCase() === 'yes' || cleanVal(data.repaired_at)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'REPAIR_START',
      event_date: '',
      title:
        cleanVal(data.under_repair).toLowerCase() === 'yes'
          ? 'Currently Under Repair'
          : 'Repair Record Logged',
      description: cleanVal(data.repaired_at)
        ? `Repair / service workshop: ${cleanVal(data.repaired_at)}.`
        : 'Flagged as under repair in registry.',
      from_location: cleanVal(data.current_location),
      to_location: cleanVal(data.repaired_at),
      officer_or_driver: cleanVal(data.driver),
      workshop_or_entity: cleanVal(data.repaired_at),
      recorded_by: recordedBy,
    });
  }

  if (cleanVal(data.disposal_file_comment)) {
    events.push({
      vehicle_id: vehicleId,
      event_type: 'DISPOSAL',
      event_date: '',
      title: 'Disposal File Note',
      description: cleanVal(data.disposal_file_comment),
      from_location: cleanVal(data.current_location),
      to_location: '',
      officer_or_driver: '',
      workshop_or_entity: 'RDA Disposal Committee',
      recorded_by: recordedBy,
    });
  }

  return events;
}

async function generateInitialHistoryEvents(vehicleId, data, recordedBy = 'System') {
  const docs = buildInitialHistoryDocs(vehicleId, data, recordedBy);
  if (docs.length > 0) {
    await VehicleHistory.insertMany(docs);
  }
}

let isConnected = false;
async function connectMongo() {
  if (isConnected) return mongoose.connection;
  await mongoose.connect(MONGO_URI);
  isConnected = true;
  return mongoose.connection;
}

module.exports = {
  mongoose,
  MONGO_URI,
  connectMongo,
  Vehicle,
  VehicleHistory,
  ImportBatch,
  AppMeta,
  cleanVal,
  serializeDoc,
  buildInitialHistoryDocs,
  generateInitialHistoryEvents,
};
