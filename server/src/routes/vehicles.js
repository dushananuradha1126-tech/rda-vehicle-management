const express = require('express');
const router = express.Router();
const {
  mongoose,
  Vehicle,
  VehicleHistory,
  ImportBatch,
  AppMeta,
  cleanVal,
  serializeDoc,
  generateInitialHistoryEvents,
} = require('../mongo');
const { RDA_COLUMNS } = require('../columnMapping');

const ALLOWED_KEYS = RDA_COLUMNS.map((c) => c.key);

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMongoFilter(query = {}) {
  const andConditions = [];

  if (query.q && String(query.q).trim() !== '') {
    const regex = new RegExp(escapeRegex(String(query.q).trim()), 'i');
    const searchCols = [
      'serial_no',
      'assets_code',
      'registration_number',
      'make_model',
      'type',
      'chassis_no',
      'engine_no',
      'year_of_manufacture',
      'type_of_vehicle',
      'driver',
      'assigned_person_name',
      'assigned_designation',
      'province',
      'division',
      'ho_project_plant_emu',
      'location',
      'location_1',
      'location_2',
      'current_location',
      'repaired_at',
      'disposal_file_comment',
      'remarks',
      'remarks_ranga',
      'received_from_project',
      'source_sheet',
    ];
    andConditions.push({
      $or: searchCols.map((c) => ({ [c]: regex })),
    });
  }

  const specialHandledKeys = new Set(['under_repair', 'assigned_status']);
  const filterableKeys = [...ALLOWED_KEYS, 'source_sheet'].filter(
    (k) => !specialHandledKeys.has(k)
  );

  for (const field of filterableKeys) {
    if (query[field] && String(query[field]).trim() !== '') {
      const val = String(query[field]).trim();
      andConditions.push({
        [field]: new RegExp(`^\\s*${escapeRegex(val)}\\s*$`, 'i'),
      });
    }
  }

  if (query.under_repair === 'Yes') {
    andConditions.push({ under_repair: /^\s*yes\s*$/i });
  } else if (query.under_repair === 'No') {
    andConditions.push({ under_repair: { $not: /^\s*yes\s*$/i } });
  }

  if (query.repair_any === 'true') {
    andConditions.push({
      $or: [{ under_repair: /^\s*yes\s*$/i }, { condition_status: /repair/i }],
    });
  }

  if (query.in_use_only === 'true') {
    andConditions.push({
      condition_status: /in\s*use|running|good|serviceable|active/i,
    });
  }

  if (query.has_reg === 'true') {
    andConditions.push({ registration_number: /\S/ });
  }

  if (query.assigned_status === 'Yes') {
    andConditions.push({ assigned_status: /^\s*yes\s*$/i });
  } else if (query.assigned_status === 'No') {
    andConditions.push({ assigned_status: { $not: /^\s*yes\s*$/i } });
  } else if (query.assigned_status && String(query.assigned_status).trim() !== '') {
    const val = String(query.assigned_status).trim();
    andConditions.push({
      assigned_status: new RegExp(`^\\s*${escapeRegex(val)}\\s*$`, 'i'),
    });
  }

  if (query.disposal_only === 'true') {
    andConditions.push({
      $or: [
        { disposal_file_comment: /\S/ },
        { condition_status: /dispos|unserviceable|not\s*in\s*use|condemn/i },
      ],
    });
  }

  if (andConditions.length === 0) return {};
  if (andConditions.length === 1) return andConditions[0];
  return { $and: andConditions };
}

router.get('/columns', (_req, res) => {
  res.json({ columns: RDA_COLUMNS });
});

router.get('/filters', async (_req, res) => {
  try {
    const fields = [
      'type',
      'make_model',
      'year_of_manufacture',
      'division',
      'location',
      'province',
      'ho_project_plant_emu',
      'condition_status',
      'type_of_vehicle',
      'ownership',
      'source_sheet',
    ];

    const filters = {};
    await Promise.all(
      fields.map(async (field) => {
        const rawVals = await Vehicle.distinct(field);
        const cleaned = Array.from(
          new Set(rawVals.map((v) => cleanVal(v)).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b));
        filters[field] = cleaned;
      })
    );

    res.json(filters);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function computeFieldBreakdown(field, totalCount) {
  const rows = await Vehicle.aggregate([
    {
      $project: {
        val: {
          $trim: { input: { $ifNull: [`$${field}`, ''] } },
        },
      },
    },
    { $match: { val: { $ne: '' } } },
    {
      $group: {
        _id: '$val',
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1, _id: 1 } },
    { $project: { _id: 0, label: '$_id', count: 1 } },
  ]);

  const nonEmptyCount = rows.reduce((sum, r) => sum + r.count, 0);
  return {
    field,
    items: rows,
    nonEmptyCount,
    emptyCount: Math.max(0, totalCount - nonEmptyCount),
  };
}

router.get('/breakdown', async (req, res) => {
  try {
    const field = String(req.query.field || '').trim();
    const allCols = [
      ...RDA_COLUMNS,
      { key: 'source_sheet', excelHeader: 'Source Sheet', label: 'Excel Sheet', group: 'Workbook' },
    ];
    const colMeta = allCols.find((c) => c.key === field);
    if (!colMeta) {
      return res.status(400).json({ error: `Invalid column field: ${field}` });
    }
    const total = await Vehicle.countDocuments({});
    const data = await computeFieldBreakdown(field, total);
    res.json({
      ...data,
      excelHeader: colMeta.excelHeader,
      label: colMeta.label,
      total,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/stats', async (_req, res) => {
  try {
    const [
      total,
      demo_count,
      under_repair_count,
      assigned_count,
      handed_over_count,
      disposal_count,
      running_count,
      registered_count,
      totalHistoryEvents,
      allDocsForStats,
    ] = await Promise.all([
      Vehicle.countDocuments({}),
      Vehicle.countDocuments({ is_demo: 1 }),
      Vehicle.countDocuments({
        $or: [{ under_repair: /^\s*yes\s*$/i }, { condition_status: /repair/i }],
      }),
      Vehicle.countDocuments({ assigned_status: /^\s*yes\s*$/i }),
      Vehicle.countDocuments({ handed_over: /^\s*yes|handed\s*over/i }),
      Vehicle.countDocuments({
        $or: [
          { disposal_file_comment: /\S/ },
          { condition_status: /dispos|unserviceable|not\s*in\s*use|condemn/i },
        ],
      }),
      Vehicle.countDocuments({
        condition_status: /in\s*use|running|good|serviceable|active/i,
      }),
      Vehicle.countDocuments({ registration_number: /\S/ }),
      VehicleHistory.countDocuments({}),
      Vehicle.find({}).lean(),
    ]);

    let totalAssetValueRs = 0;
    let priced_count = 0;
    const allColumnDefs = [
      ...RDA_COLUMNS,
      { key: 'source_sheet', excelHeader: 'Source Sheet', label: 'Excel Sheet', group: 'Workbook' },
    ];
    const nonEmptyMap = new Map(allColumnDefs.map((c) => [c.key, 0]));

    for (const row of allDocsForStats) {
      const priceStr = cleanVal(row.purchased_price_rs);
      if (priceStr) {
        const num = Number(priceStr.replace(/[^0-9.]/g, ''));
        if (!Number.isNaN(num) && Number.isFinite(num) && num > 0) {
          totalAssetValueRs += num;
          priced_count++;
        }
      }
      for (const c of allColumnDefs) {
        if (cleanVal(row[c.key]) !== '') {
          nonEmptyMap.set(c.key, nonEmptyMap.get(c.key) + 1);
        }
      }
    }

    const columnCoverage = allColumnDefs.map((c) => {
      const nonEmptyCount = nonEmptyMap.get(c.key) || 0;
      return {
        key: c.key,
        excelHeader: c.excelHeader,
        label: c.label,
        group: c.group,
        nonEmptyCount,
        emptyCount: Math.max(0, total - nonEmptyCount),
      };
    });

    const defaultBreakdownFields = [
      'type',
      'make_model',
      'condition_status',
      'division',
      'year_of_manufacture',
      'source_sheet',
      'location',
      'province',
      'type_of_vehicle',
      'ho_project_plant_emu',
      'ownership',
    ];

    const [breakdownResults, recentRaw] = await Promise.all([
      Promise.all(defaultBreakdownFields.map((f) => computeFieldBreakdown(f, total))),
      VehicleHistory.find({})
        .sort({ _id: -1 })
        .limit(15)
        .populate('vehicle_id', 'registration_number make_model assets_code')
        .lean(),
    ]);

    const breakdowns = {};
    for (const bd of breakdownResults) {
      breakdowns[bd.field] = bd;
    }

    const recentHistory = recentRaw
      .filter((ev) => ev.vehicle_id)
      .map((ev) => {
        const veh = ev.vehicle_id;
        return {
          ...serializeDoc(ev),
          vehicle_id: String(veh._id),
          registration_number: veh.registration_number || '',
          make_model: veh.make_model || '',
          assets_code: veh.assets_code || '',
        };
      });

    res.json({
      summary: {
        total,
        demo_count,
        under_repair_count,
        assigned_count,
        handed_over_count,
        disposal_count,
        running_count,
        registered_count,
        priced_count,
        sheet_count: breakdowns.source_sheet?.items?.length || 0,
        totalAssetValueRs,
        totalHistoryEvents,
      },
      columnCoverage,
      breakdowns,
      byProvince: breakdowns.province.items,
      byCondition: breakdowns.condition_status.items,
      byVehicleType: breakdowns.type_of_vehicle.items,
      byUnit: breakdowns.ho_project_plant_emu.items,
      byOwnership: breakdowns.ownership.items,
      bySheet: breakdowns.source_sheet.items,
      recentHistory,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const filter = buildMongoFilter(req.query);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(250, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const validSortCols = new Set([...ALLOWED_KEYS, 'id', 'created_at', 'updated_at', 'source_sheet']);
    let sortField = validSortCols.has(req.query.sortBy) ? req.query.sortBy : 'id';
    if (sortField === 'id') sortField = '_id';
    const sortDir = String(req.query.sortDir).toLowerCase() === 'asc' ? 1 : -1;

    const [total, docs] = await Promise.all([
      Vehicle.countDocuments(filter),
      Vehicle.find(filter)
        .sort({ [sortField]: sortDir, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const ids = docs.map((d) => d._id);
    const histCountsArr =
      ids.length > 0
        ? await VehicleHistory.aggregate([
            { $match: { vehicle_id: { $in: ids } } },
            { $group: { _id: '$vehicle_id', count: { $sum: 1 } } },
          ])
        : [];
    const countMap = new Map(histCountsArr.map((r) => [String(r._id), r.count]));

    const items = docs.map((d) => {
      const s = serializeDoc(d);
      s.history_count = countMap.get(s.id) || 0;
      return s;
    });

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/demo/clear', async (_req, res) => {
  try {
    const demoVehicles = await Vehicle.find({ is_demo: 1 }, { _id: 1 }).lean();
    const ids = demoVehicles.map((d) => d._id);
    if (ids.length > 0) {
      await VehicleHistory.deleteMany({ vehicle_id: { $in: ids } });
    }
    const result = await Vehicle.deleteMany({ is_demo: 1 });
    res.json({ deleted: result.deletedCount || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/all/clear', async (_req, res) => {
  try {
    const [vehRes, , batchRes] = await Promise.all([
      Vehicle.deleteMany({}),
      VehicleHistory.deleteMany({}),
      ImportBatch.deleteMany({}),
      AppMeta.updateOne(
        { key: 'initial_seed_done' },
        { $set: { value: '1' } },
        { upsert: true }
      ),
    ]);
    res.json({
      deletedVehicles: vehRes.deletedCount || 0,
      deletedBatches: batchRes.deletedCount || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    const vehicleDoc = await Vehicle.findById(req.params.id).lean();
    if (!vehicleDoc) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    const historyDocs = await VehicleHistory.find({ vehicle_id: vehicleDoc._id }).lean();
    historyDocs.sort((a, b) => {
      const da = cleanVal(a.event_date) || (a.created_at ? new Date(a.created_at).toISOString().slice(0, 10) : '');
      const dbStr = cleanVal(b.event_date) || (b.created_at ? new Date(b.created_at).toISOString().slice(0, 10) : '');
      if (dbStr !== da) return dbStr.localeCompare(da);
      return String(b._id).localeCompare(String(a._id));
    });

    res.json({
      vehicle: serializeDoc(vehicleDoc),
      history: historyDocs.map(serializeDoc),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const payload = req.body || {};
    if (!cleanVal(payload.registration_number) && !cleanVal(payload.assets_code)) {
      return res.status(400).json({
        error: 'Please provide at least a Vehicle Registration Number or Assets Code.',
      });
    }

    const docData = {
      source_sheet: cleanVal(payload.source_sheet) || 'Manual Entry',
      is_demo: 0,
    };
    for (const k of ALLOWED_KEYS) {
      docData[k] = cleanVal(payload[k]);
    }

    const created = await Vehicle.create(docData);
    const recorder = cleanVal(payload.recorded_by) || 'Fleet Officer';
    await generateInitialHistoryEvents(created._id, docData, recorder);

    const histCount = await VehicleHistory.countDocuments({ vehicle_id: created._id });
    if (histCount === 0) {
      await VehicleHistory.create({
        vehicle_id: created._id,
        event_type: 'GENERAL_UPDATE',
        event_date: new Date().toISOString().slice(0, 10),
        title: 'Vehicle Registered in Fleet System',
        description: `Added ${docData.make_model || 'vehicle'} (${docData.registration_number || docData.assets_code}).`,
        recorded_by: recorder,
      });
    }

    res.status(201).json({ vehicle: serializeDoc(created) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    const existing = await Vehicle.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    const prev = serializeDoc(existing);
    const payload = req.body || {};
    const recordedBy = cleanVal(payload.recorded_by) || 'Fleet Officer';

    for (const k of ALLOWED_KEYS) {
      if (payload[k] !== undefined) {
        existing[k] = cleanVal(payload[k]);
      }
    }
    if (payload.source_sheet !== undefined) {
      existing.source_sheet = cleanVal(payload.source_sheet);
    }

    await existing.save();
    const updated = serializeDoc(existing);

    const today = new Date().toISOString().slice(0, 10);
    const historyToInsert = [];

    if (updated.current_location !== cleanVal(prev.current_location)) {
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: 'LOCATION_TRANSFER',
        event_date: today,
        title: `Transferred to ${updated.current_location || 'Unspecified'}`,
        description: `Current location updated from "${prev.current_location || 'N/A'}" to "${updated.current_location || 'N/A'}".`,
        from_location: cleanVal(prev.current_location),
        to_location: updated.current_location,
        officer_or_driver: updated.driver,
        workshop_or_entity: updated.division || updated.province,
        recorded_by: recordedBy,
      });
    }

    const driverChanged = updated.driver !== cleanVal(prev.driver);
    const assigneeChanged =
      updated.assigned_person_name !== cleanVal(prev.assigned_person_name) ||
      updated.assigned_designation !== cleanVal(prev.assigned_designation) ||
      updated.assigned_status !== cleanVal(prev.assigned_status);

    if (driverChanged || assigneeChanged) {
      const assignee = [updated.assigned_person_name, updated.assigned_designation]
        .filter(Boolean)
        .join(' — ');
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: 'ASSIGNMENT',
        event_date: today,
        title:
          updated.assigned_status.toLowerCase() === 'no'
            ? 'Assignment Updated / Released'
            : 'Assignment / Driver Updated',
        description: `Assigned: ${updated.assigned_status || 'N/A'}${assignee ? ` (${assignee})` : ''}${updated.driver ? ` | Driver: ${updated.driver}` : ''}.`,
        to_location: updated.current_location,
        officer_or_driver: assignee || updated.driver,
        workshop_or_entity: updated.pd_ce_ee,
        recorded_by: recordedBy,
      });
    }

    if (
      updated.under_repair !== cleanVal(prev.under_repair) ||
      updated.repaired_at !== cleanVal(prev.repaired_at)
    ) {
      const isRepairing = updated.under_repair.toLowerCase() === 'yes';
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: isRepairing ? 'REPAIR_START' : 'REPAIR_COMPLETE',
        event_date: today,
        title: isRepairing ? 'Sent for Repair' : 'Repair Status Updated',
        description: `Under Repair: ${updated.under_repair || 'No'}${updated.repaired_at ? ` | Workshop: ${updated.repaired_at}` : ''}.`,
        from_location: updated.current_location,
        to_location: updated.repaired_at,
        officer_or_driver: updated.driver,
        workshop_or_entity: updated.repaired_at,
        recorded_by: recordedBy,
      });
    }

    if (updated.condition_status !== cleanVal(prev.condition_status)) {
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: 'CONDITION_CHANGE',
        event_date: today,
        title: `Condition changed to ${updated.condition_status || 'Unspecified'}`,
        description: `Condition updated from "${prev.condition_status || 'N/A'}" to "${updated.condition_status || 'N/A'}".`,
        recorded_by: recordedBy,
      });
    }

    if (
      updated.disposal_file_comment !== cleanVal(prev.disposal_file_comment) &&
      updated.disposal_file_comment
    ) {
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: 'DISPOSAL',
        event_date: today,
        title: 'Disposal File Updated',
        description: updated.disposal_file_comment,
        from_location: updated.current_location,
        workshop_or_entity: 'RDA Disposal Committee',
        recorded_by: recordedBy,
      });
    }

    if (updated.insu_2021 !== cleanVal(prev.insu_2021)) {
      historyToInsert.push({
        vehicle_id: existing._id,
        event_type: 'INSURANCE_UPDATE',
        event_date: today,
        title: 'Insurance Record Updated',
        description: `Insurance updated to: ${updated.insu_2021 || 'N/A'}.`,
        recorded_by: recordedBy,
      });
    }

    if (historyToInsert.length > 0) {
      await VehicleHistory.insertMany(historyToInsert);
    }

    const historyDocs = await VehicleHistory.find({ vehicle_id: existing._id }).lean();
    historyDocs.sort((a, b) => {
      const da = cleanVal(a.event_date) || (a.created_at ? new Date(a.created_at).toISOString().slice(0, 10) : '');
      const dbStr = cleanVal(b.event_date) || (b.created_at ? new Date(b.created_at).toISOString().slice(0, 10) : '');
      if (dbStr !== da) return dbStr.localeCompare(da);
      return String(b._id).localeCompare(String(a._id));
    });

    res.json({
      vehicle: updated,
      history: historyDocs.map(serializeDoc),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    const deleted = await Vehicle.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    await VehicleHistory.deleteMany({ vehicle_id: deleted._id });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/history', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    const {
      event_type = 'GENERAL_UPDATE',
      event_date,
      title,
      description,
      from_location,
      to_location,
      officer_or_driver,
      workshop_or_entity,
      cost_rs,
      recorded_by,
      sync_vehicle = false,
      new_condition,
    } = req.body || {};

    if (!cleanVal(title)) {
      return res.status(400).json({ error: 'Event title is required' });
    }

    const createdEvent = await VehicleHistory.create({
      vehicle_id: vehicle._id,
      event_type: cleanVal(event_type) || 'GENERAL_UPDATE',
      event_date: cleanVal(event_date) || new Date().toISOString().slice(0, 10),
      title: cleanVal(title),
      description: cleanVal(description),
      from_location: cleanVal(from_location),
      to_location: cleanVal(to_location),
      officer_or_driver: cleanVal(officer_or_driver),
      workshop_or_entity: cleanVal(workshop_or_entity),
      cost_rs: cleanVal(cost_rs),
      recorded_by: cleanVal(recorded_by) || 'Fleet Officer',
    });

    if (sync_vehicle) {
      if (event_type === 'LOCATION_TRANSFER' && cleanVal(to_location)) {
        vehicle.location_2 = vehicle.location_1;
        vehicle.location_1 = vehicle.current_location;
        vehicle.current_location = cleanVal(to_location);
      }
      if (event_type === 'REPAIR_START') {
        vehicle.under_repair = 'Yes';
        vehicle.condition_status = 'Under Repair';
        if (cleanVal(workshop_or_entity)) vehicle.repaired_at = cleanVal(workshop_or_entity);
      }
      if (event_type === 'REPAIR_COMPLETE') {
        vehicle.under_repair = 'No';
        vehicle.condition_status = cleanVal(new_condition) || 'Running';
        if (cleanVal(workshop_or_entity)) vehicle.repaired_at = cleanVal(workshop_or_entity);
      }
      if (event_type === 'ASSIGNMENT' && cleanVal(officer_or_driver)) {
        vehicle.assigned_status = 'Yes';
        vehicle.driver = cleanVal(officer_or_driver);
      }
      if (event_type === 'INSURANCE_UPDATE' && cleanVal(description || title)) {
        vehicle.insu_2021 = cleanVal(description || title);
      }
      if (event_type === 'DISPOSAL' && cleanVal(description || title)) {
        vehicle.disposal_file_comment = cleanVal(description || title);
        vehicle.condition_status = 'Unserviceable / Disposal';
      }
      if (cleanVal(new_condition) && event_type !== 'REPAIR_COMPLETE') {
        vehicle.condition_status = cleanVal(new_condition);
      }
      await vehicle.save();
    }

    res.status(201).json({
      event: serializeDoc(createdEvent),
      vehicle: serializeDoc(vehicle),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/history/:historyId', async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.historyId)
    ) {
      return res.status(404).json({ error: 'History record not found' });
    }
    const deleted = await VehicleHistory.findOneAndDelete({
      _id: req.params.historyId,
      vehicle_id: req.params.id,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'History record not found' });
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, buildMongoFilter };
