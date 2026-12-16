# Road Development Authority (RDA) — Vehicle History & Fleet Management System

Full-stack web application for managing the Road Development Authority vehicle fleet, Excel multi-sheet imports/exports, and complete vehicle lifecycle history.

## Project Location

`C:\Users\MSI\.gemini\antigravity\scratch\rda-vehicle-management`

## Quick Start (Anytime Later)

1. Ensure **MongoDB** is running locally on `mongodb://127.0.0.1:27017` (database: `rda_fleet`).
2. Double-click **`start-rda-website.bat`** in this folder — it will start the backend server and open `http://localhost:4000` in your browser.

Or start manually from PowerShell:

```powershell
cd C:\Users\MSI\.gemini\antigravity\scratch\rda-vehicle-management\server
node src/index.js
```

Then open `http://localhost:4000`.

## Development Mode

Run backend and frontend dev servers separately if editing code:

```powershell
# Terminal 1 (Backend API on port 4000)
cd C:\Users\MSI\.gemini\antigravity\scratch\rda-vehicle-management\server
node --watch src/index.js

# Terminal 2 (Vite frontend on port 5173)
cd C:\Users\MSI\.gemini\antigravity\scratch\rda-vehicle-management\client
npm.cmd run dev
```

Rebuild the production frontend bundle after UI changes:

```powershell
cd C:\Users\MSI\.gemini\antigravity\scratch\rda-vehicle-management\client
npm.cmd run build
```

## Main Features

- **Customizable Excel-Column Dashboard:** KPI cards (`Total Fleet`, `In Use / Serviceable`, `Under Repair`, `Not In Use / Disposal`, `With Number Plate`, `Recorded Purchase Value`), customizable breakdown cards for any of the 38 Excel columns + `Source Sheet`, click-to-filter navigation, and a recent lifecycle history feed.
- **Fleet Registry & Search:** Multi-column search, quick status tabs, column presets (including all 38 Excel columns), multi-facet filters, inline add/edit/delete, and filtered `.xlsx` export.
- **Vehicle History Timeline Drawer:** Detailed vehicle specs and chronological event log (Registration, Taken Over by RDA, Handover, Location Transfers, Assignments, Repairs, Insurance, Disposal) with automatic audit logging on edits and custom event entry.
- **Multi-Sheet Excel Import / Export:** Drag-and-drop or browse `.xlsx`, `.xlsm`, `.xlsb`, `.xls`, `.ods`, and `.csv` workbooks up to 100 MB, smart header-row detection, per-sheet column mapping, duplicate handling (`update` / `skip` / `insert`), import audit log, 38-column template download, and full fleet + history Excel export.
