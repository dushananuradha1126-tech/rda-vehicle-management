import React, { useState, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  Download,
  AlertCircle,
  Layers,
  Trash2,
  ArrowRight,
} from 'lucide-react';

export default function ExcelImportExportView({
  api,
  stats,
  onImportComplete,
  onGoToFleet,
}) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selectedSheets, setSelectedSheets] = useState([]);
  const [customMappings, setCustomMappings] = useState({});
  const [duplicateMode, setDuplicateMode] = useState('update');
  const [clearDemo, setClearDemo] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState('');
  const [batches, setBatches] = useState([]);
  const [activePreviewSheet, setActivePreviewSheet] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const loadBatches = async () => {
    try {
      const res = await api.getImportBatches();
      setBatches(res.batches || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadBatches();
  }, []);

  const handleFileSelect = async (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    setError('');
    setImportResult(null);
    setLoadingPreview(true);
    try {
      const res = await api.previewExcel(selectedFile);
      setPreview(res);
      const nonEmptySheets = res.sheets
        .filter((s) => s.rowCount > 0)
        .map((s) => s.sheetName);
      setSelectedSheets(nonEmptySheets);
      const initialMap = {};
      res.sheets.forEach((s) => {
        initialMap[s.sheetName] = { ...s.mapping };
      });
      setCustomMappings(initialMap);
      setActivePreviewSheet(nonEmptySheets[0] || res.sheets[0]?.sheetName || '');
    } catch (err) {
      setError(err.message);
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const toggleSheet = (name) => {
    setSelectedSheets((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const handleMappingChange = (sheetName, rawHeader, canonicalKey) => {
    setCustomMappings((prev) => ({
      ...prev,
      [sheetName]: {
        ...(prev[sheetName] || {}),
        [rawHeader]: canonicalKey || null,
      },
    }));
  };

  const handleImport = async () => {
    if (!file || selectedSheets.length === 0) return;
    setImporting(true);
    setError('');
    try {
      const result = await api.importExcel({
        file,
        selectedSheets,
        customMappings,
        duplicateMode,
        clearDemo,
      });
      setImportResult(result);
      await loadBatches();
      onImportComplete && onImportComplete();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleClearDemoOnly = async () => {
    if (!window.confirm('Remove all sample demo vehicles from the database?')) return;
    try {
      await api.clearDemoVehicles();
      onImportComplete && onImportComplete();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearAllData = async () => {
    if (
      !window.confirm(
        'Are you sure you want to delete ALL vehicles, history events, and Excel import logs so you can upload a fresh dataset?'
      )
    ) {
      return;
    }
    try {
      await api.clearAllVehicles();
      setImportResult(null);
      await loadBatches();
      onImportComplete && onImportComplete();
    } catch (err) {
      alert(err.message);
    }
  };

  const activeSheetObj = preview?.sheets?.find((s) => s.sheetName === activePreviewSheet);

  return (
    <div className="space-y-6">
      {/* Top Export & Template Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            1. Export Full Registry
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Download all RDA vehicles and their complete lifecycle history timeline as a multi-sheet Excel workbook.
          </p>
          <a
            href={api.getExportUrl({ includeHistory: 'true' })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export Fleet + History (.xlsx)
          </a>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Download className="h-4 w-4 text-blue-600" />
            2. Standard 38-Column Template
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Download a blank Excel template pre-formatted with your exact 38 Road Development Authority column headers.
          </p>
          <a
            href={api.getTemplateUrl()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            Download Template (.xlsx)
          </a>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Trash2 className="h-4 w-4 text-rose-600" />
            3. Reset / Clear Fleet Data
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            {stats?.summary?.total > 0
              ? `Currently ${stats.summary.total.toLocaleString()} vehicle(s) stored in database.${
                  stats.summary.demo_count > 0 ? ` (${stats.summary.demo_count} demo)` : ''
                }`
              : 'Database is currently empty and ready for a fresh Excel upload.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {stats?.summary?.demo_count > 0 && (
              <button
                type="button"
                onClick={handleClearDemoOnly}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                Clear Sample Only
              </button>
            )}
            {stats?.summary?.total > 0 && (
              <button
                type="button"
                onClick={handleClearAllData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Uploaded Data
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h3 className="text-base font-bold text-slate-900">
          Import Existing RDA Excel Workbook (.xlsx / .xls / .csv)
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Supports workbooks with <strong>multiple sheets / tables</strong>. Automatically detects header rows and maps all 38 RDA columns (Serial No, Assets Code, Registration Number, Make &amp; Model, Chassis No, Engine No, Dates, Locations, Driver, Province, Division, Repair, Insurance, Disposal, etc.).
        </p>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            const dropped = e.dataTransfer?.files?.[0];
            if (dropped) handleFileSelect(dropped);
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-500 hover:bg-slate-100/60'
          }`}
        >
          <Upload className="h-8 w-8 text-slate-500" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {file
              ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`
              : 'Click or drag & drop your Excel or CSV file here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports multi-sheet .xlsx, .xlsm, .xlsb, .xls, .ods, and .csv files up to 100 MB
          </p>
          <input
            type="file"
            accept=".xlsx,.xlsm,.xlsb,.xls,.ods,.csv"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = '';
              if (selected) handleFileSelect(selected);
            }}
          />
        </label>

        {loadingPreview && (
          <div className="mt-4 rounded-lg bg-slate-100 px-4 py-3 text-xs font-medium text-slate-700">
            Inspecting workbook sheets and matching RDA columns...
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {importResult && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    Excel Import Completed Successfully!
                  </h4>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Inserted <strong>{importResult.inserted}</strong> new vehicles • Updated{' '}
                    <strong>{importResult.updated}</strong> existing • Skipped{' '}
                    <strong>{importResult.skipped}</strong> empty/duplicate rows across{' '}
                    {importResult.sheetsImported.length} sheet(s).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToFleet}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Open Fleet Registry
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Workbook Preview & Sheet Selection */}
        {preview && (
          <div className="mt-6 space-y-5 border-t border-slate-200 pt-5">
            <div>
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Layers className="h-4 w-4 text-indigo-600" />
                Detected Sheets / Tables ({preview.sheets.length})
              </h4>
              <p className="mt-0.5 text-xs text-slate-500">
                Select which sheets to import. Click a sheet name to inspect or adjust its column mapping.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {preview.sheets.map((s) => {
                  const isSelected = selectedSheets.includes(s.sheetName);
                  const isInspecting = activePreviewSheet === s.sheetName;
                  return (
                    <div
                      key={s.sheetName}
                      onClick={() => setActivePreviewSheet(s.sheetName)}
                      className={`cursor-pointer rounded-xl border p-3.5 transition ${
                        isInspecting
                          ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2 text-xs font-bold text-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSheet(s.sheetName)}
                            className="h-4 w-4 rounded border-slate-300 text-slate-900"
                          />
                          {s.sheetName}
                        </label>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                          {s.rowCount} rows
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Matched {s.matchedCount} of {s.headers.length} columns (Header row #{s.headerRowIndex + 1})
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Sheet Mapping & Sample Preview */}
            {activeSheetObj && activeSheetObj.headers.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Column Mapping — Sheet &ldquo;{activeSheetObj.sheetName}&rdquo;
                  </h5>
                  <span className="text-xs text-slate-500">
                    Adjust any unmapped Excel header below
                  </span>
                </div>

                <div className="mt-3 grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {activeSheetObj.headers.map((rawCol) => {
                    const mappedKey = customMappings[activeSheetObj.sheetName]?.[rawCol] || '';
                    return (
                      <div
                        key={rawCol}
                        className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-2.5"
                      >
                        <span className="truncate text-[11px] font-semibold text-slate-800" title={rawCol}>
                          Excel: {rawCol}
                        </span>
                        <select
                          value={mappedKey}
                          onChange={(e) =>
                            handleMappingChange(activeSheetObj.sheetName, rawCol, e.target.value)
                          }
                          className={`rounded border px-2 py-1 text-[11px] ${
                            mappedKey
                              ? 'border-emerald-300 bg-emerald-50/60 font-medium text-emerald-900'
                              : 'border-amber-300 bg-amber-50/60 text-amber-900'
                          }`}
                        >
                          <option value="">-- Ignore Column --</option>
                          {preview.canonicalColumns.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.excelHeader}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Import Options & Action */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs font-semibold text-slate-700">Duplicate Handling:</label>
                  <select
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                  >
                    <option value="update">Update existing (match Reg No / Assets Code) &amp; log history</option>
                    <option value="skip">Skip existing vehicles</option>
                    <option value="insert">Insert all rows as new entries</option>
                  </select>
                </div>

                {stats?.summary?.demo_count > 0 && (
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={clearDemo}
                      onChange={(e) => setClearDemo(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-slate-900"
                    />
                    Replace sample demo vehicles ({stats.summary.demo_count}) on import
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={importing || selectedSheets.length === 0}
                onClick={handleImport}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {importing
                  ? 'Importing Workbook...'
                  : `Import ${selectedSheets.length} Selected Sheet(s)`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Import Audit History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">Excel Import Audit Log</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">File Name</th>
                <th className="px-4 py-3">Sheets Imported</th>
                <th className="px-4 py-3">Inserted</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3">Skipped</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Date / Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{b.filename}</td>
                  <td className="px-4 py-3 text-slate-600">{b.sheets_imported}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-emerald-700">{b.rows_inserted}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-indigo-700">{b.rows_updated}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{b.rows_skipped}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{b.duplicate_mode}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{b.created_at}</td>
                </tr>
              ))}
              {batches.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No Excel imports run yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
