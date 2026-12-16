import React, { useState, useEffect, useMemo } from 'react';
import {
  Truck,
  CheckCircle2,
  Wrench,
  FileWarning,
  Banknote,
  History,
  ArrowRight,
  MapPin,
  FileSpreadsheet,
  Plus,
  X,
  RotateCcw,
  SlidersHorizontal,
  CarFront,
} from 'lucide-react';
import { PlateBadge, getEventMeta } from './StatusBadges';

const STORAGE_KEY = 'rda_dashboard_columns_v1';

// Columns that are less useful as grouped bar charts by default (unique per vehicle)
const UNIQUE_ID_KEYS = new Set([
  'serial_no',
  'registration_number',
  'chassis_no',
  'engine_no',
  'assets_code',
]);

const PREFERRED_DEFAULT_ORDER = [
  'type',
  'make_model',
  'condition_status',
  'division',
  'year_of_manufacture',
  'source_sheet',
  'location',
  'province',
  'ho_project_plant_emu',
  'ownership',
  'type_of_vehicle',
  'assigned_status',
];

const BAR_COLORS = [
  'bg-indigo-600',
  'bg-slate-800',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-sky-600',
  'bg-teal-600',
  'bg-rose-600',
  'bg-violet-600',
];

function formatLkr(amount) {
  if (!amount) return 'Rs. 0';
  if (amount >= 1_000_000_000) return `Rs. ${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `Rs. ${(amount / 1_000_000).toFixed(2)}M`;
  return `Rs. ${amount.toLocaleString('en-LK')}`;
}

function pickDefaultColumns(coverage = []) {
  if (!coverage.length) {
    return ['type', 'make_model', 'condition_status', 'division', 'year_of_manufacture', 'source_sheet'];
  }
  const covMap = new Map(coverage.map((c) => [c.key, c.nonEmptyCount]));
  const picked = [];

  for (const key of PREFERRED_DEFAULT_ORDER) {
    if ((covMap.get(key) || 0) > 0 && !picked.includes(key)) {
      picked.push(key);
    }
    if (picked.length >= 6) break;
  }

  if (picked.length < 6) {
    const remaining = [...coverage]
      .filter((c) => c.nonEmptyCount > 0 && !picked.includes(c.key) && !UNIQUE_ID_KEYS.has(c.key))
      .sort((a, b) => b.nonEmptyCount - a.nonEmptyCount);
    for (const c of remaining) {
      picked.push(c.key);
      if (picked.length >= 6) break;
    }
  }

  if (picked.length === 0) {
    return ['type', 'make_model', 'condition_status', 'division', 'year_of_manufacture', 'source_sheet'];
  }
  return picked;
}

function BreakdownCard({
  fieldKey,
  columnOptions,
  breakdown,
  loadingBreakdown,
  barColor,
  canRemove,
  onChangeColumn,
  onRemove,
  onItemClick,
}) {
  const items = breakdown?.items || [];
  const nonEmptyCount = breakdown?.nonEmptyCount ?? 0;
  const emptyCount = breakdown?.emptyCount ?? 0;
  const max = Math.max(1, ...items.slice(0, 8).map((i) => i.count));

  const populatedOpts = columnOptions.filter((c) => c.nonEmptyCount > 0);
  const emptyOpts = columnOptions.filter((c) => c.nonEmptyCount === 0);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <select
          value={fieldKey}
          onChange={(e) => onChangeColumn(e.target.value)}
          aria-label="Select Excel column for dashboard card"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
        >
          {populatedOpts.length > 0 && (
            <optgroup label="Populated Excel Columns">
              {populatedOpts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.excelHeader} ({c.nonEmptyCount.toLocaleString()})
                </option>
              ))}
            </optgroup>
          )}
          {emptyOpts.length > 0 && (
            <optgroup label="Empty Columns in Current Excel (0)">
              {emptyOpts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.excelHeader} (0 — empty)
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            title="Remove card from dashboard"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-4 flex-1 space-y-2.5">
        {loadingBreakdown && items.length === 0 ? (
          <div className="space-y-2 py-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-5 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : (
          <>
            {items.slice(0, 8).map((item) => {
              const pct = Math.max(4, Math.round((item.count / max) * 100));
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onItemClick(fieldKey, item.label)}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-slate-700 group-hover:text-blue-700">
                      {item.label}
                    </span>
                    <span className="ml-2 font-mono font-semibold text-slate-900">
                      {item.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor} group-hover:opacity-85`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
            {items.length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">
                This Excel column has no values in the uploaded dataset. Select a populated column above.
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        <span>
          <strong className="text-slate-700">{nonEmptyCount.toLocaleString()}</strong> populated
          {items.length > 8 ? ` • Top 8 of ${items.length}` : ''}
        </span>
        <span>{emptyCount.toLocaleString()} empty</span>
      </div>
    </div>
  );
}

export default function DashboardView({
  stats,
  api,
  loading,
  onNavigateFleet,
  onSelectVehicleId,
  onNavigateImport,
}) {
  const coverage = useMemo(() => stats?.columnCoverage || [], [stats]);

  const [selectedFields, setSelectedFields] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const activeFields = useMemo(() => {
    if (selectedFields && selectedFields.length > 0) return selectedFields;
    return pickDefaultColumns(coverage);
  }, [selectedFields, coverage]);

  const [extraBreakdowns, setExtraBreakdowns] = useState({});
  const [loadingFields, setLoadingFields] = useState({});

  const updateSelectedFields = (nextFields) => {
    setSelectedFields(nextFields);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextFields));
    } catch {
      // ignore
    }
  };

  const handleResetColumns = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setSelectedFields(null);
  };

  useEffect(() => {
    if (!api || !stats) return;
    const preloaded = stats.breakdowns || {};
    const missing = activeFields.filter((f) => !preloaded[f] && !extraBreakdowns[f] && !loadingFields[f]);
    if (missing.length === 0) return;

    missing.forEach((field) => {
      setLoadingFields((prev) => ({ ...prev, [field]: true }));
      api
        .getBreakdown(field)
        .then((res) => {
          setExtraBreakdowns((prev) => ({ ...prev, [field]: res }));
        })
        .catch((err) => console.error(`Breakdown failed for ${field}:`, err))
        .finally(() => {
          setLoadingFields((prev) => ({ ...prev, [field]: false }));
        });
    });
  }, [activeFields, stats, api, extraBreakdowns, loadingFields]);

  // Clear cached custom breakdowns whenever stats refreshes (e.g. after a new Excel upload)
  useEffect(() => {
    setExtraBreakdowns({});
  }, [stats]);

  if (loading && !stats) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  const s = stats?.summary || {};
  const kpis = [
    {
      label: 'Total Fleet Vehicles',
      value: (s.total || 0).toLocaleString(),
      sub: `${s.sheet_count || 0} Excel sheets • ${(s.totalHistoryEvents || 0).toLocaleString()} history events`,
      icon: Truck,
      accent: 'bg-slate-900 text-white',
      onClick: () => onNavigateFleet({}),
    },
    {
      label: 'In Use / Serviceable',
      value: (s.running_count || 0).toLocaleString(),
      sub: 'Condition: In Use / Running / Good',
      icon: CheckCircle2,
      accent: 'bg-emerald-600 text-white',
      onClick: () => onNavigateFleet({ in_use_only: 'true' }),
    },
    {
      label: 'Under Repair',
      value: (s.under_repair_count || 0).toLocaleString(),
      sub: 'Flagged Under Repair or in Workshop/EMU',
      icon: Wrench,
      accent: 'bg-amber-500 text-white',
      onClick: () => onNavigateFleet({ repair_any: 'true' }),
    },
    {
      label: 'Not In Use / Disposal',
      value: (s.disposal_count || 0).toLocaleString(),
      sub: 'Not in use, disposed, or with disposal file note',
      icon: FileWarning,
      accent: 'bg-rose-600 text-white',
      onClick: () => onNavigateFleet({ disposal_only: 'true' }),
    },
    {
      label: 'With Number Plate (Reg. No)',
      value: (s.registered_count || 0).toLocaleString(),
      sub: `${Math.max(0, (s.total || 0) - (s.registered_count || 0)).toLocaleString()} without registration no.`,
      icon: CarFront,
      accent: 'bg-indigo-600 text-white',
      onClick: () => onNavigateFleet({ has_reg: 'true' }),
    },
    {
      label: 'Recorded Purchase Value',
      value: formatLkr(s.totalAssetValueRs || 0),
      sub: `${(s.priced_count || 0).toLocaleString()} vehicle(s) with price in Excel`,
      icon: Banknote,
      accent: 'bg-teal-700 text-white',
      onClick: () => onNavigateFleet({}),
    },
  ];

  const handleAddCard = () => {
    const unused = coverage.find((c) => c.nonEmptyCount > 0 && !activeFields.includes(c.key)) || coverage[0];
    if (!unused) return;
    updateSelectedFields([...activeFields, unused.key]);
  };

  const handleChangeCardColumn = (idx, newKey) => {
    const next = [...activeFields];
    next[idx] = newKey;
    updateSelectedFields(next);
  };

  const handleRemoveCard = (idx) => {
    if (activeFields.length <= 1) return;
    updateSelectedFields(activeFields.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      {s.demo_count > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Sample RDA Dataset Active ({s.demo_count} demo vehicles)
              </p>
              <p className="text-xs text-amber-800">
                Upload your Excel (.xlsx / .csv) file anytime to import all sheets and automatically replace sample records.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateImport}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
          >
            Import My Excel Dataset
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition hover:border-slate-300 hover:shadow-sm"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
              </div>
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Customizable Excel Column Breakdowns */}
      <div className="space-y-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-700" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Excel Column Breakdowns
              </h3>
              <p className="text-xs text-slate-500">
                Switch any card to any Excel sheet column, or click a bar to filter those vehicles in Fleet Registry.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedFields && (
              <button
                type="button"
                onClick={handleResetColumns}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Populated Columns
              </button>
            )}
            <button
              type="button"
              onClick={handleAddCard}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Excel Column Card
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {activeFields.map((fieldKey, idx) => {
            const breakdown = stats?.breakdowns?.[fieldKey] || extraBreakdowns[fieldKey];
            return (
              <BreakdownCard
                key={`${fieldKey}-${idx}`}
                fieldKey={fieldKey}
                columnOptions={coverage}
                breakdown={breakdown}
                loadingBreakdown={Boolean(loadingFields[fieldKey])}
                barColor={BAR_COLORS[idx % BAR_COLORS.length]}
                canRemove={activeFields.length > 1}
                onChangeColumn={(newKey) => handleChangeCardColumn(idx, newKey)}
                onRemove={() => handleRemoveCard(idx)}
                onItemClick={(key, val) => onNavigateFleet({ [key]: val })}
              />
            );
          })}
        </div>
      </div>

      {/* Recent Vehicle Lifecycle History Feed */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Fleet History &amp; Lifecycle Events
            </h3>
          </div>
          <span className="text-xs text-slate-500">Click any event to inspect vehicle timeline</span>
        </div>
        <div className="divide-y divide-slate-100">
          {(stats?.recentHistory || []).map((ev) => {
            const meta = getEventMeta(ev.event_type);
            const Icon = meta.icon;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectVehicleId(ev.vehicle_id)}
                className="flex w-full items-start gap-3.5 px-5 py-3.5 text-left transition hover:bg-slate-50"
              >
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.dotCls}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PlateBadge regNo={ev.registration_number} />
                    <span className="text-xs font-medium text-slate-500">{ev.make_model}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeCls}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">{ev.title}</p>
                  {ev.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{ev.description}</p>
                  )}
                  {(ev.from_location || ev.to_location) && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                      <MapPin className="h-3 w-3" />
                      {ev.from_location || 'Origin'} → {ev.to_location || 'Destination'}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs font-medium text-slate-600">
                    {ev.event_date || ev.created_at?.slice(0, 10)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{ev.recorded_by}</p>
                </div>
              </button>
            );
          })}
          {(!stats?.recentHistory || stats.recentHistory.length === 0) && (
            <div className="px-5 py-8 text-center text-sm text-slate-400">
              No lifecycle events logged yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
