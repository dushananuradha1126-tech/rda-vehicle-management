/**
 * Canonical column definitions and smart Excel header mapping
 * for the Road Development Authority (RDA) Vehicle Registry.
 */

const RDA_COLUMNS = [
  { key: 'serial_no', excelHeader: 'Serial No', label: 'Serial No', group: 'Identity', aliases: ['serial no', 'serial number', 's no', 'sno', 'sl no'] },
  { key: 'assets_code', excelHeader: 'Assets Code', label: 'Assets Code', group: 'Identity', aliases: ['assets code', 'asset code', 'asset id', 'assets_code'] },
  { key: 'registration_number', excelHeader: 'Vehicle registration number (as per the number plate)', label: 'Registration No', group: 'Identity', aliases: ['vehicle registration number (as per the number plate)', 'vehicle registration number', 'registration number', 'reg no', 'number plate', 'vehicle no'] },
  { key: 'make_model', excelHeader: 'Make & Model', label: 'Make & Model', group: 'Specs', aliases: ['make & model', 'make and model', 'make model', 'model'] },
  { key: 'type', excelHeader: 'Type', label: 'Type', group: 'Specs', aliases: ['type', 'fuel type', 'category'] },
  { key: 'type_of_vehicle', excelHeader: 'Type of vehicle', label: 'Type of Vehicle', group: 'Specs', aliases: ['type of vehicle', 'vehicle type'] },
  { key: 'chassis_no', excelHeader: 'Chasis No', label: 'Chassis No', group: 'Specs', aliases: ['chasis no', 'chassis no', 'chassis number', 'chasis number'] },
  { key: 'engine_no', excelHeader: 'Engine No.', label: 'Engine No.', group: 'Specs', aliases: ['engine no.', 'engine no', 'engine number'] },
  { key: 'engine_capacity', excelHeader: 'Engine Capacity', label: 'Engine Capacity', group: 'Specs', aliases: ['engine capacity', 'cc', 'capacity'] },
  { key: 'year_of_manufacture', excelHeader: 'Year of manufacture', label: 'Year of Manufacture', group: 'Specs', aliases: ['year of manufacture', 'yom', 'manufacture year', 'year'] },
  { key: 'color', excelHeader: 'Color of the vehicle', label: 'Color', group: 'Specs', aliases: ['color of the vehicle', 'colour of the vehicle', 'color', 'colour'] },

  { key: 'date_taken_over_rda', excelHeader: 'Date Taken Over by RDA', label: 'Date Taken Over by RDA', group: 'Acquisition', aliases: ['date taken over by rda', 'taken over date', 'rda takeover date'] },
  { key: 'date_reg_sri_lanka', excelHeader: 'Date of Registration in Sri Lanka', label: 'Date of Reg. in Sri Lanka', group: 'Acquisition', aliases: ['date of registration in sri lanka', 'sri lanka reg date', 'first registration date'] },
  { key: 'reg_date', excelHeader: 'Reg. Date', label: 'Reg. Date', group: 'Acquisition', aliases: ['reg. date', 'reg date', 'registration date'] },
  { key: 'purchased_price_rs', excelHeader: 'Purchased Price (Rs )', label: 'Purchased Price (Rs.)', group: 'Acquisition', aliases: ['purchased price (rs )', 'purchased price (rs)', 'purchased price', 'purchase price', 'price'] },
  { key: 'ownership', excelHeader: 'Ownership', label: 'Ownership', group: 'Acquisition', aliases: ['ownership', 'owner'] },
  { key: 'received_from_project', excelHeader: 'Received from (Project)', label: 'Received from (Project)', group: 'Acquisition', aliases: ['received from (project)', 'received from project', 'source project'] },
  { key: 'received_dated_rda', excelHeader: 'Received dated (RDA)', label: 'Received Dated (RDA)', group: 'Acquisition', aliases: ['received dated (rda)', 'received date (rda)', 'received date rda'] },

  { key: 'province', excelHeader: 'Province', label: 'Province', group: 'Location', aliases: ['province'] },
  { key: 'pd_ce_ee', excelHeader: 'PD/CE/EE', label: 'PD/CE/EE', group: 'Location', aliases: ['pd/ce/ee', 'pd ce ee', 'office level'] },
  { key: 'division', excelHeader: 'Division', label: 'Division', group: 'Location', aliases: ['division', 'ee division'] },
  { key: 'ho_project_plant_emu', excelHeader: 'HO/Project/Plant/EMU', label: 'HO/Project/Plant/EMU', group: 'Location', aliases: ['ho/project/plant/emu', 'ho project plant emu', 'unit'] },
  { key: 'location', excelHeader: 'Location', label: 'Location', group: 'Location', aliases: ['location'] },
  { key: 'location_1', excelHeader: 'Location1', label: 'Location 1', group: 'Location', aliases: ['location1', 'location 1', 'previous location 1'] },
  { key: 'location_2', excelHeader: 'Location2', label: 'Location 2', group: 'Location', aliases: ['location2', 'location 2', 'previous location 2'] },
  { key: 'current_location', excelHeader: 'Current Location', label: 'Current Location', group: 'Location', aliases: ['current location', 'present location'] },
  { key: 'handed_over', excelHeader: 'Handed Over/No', label: 'Handed Over / No', group: 'Location', aliases: ['handed over/no', 'handed over', 'handed over yes/no'] },

  { key: 'assigned_status', excelHeader: 'Assigned, Yes/No', label: 'Assigned (Yes/No)', group: 'Assignment', aliases: ['assigned, yes/no', 'assigned yes/no', 'assigned'] },
  { key: 'assigned_designation', excelHeader: 'Assigned to - Designation', label: 'Assigned Designation', group: 'Assignment', aliases: ['assigned to - designation', 'assigned designation', 'designation'] },
  { key: 'assigned_person_name', excelHeader: 'Name', label: 'Officer / Assignee Name', group: 'Assignment', aliases: ['name', 'officer name', 'assigned to name'] },
  { key: 'driver', excelHeader: 'Driver', label: 'Driver', group: 'Assignment', aliases: ['driver', 'driver name'] },

  { key: 'condition_status', excelHeader: 'Condition', label: 'Condition', group: 'Status', aliases: ['condition', 'vehicle condition', 'status'] },
  { key: 'under_repair', excelHeader: 'Under Repair', label: 'Under Repair', group: 'Status', aliases: ['under repair', 'repair status'] },
  { key: 'repaired_at', excelHeader: 'Repaired at', label: 'Repaired At', group: 'Status', aliases: ['repaired at', 'garage', 'workshop'] },
  { key: 'insu_2021', excelHeader: 'Insu2021', label: 'Insurance (Insu2021)', group: 'Status', aliases: ['insu2021', 'insurance 2021', 'insurance', 'insu 2021'] },
  { key: 'disposal_file_comment', excelHeader: 'Disposal File Comment', label: 'Disposal File Comment', group: 'Status', aliases: ['disposal file comment', 'disposal comment', 'disposal'] },
  { key: 'remarks_ranga', excelHeader: 'Remarks Ranga', label: 'Remarks Ranga', group: 'Status', aliases: ['remarks ranga', 'ranga remarks'] },
  { key: 'remarks', excelHeader: 'Remarks', label: 'Remarks', group: 'Status', aliases: ['remarks', 'notes', 'comment'] },
];

function normalizeHeader(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[._-]+/g, ' ')
    .replace(/\s*\(\s*/g, ' (')
    .replace(/\s*\)\s*/g, ')')
    .trim();
}

/**
 * Given raw Excel headers, returns a mapping object: { [rawHeader]: canonicalKey | null }
 */
function buildAutoMapping(rawHeaders) {
  const mapping = {};
  const usedKeys = new Set();

  // Pass 1: exact header match (case-insensitive trimmed)
  for (const raw of rawHeaders) {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean) continue;
    const match = RDA_COLUMNS.find(
      (c) => !usedKeys.has(c.key) && c.excelHeader.trim().toLowerCase() === clean
    );
    if (match) {
      mapping[raw] = match.key;
      usedKeys.add(match.key);
    }
  }

  // Pass 2: normalized alias match
  for (const raw of rawHeaders) {
    if (mapping[raw]) continue;
    const norm = normalizeHeader(raw);
    if (!norm) {
      mapping[raw] = null;
      continue;
    }
    const match = RDA_COLUMNS.find((c) => {
      if (usedKeys.has(c.key)) return false;
      const normAliases = [c.excelHeader, c.label, c.key, ...c.aliases].map(normalizeHeader);
      return normAliases.includes(norm);
    });
    if (match) {
      mapping[raw] = match.key;
      usedKeys.add(match.key);
    } else {
      mapping[raw] = null;
    }
  }

  return mapping;
}

module.exports = {
  RDA_COLUMNS,
  normalizeHeader,
  buildAutoMapping,
};
