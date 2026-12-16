const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const { RDA_COLUMNS } = require('./columnMapping');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'rda_fleet.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

const vehicleColumnDefs = RDA_COLUMNS.map((c) => `${c.key} TEXT`).join(',\n  ');

db.exec(`
CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ${vehicleColumnDefs},
  source_sheet TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vehicles_reg ON vehicles(registration_number);
CREATE INDEX IF NOT EXISTS idx_vehicles_assets ON vehicles(assets_code);
CREATE INDEX IF NOT EXISTS idx_vehicles_province ON vehicles(province);
CREATE INDEX IF NOT EXISTS idx_vehicles_condition ON vehicles(condition_status);

CREATE TABLE IF NOT EXISTS vehicle_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  event_date TEXT,
  title TEXT NOT NULL,
  description TEXT,
  from_location TEXT,
  to_location TEXT,
  officer_or_driver TEXT,
  workshop_or_entity TEXT,
  cost_rs TEXT,
  recorded_by TEXT DEFAULT 'System',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_history_vehicle_id ON vehicle_history(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_history_event_date ON vehicle_history(event_date);

CREATE TABLE IF NOT EXISTS import_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  sheets_imported TEXT,
  rows_inserted INTEGER NOT NULL DEFAULT 0,
  rows_updated INTEGER NOT NULL DEFAULT 0,
  rows_skipped INTEGER NOT NULL DEFAULT 0,
  duplicate_mode TEXT NOT NULL DEFAULT 'update',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

function cleanVal(v) {
  if (v === undefined || v === null) return '';
  return String(v).trim();
}

/**
 * Generates initial timeline milestones from a vehicle's RDA columns
 * when imported from Excel or newly created.
 */
function generateInitialHistoryEvents(vehicleId, data, recordedBy = 'System') {
  const insertStmt = db.prepare(`
    INSERT INTO vehicle_history (
      vehicle_id, event_type, event_date, title, description,
      from_location, to_location, officer_or_driver, workshop_or_entity, recorded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const events = [];

  if (cleanVal(data.date_reg_sri_lanka)) {
    events.push({
      event_type: 'REGISTRATION',
      event_date: cleanVal(data.date_reg_sri_lanka),
      title: 'Registered in Sri Lanka',
      description: `Vehicle ${cleanVal(data.registration_number) || 'record'} registered in Sri Lanka (${cleanVal(data.make_model) || 'RDA Vehicle'}).`,
      from_location: null,
      to_location: null,
      officer_or_driver: null,
      workshop_or_entity: 'Department of Motor Traffic (DMT)',
    });
  }

  if (cleanVal(data.received_from_project) || cleanVal(data.received_dated_rda)) {
    events.push({
      event_type: 'HANDOVER',
      event_date: cleanVal(data.received_dated_rda) || cleanVal(data.date_taken_over_rda) || null,
      title: 'Received from Project',
      description: cleanVal(data.received_from_project)
        ? `Received from project: ${cleanVal(data.received_from_project)}.`
        : 'Vehicle received into RDA inventory.',
      from_location: cleanVal(data.received_from_project) || null,
      to_location: cleanVal(data.location_1) || cleanVal(data.current_location) || null,
      officer_or_driver: null,
      workshop_or_entity: cleanVal(data.ownership) || 'RDA',
    });
  }

  if (cleanVal(data.date_taken_over_rda)) {
    events.push({
      event_type: 'TAKEN_OVER',
      event_date: cleanVal(data.date_taken_over_rda),
      title: 'Taken Over by RDA',
      description: `Officially taken over by Road Development Authority. Assets Code: ${cleanVal(data.assets_code) || 'N/A'}.`,
      from_location: cleanVal(data.received_from_project) || null,
      to_location: cleanVal(data.location_1) || cleanVal(data.division) || cleanVal(data.province) || null,
      officer_or_driver: null,
      workshop_or_entity: 'Road Development Authority',
    });
  }

  const locChain = [cleanVal(data.location_1), cleanVal(data.location_2), cleanVal(data.current_location)].filter(Boolean);
  if (locChain.length >= 2) {
    for (let i = 1; i < locChain.length; i++) {
      if (locChain[i] !== locChain[i - 1]) {
        events.push({
          event_type: 'LOCATION_TRANSFER',
          event_date: cleanVal(data.reg_date) || null,
          title: `Transferred to ${locChain[i]}`,
          description: `Recorded location progression from ${locChain[i - 1]} to ${locChain[i]}.`,
          from_location: locChain[i - 1],
          to_location: locChain[i],
          officer_or_driver: cleanVal(data.driver) || null,
          workshop_or_entity: cleanVal(data.division) || cleanVal(data.province) || null,
        });
      }
    }
  } else if (cleanVal(data.current_location)) {
    events.push({
      event_type: 'LOCATION_TRANSFER',
      event_date: cleanVal(data.reg_date) || cleanVal(data.date_taken_over_rda) || null,
      title: `Stationed at ${cleanVal(data.current_location)}`,
      description: `Current stationed location: ${cleanVal(data.current_location)}${cleanVal(data.division) ? ` (${cleanVal(data.division)})` : ''}.`,
      from_location: null,
      to_location: cleanVal(data.current_location),
      officer_or_driver: cleanVal(data.driver) || null,
      workshop_or_entity: cleanVal(data.ho_project_plant_emu) || null,
    });
  }

  if (cleanVal(data.assigned_status).toLowerCase() === 'yes' || cleanVal(data.assigned_person_name) || cleanVal(data.assigned_designation)) {
    const assignee = [cleanVal(data.assigned_person_name), cleanVal(data.assigned_designation)].filter(Boolean).join(' — ');
    events.push({
      event_type: 'ASSIGNMENT',
      event_date: cleanVal(data.reg_date) || null,
      title: 'Vehicle Assigned',
      description: `Assigned${assignee ? ` to ${assignee}` : ''}${cleanVal(data.driver) ? ` | Driver: ${cleanVal(data.driver)}` : ''}.`,
      from_location: null,
      to_location: cleanVal(data.current_location) || cleanVal(data.division) || null,
      officer_or_driver: assignee || cleanVal(data.driver) || null,
      workshop_or_entity: cleanVal(data.pd_ce_ee) || null,
    });
  }

  if (cleanVal(data.under_repair).toLowerCase() === 'yes' || cleanVal(data.repaired_at)) {
    events.push({
      event_type: 'REPAIR_START',
      event_date: null,
      title: cleanVal(data.under_repair).toLowerCase() === 'yes' ? 'Currently Under Repair' : 'Repair Record Logged',
      description: cleanVal(data.repaired_at)
        ? `Repair / service workshop: ${cleanVal(data.repaired_at)}.`
        : 'Flagged as under repair in registry.',
      from_location: cleanVal(data.current_location) || null,
      to_location: cleanVal(data.repaired_at) || null,
      officer_or_driver: cleanVal(data.driver) || null,
      workshop_or_entity: cleanVal(data.repaired_at) || null,
    });
  }

  if (cleanVal(data.disposal_file_comment)) {
    events.push({
      event_type: 'DISPOSAL',
      event_date: null,
      title: 'Disposal File Note',
      description: cleanVal(data.disposal_file_comment),
      from_location: cleanVal(data.current_location) || null,
      to_location: null,
      officer_or_driver: null,
      workshop_or_entity: 'RDA Disposal Committee',
    });
  }

  for (const ev of events) {
    insertStmt.run(
      vehicleId,
      ev.event_type,
      ev.event_date,
      ev.title,
      ev.description,
      ev.from_location,
      ev.to_location,
      ev.officer_or_driver,
      ev.workshop_or_entity,
      recordedBy
    );
  }
}

function seedDemoDataIfEmpty() {
  const seededFlag = db.prepare("SELECT value FROM app_meta WHERE key = 'initial_seed_done'").get();
  if (seededFlag?.value === '1') return;

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM vehicles').get();
  if (countRow.cnt > 0) {
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_seed_done', '1')").run();
    return;
  }

  const demoVehicles = [
    {
      serial_no: '001',
      assets_code: 'RDA/WP/DC/0142',
      registration_number: 'WP CAB-4821',
      make_model: 'Toyota Hilux Double Cab 4WD',
      type: 'Diesel',
      chassis_no: 'MROFR22G500781423',
      engine_no: '2KD-A491820',
      engine_capacity: '2494 cc',
      year_of_manufacture: '2016',
      date_taken_over_rda: '2018-04-12',
      date_reg_sri_lanka: '2016-11-05',
      purchased_price_rs: '8450000',
      location_1: 'Southern Expressway Extension Project',
      location_2: 'Western Province PD Office',
      handed_over: 'Yes',
      current_location: 'Colombo EE Division - Battaramulla',
      disposal_file_comment: '',
      condition_status: 'Running',
      remarks_ranga: 'Regularly serviced at RDA EMU',
      remarks: 'Good running condition; routine 10,000 km service completed.',
      type_of_vehicle: 'Double Cab',
      driver: 'K.A.S. Perera',
      reg_date: '2018-05-01',
      assigned_status: 'Yes',
      assigned_designation: 'Executive Engineer (EE)',
      assigned_person_name: 'Eng. N. Jayawardena',
      province: 'Western',
      pd_ce_ee: 'EE',
      division: 'Colombo',
      ho_project_plant_emu: 'HO / Division',
      location: 'Battaramulla',
      under_repair: 'No',
      repaired_at: 'RDA Mechanical Workshop - Peliyagoda',
      insu_2021: 'Insured - Sri Lanka Insurance (Comprehensive)',
      color: 'White',
      ownership: 'RDA Owned',
      received_from_project: 'Southern Expressway Extension Project (Section 2)',
      received_dated_rda: '2018-04-12',
      source_sheet: 'Western_Province',
    },
    {
      serial_no: '002',
      assets_code: 'RDA/CP/TP/0089',
      registration_number: 'CP LG-1190',
      make_model: 'Mitsubishi Canter Tipper 4D33',
      type: 'Diesel',
      chassis_no: 'FE649E-540192',
      engine_no: '4D33-J88412',
      engine_capacity: '4214 cc',
      year_of_manufacture: '2013',
      date_taken_over_rda: '2014-02-20',
      date_reg_sri_lanka: '2013-09-18',
      purchased_price_rs: '6200000',
      location_1: 'Central Province Plant Yard - Peradeniya',
      location_2: 'Kandy EE Division',
      handed_over: 'Yes',
      current_location: 'RDA EMU Workshop - Katugastota',
      disposal_file_comment: '',
      condition_status: 'Under Repair',
      remarks_ranga: 'Hydraulic cylinder seal leak reported',
      remarks: 'Awaiting spare parts procurement for hydraulic tipper pump.',
      type_of_vehicle: 'Tipper',
      driver: 'R.M. Bandara',
      reg_date: '2014-03-10',
      assigned_status: 'Yes',
      assigned_designation: 'Chief Engineer (CE)',
      assigned_person_name: 'Eng. S.B. Dissanayake',
      province: 'Central',
      pd_ce_ee: 'CE',
      division: 'Kandy',
      ho_project_plant_emu: 'EMU',
      location: 'Katugastota',
      under_repair: 'Yes',
      repaired_at: 'RDA EMU Katugastota',
      insu_2021: 'Insured - Third Party (2021)',
      color: 'Yellow / Blue',
      ownership: 'RDA Owned',
      received_from_project: 'Kandy City Road Rehabilitation Project',
      received_dated_rda: '2014-02-20',
      source_sheet: 'Central_Province',
    },
    {
      serial_no: '003',
      assets_code: 'RDA/SP/SV/0204',
      registration_number: 'SP NA-7312',
      make_model: 'Mitsubishi Montero Sport',
      type: 'Diesel',
      chassis_no: 'MMBGRKG40DF012984',
      engine_no: '4D56-UCJ9921',
      engine_capacity: '2477 cc',
      year_of_manufacture: '2015',
      date_taken_over_rda: '2017-08-14',
      date_reg_sri_lanka: '2015-06-22',
      purchased_price_rs: '12800000',
      location_1: 'Head Office - Sethsiripaya',
      location_2: 'Southern Province PD Office - Galle',
      handed_over: 'Yes',
      current_location: 'Galle PD Office',
      disposal_file_comment: '',
      condition_status: 'Running',
      remarks_ranga: 'Priority inspection vehicle',
      remarks: 'Assigned for Provincial Director field inspections.',
      type_of_vehicle: 'SUV / Jeep',
      driver: 'H.G. Wijesinghe',
      reg_date: '2017-09-01',
      assigned_status: 'Yes',
      assigned_designation: 'Provincial Director (PD)',
      assigned_person_name: 'Eng. P.K. Wickramasinghe',
      province: 'Southern',
      pd_ce_ee: 'PD',
      division: 'Galle',
      ho_project_plant_emu: 'PD Office',
      location: 'Galle',
      under_repair: 'No',
      repaired_at: 'United Motors Galle',
      insu_2021: 'Insured - Comprehensive',
      color: 'Silver',
      ownership: 'RDA Owned',
      received_from_project: 'Matara - Beliatta Road Project',
      received_dated_rda: '2017-08-14',
      source_sheet: 'Southern_Province',
    },
    {
      serial_no: '004',
      assets_code: 'RDA/HO/MG/0019',
      registration_number: 'WP ZA-3308',
      make_model: 'CAT 120K Motor Grader',
      type: 'Diesel / Heavy',
      chassis_no: 'CAT0120KJSZN01821',
      engine_no: 'C7-TXR40119',
      engine_capacity: '7200 cc',
      year_of_manufacture: '2011',
      date_taken_over_rda: '2011-12-03',
      date_reg_sri_lanka: '2011-11-10',
      purchased_price_rs: '24500000',
      location_1: 'Peliyagoda Central Plant Yard',
      location_2: 'Kurunegala Plant Division',
      handed_over: 'No',
      current_location: 'Anuradhapura Plant Yard',
      disposal_file_comment: '',
      condition_status: 'Running',
      remarks_ranga: 'Blade cutting edges replaced 2024',
      remarks: 'Deployed for rural gravel road grading works.',
      type_of_vehicle: 'Motor Grader',
      driver: 'W.A. Karunarathna',
      reg_date: '2011-12-15',
      assigned_status: 'Yes',
      assigned_designation: 'Plant Engineer',
      assigned_person_name: 'Eng. T.M. Herath',
      province: 'North Central',
      pd_ce_ee: 'CE',
      division: 'Anuradhapura',
      ho_project_plant_emu: 'Plant',
      location: 'Anuradhapura',
      under_repair: 'No',
      repaired_at: 'UTE Workshop Colombo',
      insu_2021: 'Insured - Third Party',
      color: 'Yellow',
      ownership: 'RDA Owned',
      received_from_project: 'Northern Road Connectivity Project',
      received_dated_rda: '2011-12-03',
      source_sheet: 'Plant_Machinery',
    },
    {
      serial_no: '005',
      assets_code: 'RDA/NW/DC/0064',
      registration_number: 'NW PB-9045',
      make_model: 'Nissan Navara Double Cab',
      type: 'Diesel',
      chassis_no: 'MNTVCUD40Z0031902',
      engine_no: 'YD25-441082T',
      engine_capacity: '2488 cc',
      year_of_manufacture: '2009',
      date_taken_over_rda: '2010-03-18',
      date_reg_sri_lanka: '2009-10-02',
      purchased_price_rs: '4850000',
      location_1: 'Kurunegala EE Office',
      location_2: 'Chilaw Maintenance Unit',
      handed_over: 'Yes',
      current_location: 'Kurunegala Disposal Yard',
      disposal_file_comment: 'Recommended for Board of Survey disposal (File No: RDA/DISP/2025/114)',
      condition_status: 'Unserviceable / Disposal',
      remarks_ranga: 'Engine overhaul uneconomical',
      remarks: 'Board of Survey completed; awaiting auction approval.',
      type_of_vehicle: 'Double Cab',
      driver: 'Unassigned',
      reg_date: '2010-04-01',
      assigned_status: 'No',
      assigned_designation: 'Unassigned',
      assigned_person_name: '',
      province: 'North Western',
      pd_ce_ee: 'EE',
      division: 'Kurunegala',
      ho_project_plant_emu: 'EMU',
      location: 'Kurunegala',
      under_repair: 'No',
      repaired_at: 'AMW Kurunegala',
      insu_2021: 'Expired - Laid Up',
      color: 'Silver',
      ownership: 'RDA Owned',
      received_from_project: 'Puttalam - Anuradhapura Road Project',
      received_dated_rda: '2010-03-18',
      source_sheet: 'Disposal_List',
    },
    {
      serial_no: '006',
      assets_code: 'RDA/HO/VN/0312',
      registration_number: 'WP ND-5519',
      make_model: 'Toyota HiAce Commuter Van',
      type: 'Diesel',
      chassis_no: 'KDH222-0049182',
      engine_no: '1KD-2190441',
      engine_capacity: '2982 cc',
      year_of_manufacture: '2017',
      date_taken_over_rda: '2018-01-10',
      date_reg_sri_lanka: '2017-07-19',
      purchased_price_rs: '9600000',
      location_1: 'Head Office - Transport Pool',
      location_2: 'Head Office - Sethsiripaya',
      handed_over: 'Yes',
      current_location: 'Head Office - Battaramulla',
      disposal_file_comment: '',
      condition_status: 'Running',
      remarks_ranga: 'Pool transport for HO inspection teams',
      remarks: 'Active in Head Office Transport Division.',
      type_of_vehicle: 'Van',
      driver: 'M.D.N. Silva',
      reg_date: '2018-01-25',
      assigned_status: 'Yes',
      assigned_designation: 'Director (Mechanical)',
      assigned_person_name: 'Eng. L.R. Senanayake',
      province: 'Western',
      pd_ce_ee: 'HO',
      division: 'Head Office',
      ho_project_plant_emu: 'HO',
      location: 'Sethsiripaya, Battaramulla',
      under_repair: 'No',
      repaired_at: 'Toyota Lanka - Wattala',
      insu_2021: 'Insured - Sri Lanka Insurance',
      color: 'White',
      ownership: 'RDA Owned',
      received_from_project: 'Central Expressway Project (Stage 1)',
      received_dated_rda: '2018-01-10',
      source_sheet: 'Head_Office',
    },
    {
      serial_no: '007',
      assets_code: 'RDA/SB/LR/0115',
      registration_number: 'SG LK-8820',
      make_model: 'Isuzu ELF Crew Cab Lorry',
      type: 'Diesel',
      chassis_no: 'NPR75L-7012943',
      engine_no: '4HK1-893012',
      engine_capacity: '5193 cc',
      year_of_manufacture: '2014',
      date_taken_over_rda: '2015-06-08',
      date_reg_sri_lanka: '2014-12-11',
      purchased_price_rs: '5750000',
      location_1: 'Ratnapura EE Division',
      location_2: 'Kegalle Road Maintenance Unit',
      handed_over: 'Yes',
      current_location: 'Ratnapura EE Yard',
      disposal_file_comment: '',
      condition_status: 'Under Repair',
      remarks_ranga: 'Clutch plate & gearbox overhaul',
      remarks: 'Sent to private approved garage under tender.',
      type_of_vehicle: 'Lorry',
      driver: 'D.P. Kumara',
      reg_date: '2015-06-20',
      assigned_status: 'Yes',
      assigned_designation: 'Executive Engineer (EE)',
      assigned_person_name: 'Eng. A.V. Gunasekara',
      province: 'Sabaragamuwa',
      pd_ce_ee: 'EE',
      division: 'Ratnapura',
      ho_project_plant_emu: 'Project',
      location: 'Ratnapura',
      under_repair: 'Yes',
      repaired_at: 'Sabaragamuwa Motors - Ratnapura',
      insu_2021: 'Insured - Comprehensive',
      color: 'Blue',
      ownership: 'Project Transfer',
      received_from_project: 'Ratnapura - Pelmadulla Highway Project',
      received_dated_rda: '2015-06-08',
      source_sheet: 'Sabaragamuwa_Province',
    },
    {
      serial_no: '008',
      assets_code: 'RDA/EP/DC/0178',
      registration_number: 'EP PE-2410',
      make_model: 'Mitsubishi L200 Double Cab',
      type: 'Diesel',
      chassis_no: 'MMBJNKB40BD051822',
      engine_no: '4D56-KAA4421',
      engine_capacity: '2477 cc',
      year_of_manufacture: '2012',
      date_taken_over_rda: '2013-05-14',
      date_reg_sri_lanka: '2012-11-28',
      purchased_price_rs: '5100000',
      location_1: 'Ampara EE Division',
      location_2: 'Batticaloa CE Office',
      handed_over: 'No',
      current_location: 'Trincomalee EE Division',
      disposal_file_comment: '',
      condition_status: 'Fair',
      remarks_ranga: 'Body rust treated 2023',
      remarks: 'Available in Eastern Province pool; needs AC compressor check.',
      type_of_vehicle: 'Double Cab',
      driver: 'S. Thangarajah',
      reg_date: '2013-06-02',
      assigned_status: 'No',
      assigned_designation: 'Pool Vehicle',
      assigned_person_name: '',
      province: 'Eastern',
      pd_ce_ee: 'EE',
      division: 'Trincomalee',
      ho_project_plant_emu: 'EMU',
      location: 'Trincomalee',
      under_repair: 'No',
      repaired_at: 'Eastern EMU Trincomalee',
      insu_2021: 'Insured - Third Party',
      color: 'White',
      ownership: 'RDA Owned',
      received_from_project: 'Eastern Province Road Rehabilitation Project',
      received_dated_rda: '2013-05-14',
      source_sheet: 'Eastern_Province',
    },
  ];

  const colKeys = RDA_COLUMNS.map((c) => c.key);
  const placeholders = colKeys.map(() => '?').join(', ');
  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (${colKeys.join(', ')}, source_sheet, is_demo)
    VALUES (${placeholders}, ?, 1)
  `);

  db.exec('BEGIN');
  try {
    for (const v of demoVehicles) {
      const values = colKeys.map((k) => cleanVal(v[k]));
      const info = insertVehicle.run(...values, v.source_sheet || 'Demo');
      generateInitialHistoryEvents(Number(info.lastInsertRowid), v, 'Initial Seed');
    }
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_seed_done', '1')").run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Failed to seed demo data:', err);
  }
}

seedDemoDataIfEmpty();

module.exports = {
  db,
  DB_PATH,
  cleanVal,
  generateInitialHistoryEvents,
};
