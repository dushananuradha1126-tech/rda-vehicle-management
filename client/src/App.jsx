import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Truck,
  FileSpreadsheet,
  Wrench,
  History,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import { api } from './api';
import DashboardView from './components/DashboardView';
import FleetRegistryView from './components/FleetRegistryView';
import VehicleDetailDrawer from './components/VehicleDetailDrawer';
import VehicleFormModal from './components/VehicleFormModal';
import ExcelImportExportView from './components/ExcelImportExportView';

const DEFAULT_QUERY = {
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
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [columns, setColumns] = useState([]);
  const [filterOptions, setFilterOptions] = useState({});
  const [stats, setStats] = useState(null);
  const [vehiclesData, setVehiclesData] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [query, setQuery] = useState(DEFAULT_QUERY);

  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);

  const refreshMetadata = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [colsRes, filtersRes, statsRes] = await Promise.all([
        api.getColumns(),
        api.getFilters(),
        api.getStats(),
      ]);
      setColumns(colsRes.columns || []);
      setFilterOptions(filtersRes || {});
      setStats(statsRes);
    } catch (err) {
      console.error('Failed to load metadata:', err);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const refreshVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    try {
      const res = await api.getVehicles(query);
      setVehiclesData(res);
    } catch (err) {
      console.error('Failed to load vehicles:', err);
    } finally {
      setLoadingVehicles(false);
    }
  }, [query]);

  useEffect(() => {
    refreshMetadata();
  }, [refreshMetadata]);

  useEffect(() => {
    refreshVehicles();
  }, [refreshVehicles]);

  const handleSaveVehicle = async (formData, vehicleId) => {
    if (vehicleId) {
      await api.updateVehicle(vehicleId, formData);
    } else {
      await api.createVehicle(formData);
    }
    await Promise.all([refreshVehicles(), refreshMetadata()]);
  };

  const handleDeleteVehicle = async (vehicle) => {
    const label = vehicle.registration_number || vehicle.assets_code || `#${vehicle.id}`;
    if (!window.confirm(`Delete vehicle ${label} and all of its history events?`)) return;
    try {
      await api.deleteVehicle(vehicle.id);
      if (selectedVehicleId === vehicle.id) setSelectedVehicleId(null);
      await Promise.all([refreshVehicles(), refreshMetadata()]);
    } catch (err) {
      alert(err.message);
    }
  };

  const navigateFleetWithFilter = (partialFilter) => {
    setQuery({ ...DEFAULT_QUERY, ...partialFilter });
    setActiveTab('fleet');
    setMobileMenuOpen(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'fleet', label: 'Fleet Registry', icon: Truck },
    { id: 'repairs', label: 'Under Repair & EMU', icon: Wrench },
    { id: 'import', label: 'Excel Import / Export', icon: FileSpreadsheet },
  ];

  const handleNavClick = (id) => {
    if (id === 'repairs') {
      navigateFleetWithFilter({ repair_any: 'true' });
      return;
    }
    if (id === 'fleet') {
      setQuery(DEFAULT_QUERY);
    }
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const pageTitles = {
    dashboard: 'Fleet Overview & Lifecycle Feed',
    fleet: 'RDA Vehicle Registry & History',
    import: 'Excel Multi-Sheet Import & Export',
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-950 text-slate-200 lg:flex">
        <div className="border-b border-slate-800 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Sri Lanka RDA
              </p>
              <h1 className="text-sm font-bold text-white">Vehicle History &amp; Fleet</h1>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isRepairsActive = activeTab === 'fleet' && query.under_repair === 'Yes';
            const isActive =
              item.id === 'repairs'
                ? isRepairsActive
                : item.id === 'fleet'
                ? activeTab === 'fleet' && !isRepairsActive
                : activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="rounded-xl bg-slate-900 p-3.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-white">
              <History className="h-3.5 w-3.5 text-amber-400" />
              Registry Summary
            </div>
            <div className="mt-2 space-y-1 text-slate-400">
              <div className="flex justify-between">
                <span>Total Vehicles</span>
                <span className="font-mono font-semibold text-white">
                  {stats?.summary?.total ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Under Repair</span>
                <span className="font-mono font-semibold text-amber-400">
                  {stats?.summary?.under_repair_count ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>History Events</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {stats?.summary?.totalHistoryEvents ?? 0}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-950 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <span className="text-sm font-bold text-white">RDA Vehicle System</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 hover:bg-slate-900"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                {pageTitles[activeTab] || pageTitles.dashboard}
              </h2>
              <p className="hidden text-xs text-slate-500 sm:block">
                Road Development Authority — Central Vehicle Registry, Transfers, Repairs &amp; Disposal History
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Import Excel
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Register Vehicle
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              stats={stats}
              api={api}
              columns={columns}
              loading={loadingStats}
              onNavigateFleet={navigateFleetWithFilter}
              onSelectVehicleId={(id) => setSelectedVehicleId(id)}
              onNavigateImport={() => setActiveTab('import')}
            />
          )}

          {activeTab === 'fleet' && (
            <FleetRegistryView
              columns={columns}
              defaultQuery={DEFAULT_QUERY}
              vehiclesData={vehiclesData}
              filterOptions={filterOptions}
              query={query}
              setQuery={setQuery}
              loading={loadingVehicles}
              onSelectVehicle={(id) => setSelectedVehicleId(id)}
              onAddVehicle={() => {
                setEditingVehicle(null);
                setFormOpen(true);
              }}
              onEditVehicle={(v) => {
                setEditingVehicle(v);
                setFormOpen(true);
              }}
              onDeleteVehicle={handleDeleteVehicle}
              exportUrl={api.getExportUrl(query)}
            />
          )}

          {activeTab === 'import' && (
            <ExcelImportExportView
              api={api}
              stats={stats}
              onImportComplete={() => Promise.all([refreshMetadata(), refreshVehicles()])}
              onGoToFleet={() => {
                setQuery(DEFAULT_QUERY);
                setActiveTab('fleet');
              }}
            />
          )}
        </main>
      </div>

      {/* Vehicle Detail & History Drawer */}
      <VehicleDetailDrawer
        vehicleId={selectedVehicleId}
        api={api}
        onClose={() => setSelectedVehicleId(null)}
        onEdit={(v) => {
          setEditingVehicle(v);
          setFormOpen(true);
        }}
        onVehicleUpdated={() => Promise.all([refreshMetadata(), refreshVehicles()])}
      />

      {/* Add / Edit Vehicle Modal */}
      <VehicleFormModal
        open={formOpen}
        vehicle={editingVehicle}
        columns={columns}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveVehicle}
      />
    </div>
  );
}
