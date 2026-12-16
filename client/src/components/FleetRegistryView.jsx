import React, { useState } from 'react';
import {
  Search,
  Plus,
  Download,
  History,
  Pencil,
  Trash2,
  Filter,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Columns3,
} from 'lucide-react';
import { PlateBadge, ConditionBadge, RepairBadge, AssignedBadge } from './StatusBadges';

const COLUMN_PRESETS = {
  overview: {
    label: 'Overview (Populated Excel)',
    keys: [
      'registration_number',
      'make_model',
      'type',
      'year_of_manufacture',
      'division',
      'location',
      'condition_status',
      'source_sheet',
      'assets_code',
      'under_repair',
    ],
  },
  specs: {
    label: 'Technical & Acquisition',
    keys: [
      'serial_no',
      'registration_number',
      'assets_code',
      'make_model',
      'type',
      'chassis_no',
      'engine_no',
      'engine_capacity',
      'year_of_manufacture',
      'color',
      'date_reg_sri_lanka',
      'date_taken_over_rda',
      'purchased_price_rs',
      'ownership',
      'received_from_project',
      'received_dated_rda',
    ],
  },
  locations: {
    label: 'Location & Assignment',
    keys: [
      'registration_number',
      'province',
      'pd_ce_ee',
      'division',
      'ho_project_plant_emu',
      'location',
      'location_1',
      'location_2',
      'current_location',
      'handed_over',
      'assigned_status',
      'assigned_designation',
      'assigned_person_name',
      'driver',
    ],
  },
  repairs: {
    label: 'Repairs, Insurance & Disposal',
    keys: [
      'registration_number',
      'make_model',
      'condition_status',
      'under_repair',
      'repaired_at',
      'insu_2021',
      'disposal_file_comment',
      'remarks_ranga',
      'remarks',
    ],
  },
  all: {
    label: 'All 38 Excel Columns',
    keys: null, // uses all canonical columns
  },
};

export default function FleetRegistryView({
  columns,
  defaultQuery,
  vehiclesData,
  filterOptions,
  query,
  setQuery,
  loading,
  onSelectVehicle,
  onAddVehicle,
  onEditVehicle,
  onDeleteVehicle,
  exportUrl,
}) {
  const [preset, setPreset] = useState('overview');
  const [showFilters, setShowFilters] = useState(true);

  const visibleColumns =
    preset === 'all'
      ? columns
      : COLUMN_PRESETS[preset].keys
          .map((k) => columns.find((c) => c.key === k))
          .filter(Boolean);

  const items = vehiclesData?.items || [];
  const total = vehiclesData?.total || 0;
  const page = vehiclesData?.page || 1;
  const totalPages = vehiclesData?.totalPages || 1;

  const updateFilter = (field, val) => {
    setQuery((prev) => ({
      ...prev,
      [field]: val,
      page: 1,
    }));
  };

  const resetFilters = () => {
    setQuery(
      defaultQuery || {
        q: '',
        type: '',
        make_model: '',
        year_of_manufacture: '',
        location: '',
        province: '',
        division: '',
        ho_project_plant_emu: '',
        condition_status: '',
        under_repair: '',
        repair_any: '',
        in_use_only: '',
        has_reg: '',
        assigned_status: '',
        type_of_vehicle: '',
        source_sheet: '',
        disposal_only: '',
        page: 1,
        limit: 25,
        sortBy: 'id',
        sortDir: 'desc',
      }
    );
  };

  const renderCell = (v, col) => {
    const val = v[col.key];
    switch (col.key) {
      case 'registration_number':
        return <PlateBadge regNo={val} />;
      case 'assets_code':
      case 'chassis_no':
      case 'engine_no':
      case 'serial_no':
        return <span className="font-mono text-xs text-slate-700">{val || '—'}</span>;
      case 'condition_status':
        return <ConditionBadge condition={val} />;
      case 'under_repair':
        return <RepairBadge underRepair={val} />;
      case 'assigned_status':
        return <AssignedBadge assigned={val} />;
      case 'purchased_price_rs': {
        const num = Number(String(val || '').replace(/[^0-9.]/g, ''));
        return val ? (
          <span className="font-mono text-xs text-slate-800">
            {!Number.isNaN(num) && num > 0 ? `Rs. ${num.toLocaleString('en-LK')}` : val}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );
      }
      case 'disposal_file_comment':
      case 'remarks':
      case 'remarks_ranga':
        return val ? (
          <span className="block max-w-[240px] truncate text-xs text-slate-700" title={val}>
            {val}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        );
      default:
        return val ? (
          <span className="text-xs text-slate-700">{val}</span>
        ) : (
          <span className="text-slate-400">—</span>
        );
    }
  };

  const activeQuickTab =
    query.under_repair === 'Yes' || query.repair_any === 'true'
      ? 'repair'
      : query.disposal_only === 'true'
      ? 'disposal'
      : query.assigned_status === 'No'
      ? 'unassigned'
      : 'all';

  const dropdownKeys = new Set([
    'q',
    'type',
    'make_model',
    'year_of_manufacture',
    'division',
    'condition_status',
    'source_sheet',
    'under_repair',
    'repair_any',
    'disposal_only',
    'assigned_status',
    'page',
    'limit',
    'sortBy',
    'sortDir',
  ]);
  const extraActiveFilters = Object.entries(query || {}).filter(
    ([k, v]) => !dropdownKeys.has(k) && v !== undefined && v !== null && String(v).trim() !== ''
  );

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          {/* Quick Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Vehicles' },
              { id: 'repair', label: 'Under Repair' },
              { id: 'unassigned', label: 'Unassigned / Pool' },
              { id: 'disposal', label: 'Disposal / Unserviceable' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'all') {
                    setQuery((p) => ({
                      ...p,
                      under_repair: '',
                      repair_any: '',
                      disposal_only: '',
                      assigned_status: '',
                      in_use_only: '',
                      has_reg: '',
                      page: 1,
                    }));
                  } else if (tab.id === 'repair') {
                    setQuery((p) => ({
                      ...p,
                      under_repair: '',
                      repair_any: 'true',
                      disposal_only: '',
                      assigned_status: '',
                      in_use_only: '',
                      page: 1,
                    }));
                  } else if (tab.id === 'unassigned') {
                    setQuery((p) => ({
                      ...p,
                      under_repair: '',
                      repair_any: '',
                      disposal_only: '',
                      assigned_status: 'No',
                      in_use_only: '',
                      page: 1,
                    }));
                  } else if (tab.id === 'disposal') {
                    setQuery((p) => ({
                      ...p,
                      under_repair: '',
                      repair_any: '',
                      disposal_only: 'true',
                      assigned_status: '',
                      in_use_only: '',
                      page: 1,
                    }));
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeQuickTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Filter className="h-3.5 w-3.5" />
              {showFilters ? 'Hide Filters' : 'Show Filters'}
            </button>

            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered (.xlsx)
            </a>

            <button
              type="button"
              onClick={onAddVehicle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Vehicle
            </button>
          </div>
        </div>

        {/* Search & Column Presets */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query.q || ''}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder="Search by Reg No, Assets Code, Serial No, Chassis, Engine, Driver, Officer, Location, or Remarks..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Columns3 className="h-4 w-4 shrink-0 text-slate-500" />
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              {Object.entries(COLUMN_PRESETS).map(([id, p]) => (
                <option key={id} value={id}>
                  Columns: {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multi-facet Filter Grid */}
        {showFilters && (
          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <select
                value={query.type || ''}
                onChange={(e) => updateFilter('type', e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Types</option>
                {(filterOptions?.type || []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={query.make_model || ''}
                onChange={(e) => updateFilter('make_model', e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Make &amp; Models</option>
                {(filterOptions?.make_model || []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={query.division || ''}
                onChange={(e) => updateFilter('division', e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Divisions</option>
                {(filterOptions?.division || []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={query.year_of_manufacture || ''}
                onChange={(e) => updateFilter('year_of_manufacture', e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Years</option>
                {(filterOptions?.year_of_manufacture || []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={query.condition_status || ''}
                onChange={(e) => updateFilter('condition_status', e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Conditions</option>
                {(filterOptions?.condition_status || []).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <select
                  value={query.source_sheet || ''}
                  onChange={(e) => updateFilter('source_sheet', e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">All Excel Sheets</option>
                  {(filterOptions?.source_sheet || []).map((v) => (
                    <option key={v} value={v}>
                      Sheet: {v}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset all filters"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {extraActiveFilters.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500">Active Excel Filters:</span>
                {extraActiveFilters.map(([key, val]) => {
                  const colLabel =
                    key === 'in_use_only'
                      ? 'Status: In Use / Running'
                      : key === 'has_reg'
                      ? 'Has Registration No.'
                      : `${columns.find((c) => c.key === key)?.excelHeader || key}: ${val}`;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateFilter(key, '')}
                      className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100"
                    >
                      <span>{colLabel}</span>
                      <span className="font-bold">×</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-50">
              <tr>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => {
                      const nextDir =
                        query.sortBy === col.key && query.sortDir === 'asc' ? 'desc' : 'asc';
                      setQuery((p) => ({ ...p, sortBy: col.key, sortDir: nextDir }));
                    }}
                    className="cursor-pointer px-3.5 py-3 text-[11px] font-semibold whitespace-nowrap uppercase tracking-wider text-slate-600 select-none hover:bg-slate-100"
                  >
                    {col.label}
                    {query.sortBy === col.key && (
                      <span className="ml-1 text-slate-900">
                        {query.sortDir === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </th>
                ))}
                <th className="px-3.5 py-3 text-[11px] font-semibold whitespace-nowrap uppercase tracking-wider text-slate-600">
                  History
                </th>
                <th className="sticky right-0 bg-slate-50 px-3.5 py-3 text-right text-[11px] font-semibold whitespace-nowrap uppercase tracking-wider text-slate-600 shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.08)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + 2} className="px-6 py-12 text-center text-sm text-slate-400">
                    Loading vehicles...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + 2} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">No vehicles match your search/filters.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing filters, adding a vehicle, or importing your Excel sheet.
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => onSelectVehicle(v.id)}
                    className="cursor-pointer transition hover:bg-slate-50/90"
                  >
                    {visibleColumns.map((col) => (
                      <td key={col.key} className="px-3.5 py-3 whitespace-nowrap">
                        {renderCell(v, col)}
                      </td>
                    ))}
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700">
                        <History className="h-3 w-3 text-slate-500" />
                        {v.history_count || 0}
                      </span>
                    </td>
                    <td
                      onClick={(e) => e.stopPropagation()}
                      className="sticky right-0 bg-white px-3.5 py-3 text-right whitespace-nowrap shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.08)]"
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectVehicle(v.id)}
                          title="View Profile & History Timeline"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditVehicle(v)}
                          title="Edit Vehicle Details"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVehicle(v)}
                          title="Delete Vehicle"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row">
          <p className="text-xs text-slate-600">
            Showing <span className="font-semibold text-slate-900">{items.length}</span> of{' '}
            <span className="font-semibold text-slate-900">{total}</span> vehicles
          </p>
          <div className="flex items-center gap-2">
            <select
              value={query.limit || 25}
              onChange={(e) => setQuery((p) => ({ ...p, limit: Number(e.target.value), page: 1 }))}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>

            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setQuery((p) => ({ ...p, page: page - 1 }))}
              className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs text-slate-700">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setQuery((p) => ({ ...p, page: page + 1 }))}
              className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
