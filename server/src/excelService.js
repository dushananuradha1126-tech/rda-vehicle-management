const XLSX = require('xlsx');
const { RDA_COLUMNS, buildAutoMapping } = require('./columnMapping');
const {
  Vehicle,
  VehicleHistory,
  ImportBatch,
  cleanVal,
  buildInitialHistoryDocs,
} = require('./mongo');

function formatCellValue(val) {
  if (val === undefined || val === null) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const yyyy = val.getFullYear();
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).trim();
}

function readCellText(cell) {
  if (!cell || cell.v === undefined || cell.v === null) return '';
  if (cell.t === 'd' && cell.v instanceof Date && !Number.isNaN(cell.v.getTime())) {
    return formatCellValue(cell.v);
  }
  if (typeof cell.w === 'string' && cell.w.trim() !== '') {
    return cell.w.trim();
  }
  try {
    const formatted = XLSX.utils.format_cell(cell);
    if (formatted !== undefined && formatted !== null && String(formatted).trim() !== '') {
      return String(formatted).trim();
    }
  } catch {
    // Fallback to raw value
  }
  return formatCellValue(cell.v);
}

/**
 * Extracts only populated rows from a worksheet without materializing millions of empty cells
 * when a sheet's !ref extends to row 1,048,576 or column XFD.
 */
function extractPopulatedMatrix(sheet) {
  if (!sheet) return { rows: [], maxCol: 0 };

  const rowMap = new Map();
  let maxCol = 0;

  for (const key of Object.keys(sheet)) {
    if (key.startsWith('!')) continue;
    const cell = sheet[key];
    const text = readCellText(cell);
    if (!text) continue;

    let pos;
    try {
      pos = XLSX.utils.decode_cell(key);
    } catch {
      continue;
    }
    if (pos.r < 0 || pos.c < 0 || pos.c > 500) continue;

    let cols = rowMap.get(pos.r);
    if (!cols) {
      cols = new Map();
      rowMap.set(pos.r, cols);
    }
    cols.set(pos.c, text);
    if (pos.c > maxCol) maxCol = pos.c;
  }

  if (rowMap.size === 0) return { rows: [], maxCol: 0 };

  const sortedRowIndices = Array.from(rowMap.keys()).sort((a, b) => a - b);
  const rows = sortedRowIndices.map((rIdx) => {
    const cols = rowMap.get(rIdx);
    const arr = new Array(maxCol + 1).fill('');
    for (const [cIdx, val] of cols.entries()) {
      arr[cIdx] = val;
    }
    return arr;
  });

  return { rows, maxCol };
}

function readWorkbookSafe(buffer) {
  return XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
    cellHTML: false,
    cellFormula: false,
    bookVBA: false,
  });
}

function detectHeaderRow(rows) {
  let bestIdx = 0;
  let bestScore = -1;

  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i++) {
    const row = rows[i] || [];
    const nonEmpty = row.map((c) => String(c || '').trim()).filter(Boolean);
    if (nonEmpty.length < 2) continue;

    const mapping = buildAutoMapping(nonEmpty);
    const matchedCount = Object.values(mapping).filter(Boolean).length;
    const score = matchedCount * 10 + nonEmpty.length;
    if (matchedCount > 0 && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function buildHeadersFromRow(headerRow) {
  const rawHeaderRow = (headerRow || []).map((h, idx) => {
    const text = String(h || '').trim();
    return text || `__EMPTY_${idx}`;
  });

  const seen = {};
  return rawHeaderRow.map((h) => {
    if (!seen[h]) {
      seen[h] = 1;
      return h;
    }
    seen[h] += 1;
    return `${h} (${seen[h]})`;
  });
}

function inspectWorkbookBuffer(buffer) {
  const workbook = readWorkbookSafe(buffer);
  const sheets = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const { rows: matrix } = extractPopulatedMatrix(sheet);
    if (!matrix || matrix.length === 0) {
      sheets.push({
        sheetName,
        headerRowIndex: 0,
        rowCount: 0,
        headers: [],
        mapping: {},
        matchedCount: 0,
        sampleRows: [],
      });
      continue;
    }

    const headerRowIdx = detectHeaderRow(matrix);
    const headers = buildHeadersFromRow(matrix[headerRowIdx]);

    let rowCount = 0;
    const sampleRows = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const rowArr = matrix[r] || [];
      const obj = {};
      let hasMappedOrText = false;
      headers.forEach((h, idx) => {
        if (!h.startsWith('__EMPTY_')) {
          const val = rowArr[idx] || '';
          if (val !== '') hasMappedOrText = true;
          if (sampleRows.length < 5) obj[h] = val;
        }
      });
      if (hasMappedOrText) {
        rowCount++;
        if (sampleRows.length < 5) {
          sampleRows.push(obj);
        }
      }
    }

    const cleanHeaders = headers.filter((h) => !h.startsWith('__EMPTY_'));
    const mapping = buildAutoMapping(cleanHeaders);
    const matchedCount = Object.values(mapping).filter(Boolean).length;

    sheets.push({
      sheetName,
      headerRowIndex: headerRowIdx,
      rowCount,
      headers: cleanHeaders,
      mapping,
      matchedCount,
      sampleRows,
    });
  }

  return sheets;
}

function extractSheetRows(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return { headers: [], rows: [] };

  const { rows: matrix } = extractPopulatedMatrix(sheet);
  if (!matrix || matrix.length === 0) return { headers: [], rows: [] };

  const headerRowIdx = detectHeaderRow(matrix);
  const headers = buildHeadersFromRow(matrix[headerRowIdx]);

  const rows = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rowArr = matrix[r] || [];
    const obj = {};
    let hasValue = false;
    headers.forEach((h, idx) => {
      if (!h.startsWith('__EMPTY_')) {
        const val = rowArr[idx] || '';
        if (val !== '') hasValue = true;
        obj[h] = val;
      }
    });
    if (hasValue) {
      rows.push(obj);
    }
  }

  return {
    headers: headers.filter((h) => !h.startsWith('__EMPTY_')),
    rows,
  };
}

async function runInChunks(items, chunkSize, fn) {
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    await fn(chunk, i);
  }
}

async function importWorkbookBuffer({
  buffer,
  filename,
  selectedSheets = [],
  customMappings = {},
  duplicateMode = 'update',
  clearDemo = true,
}) {
  const workbook = readWorkbookSafe(buffer);
  const targetSheets =
    selectedSheets && selectedSheets.length > 0
      ? selectedSheets.filter((s) => workbook.SheetNames.includes(s))
      : workbook.SheetNames;

  const colKeys = RDA_COLUMNS.map((c) => c.key);

  if (clearDemo) {
    const demoVehicles = await Vehicle.find({ is_demo: 1 }, { _id: 1 }).lean();
    const demoIds = demoVehicles.map((d) => d._id);
    if (demoIds.length > 0) {
      await VehicleHistory.deleteMany({ vehicle_id: { $in: demoIds } });
    }
    await Vehicle.deleteMany({ is_demo: 1 });
  }

  // Build lookup maps for fast duplicate detection
  const byReg = new Map();
  const byAssets = new Map();
  if (duplicateMode !== 'insert') {
    const existingDocs = await Vehicle.find({}).lean();
    for (const doc of existingDocs) {
      const reg = cleanVal(doc.registration_number).toLowerCase();
      const assets = cleanVal(doc.assets_code).toLowerCase();
      if (reg && !byReg.has(reg)) byReg.set(reg, doc);
      if (assets && !byAssets.has(assets)) byAssets.set(assets, doc);
    }
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const sheetDetails = [];

  const toInsert = [];
  const toInsertRecords = [];
  const toInsertSheets = [];
  const bulkUpdates = [];
  const historyDocs = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  for (const sheetName of targetSheets) {
    const { headers, rows } = extractSheetRows(workbook, sheetName);
    if (rows.length === 0) {
      sheetDetails.push({ sheetName, inserted: 0, updated: 0, skipped: 0 });
      continue;
    }

    const sheetMapping = customMappings[sheetName] || buildAutoMapping(headers);
    let sInserted = 0;
    let sUpdated = 0;
    let sSkipped = 0;

    for (const rawRow of rows) {
      const record = {};
      for (const k of colKeys) record[k] = '';

      for (const [rawCol, canonicalKey] of Object.entries(sheetMapping)) {
        if (canonicalKey && colKeys.includes(canonicalKey)) {
          const val = cleanVal(rawRow[rawCol]);
          if (val !== '') {
            record[canonicalKey] = val;
          }
        }
      }

      const populatedFields = colKeys.filter((k) => record[k] !== '');
      if (populatedFields.length === 0) {
        sSkipped++;
        skipped++;
        continue;
      }

      let existing = null;
      const regKey = record.registration_number.toLowerCase();
      const assetsKey = record.assets_code.toLowerCase();

      if (duplicateMode !== 'insert') {
        if (regKey) existing = byReg.get(regKey) || null;
        if (!existing && assetsKey) existing = byAssets.get(assetsKey) || null;
      }

      if (existing) {
        if (duplicateMode === 'skip') {
          sSkipped++;
          skipped++;
          continue;
        }

        const merged = {
          source_sheet: sheetName,
          is_demo: 0,
        };
        for (const k of colKeys) {
          merged[k] = record[k] !== '' ? record[k] : cleanVal(existing[k]);
        }

        const changes = [];
        if (
          record.current_location &&
          record.current_location !== cleanVal(existing.current_location)
        ) {
          changes.push(
            `Location: "${existing.current_location || 'None'}" -> "${record.current_location}"`
          );
        }
        if (record.driver && record.driver !== cleanVal(existing.driver)) {
          changes.push(`Driver: "${existing.driver || 'None'}" -> "${record.driver}"`);
        }
        if (
          record.condition_status &&
          record.condition_status !== cleanVal(existing.condition_status)
        ) {
          changes.push(
            `Condition: "${existing.condition_status || 'None'}" -> "${record.condition_status}"`
          );
        }
        if (
          record.under_repair &&
          record.under_repair !== cleanVal(existing.under_repair)
        ) {
          changes.push(
            `Under Repair: "${existing.under_repair || 'None'}" -> "${record.under_repair}"`
          );
        }

        if (existing._id) {
          bulkUpdates.push({
            updateOne: {
              filter: { _id: existing._id },
              update: { $set: merged },
            },
          });
          historyDocs.push({
            vehicle_id: existing._id,
            event_type: 'EXCEL_IMPORT',
            event_date: todayStr,
            title: `Updated from Excel (${sheetName})`,
            description:
              changes.length > 0
                ? `Synced from "${filename}" [${sheetName}]. Changes: ${changes.join('; ')}`
                : `Record refreshed from "${filename}" [${sheetName}].`,
            recorded_by: 'Excel Import',
          });
        }

        // Update in-memory copy in case same vehicle appears again in a later sheet
        Object.assign(existing, merged);
        sUpdated++;
        updated++;
      } else {
        const newDoc = {
          ...record,
          source_sheet: sheetName,
          is_demo: 0,
        };
        toInsert.push(newDoc);
        toInsertRecords.push(record);
        toInsertSheets.push(sheetName);

        if (duplicateMode !== 'insert') {
          if (regKey && !byReg.has(regKey)) byReg.set(regKey, newDoc);
          if (assetsKey && !byAssets.has(assetsKey)) byAssets.set(assetsKey, newDoc);
        }

        sInserted++;
        inserted++;
      }
    }

    sheetDetails.push({
      sheetName,
      inserted: sInserted,
      updated: sUpdated,
      skipped: sSkipped,
    });
  }

  if (toInsert.length > 0) {
    await runInChunks(toInsert, 500, async (chunk, offset) => {
      const insertedDocs = await Vehicle.insertMany(chunk, { ordered: true });
      for (let i = 0; i < insertedDocs.length; i++) {
        const vDoc = insertedDocs[i];
        const rec = toInsertRecords[offset + i];
        const sheetName = toInsertSheets[offset + i];
        const evs = buildInitialHistoryDocs(vDoc._id, rec, `Excel Import (${sheetName})`);
        historyDocs.push(...evs);
      }
    });
  }

  if (bulkUpdates.length > 0) {
    await runInChunks(bulkUpdates, 500, async (chunk) => {
      await Vehicle.bulkWrite(chunk, { ordered: false });
    });
  }

  if (historyDocs.length > 0) {
    await runInChunks(historyDocs, 1000, async (chunk) => {
      await VehicleHistory.insertMany(chunk, { ordered: false });
    });
  }

  await ImportBatch.create({
    filename: filename || 'upload.xlsx',
    sheets_imported: targetSheets.join(', '),
    rows_inserted: inserted,
    rows_updated: updated,
    rows_skipped: skipped,
    duplicate_mode: duplicateMode,
  });

  return {
    filename,
    sheetsImported: targetSheets,
    inserted,
    updated,
    skipped,
    sheetDetails,
  };
}

async function exportVehiclesToExcel(vehicles, includeHistory = true) {
  const wb = XLSX.utils.book_new();

  const rows = vehicles.map((v) => {
    const row = {};
    for (const col of RDA_COLUMNS) {
      row[col.excelHeader] = v[col.key] || '';
    }
    row['Source Sheet'] = v.source_sheet || '';
    return row;
  });

  const wsVehicles = XLSX.utils.json_to_sheet(rows, {
    header: [...RDA_COLUMNS.map((c) => c.excelHeader), 'Source Sheet'],
  });
  XLSX.utils.book_append_sheet(wb, wsVehicles, 'RDA_Vehicles');

  if (includeHistory && vehicles.length > 0) {
    const vehicleMap = new Map(vehicles.map((v) => [String(v._id || v.id), v]));
    const ids = vehicles.map((v) => v._id || v.id);
    const historyRows = await VehicleHistory.find({ vehicle_id: { $in: ids } })
      .sort({ event_date: -1, _id: -1 })
      .lean();

    const formattedHistory = historyRows.map((h) => {
      const v = vehicleMap.get(String(h.vehicle_id)) || {};
      return {
        'Registration No': v.registration_number || '',
        'Assets Code': v.assets_code || '',
        'Make & Model': v.make_model || '',
        'Event Type': h.event_type || '',
        'Event Date': h.event_date || '',
        'Title': h.title || '',
        'Description': h.description || '',
        'From Location': h.from_location || '',
        'To Location': h.to_location || '',
        'Officer / Driver': h.officer_or_driver || '',
        'Workshop / Entity': h.workshop_or_entity || '',
        'Cost (Rs.)': h.cost_rs || '',
        'Recorded By': h.recorded_by || '',
      };
    });

    const wsHistory = XLSX.utils.json_to_sheet(formattedHistory);
    XLSX.utils.book_append_sheet(wb, wsHistory, 'Vehicle_History');
  }

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function generateTemplateBuffer() {
  const wb = XLSX.utils.book_new();
  const sampleRow = {};
  for (const col of RDA_COLUMNS) {
    sampleRow[col.excelHeader] = '';
  }
  sampleRow['Serial No'] = '1';
  sampleRow['Assets Code'] = 'RDA/WP/DC/0001';
  sampleRow['Vehicle registration number (as per the number plate)'] = 'WP CAB-1234';
  sampleRow['Make & Model'] = 'Toyota Hilux';
  sampleRow['Type'] = 'Diesel';
  sampleRow['Type of vehicle'] = 'Double Cab';
  sampleRow['Province'] = 'Western';
  sampleRow['Condition'] = 'Running';

  const ws = XLSX.utils.json_to_sheet([sampleRow], {
    header: RDA_COLUMNS.map((c) => c.excelHeader),
  });
  XLSX.utils.book_append_sheet(wb, ws, 'RDA_Vehicle_Template');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  inspectWorkbookBuffer,
  importWorkbookBuffer,
  exportVehiclesToExcel,
  generateTemplateBuffer,
};
