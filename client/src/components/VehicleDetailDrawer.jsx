import React, { useState, useEffect } from 'react';
import {
  X,
  Pencil,
  Plus,
  MapPin,
  Wrench,
  User,
  Calendar,
  Trash2,
  ArrowRight,
  Building2,
  Banknote,
  FileText,
} from 'lucide-react';
import {
  PlateBadge,
  ConditionBadge,
  RepairBadge,
  AssignedBadge,
  getEventMeta,
  EVENT_META,
} from './StatusBadges';

function InfoRow({ label, value, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-b-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span
        className={`text-right text-xs font-medium text-slate-900 ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value || <span className="text-slate-300">—</span>}
      </span>
    </div>
  );
}

export default function VehicleDetailDrawer({
  vehicleId,
  api,
  onClose,
  onEdit,
  onVehicleUpdated,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [eventForm, setEventForm] = useState({
    event_type: 'LOCATION_TRANSFER',
    event_date: new Date().toISOString().slice(0, 10),
    title: '',
    description: '',
    from_location: '',
    to_location: '',
    officer_or_driver: '',
    workshop_or_entity: '',
    cost_rs: '',
    recorded_by: 'Fleet Officer',
    sync_vehicle: true,
    new_condition: 'Running',
  });

  const loadVehicle = async () => {
    if (!vehicleId) return;
    setLoading(true);
    try {
      const res = await api.getVehicleById(vehicleId);
      setData(res);
      setEventForm((prev) => ({
        ...prev,
        from_location: res.vehicle.current_location || '',
        officer_or_driver: res.vehicle.driver || '',
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicle();
  }, [vehicleId]);

  if (!vehicleId) return null;

  const v = data?.vehicle;
  const history = data?.history || [];

  const handleAddEvent = async (e) => {
    e.preventDefault();
    if (!eventForm.title.trim()) return;
    setSubmitting(true);
    try {
      await api.addHistoryEvent(vehicleId, eventForm);
      setShowAddEvent(false);
      setEventForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        to_location: '',
        workshop_or_entity: '',
        cost_rs: '',
      }));
      await loadVehicle();
      onVehicleUpdated && onVehicleUpdated();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (historyId) => {
    if (!window.confirm('Delete this history timeline entry?')) return;
    try {
      await api.deleteHistoryEvent(vehicleId, historyId);
      await loadVehicle();
      onVehicleUpdated && onVehicleUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-6xl flex-col bg-slate-50 shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          {v ? (
            <div className="flex flex-wrap items-center gap-3">
              <PlateBadge regNo={v.registration_number} />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {v.make_model || 'RDA Vehicle'}{' '}
                  {v.year_of_manufacture ? `(${v.year_of_manufacture})` : ''}
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  Assets Code: {v.assets_code || 'N/A'} • Serial No: {v.serial_no || 'N/A'}
                  {v.source_sheet ? ` • Sheet: ${v.source_sheet}` : ''}
                </p>
              </div>
              <ConditionBadge condition={v.condition_status} />
              <RepairBadge underRepair={v.under_repair} />
            </div>
          ) : (
            <div className="text-sm text-slate-500">Loading vehicle profile...</div>
          )}

          <div className="flex items-center gap-2">
            {v && (
              <button
                type="button"
                onClick={() => onEdit(v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit All Fields
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        {loading && !v ? (
          <div className="flex-1 p-8 text-center text-sm text-slate-500">Loading...</div>
        ) : v ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
            {/* Left Column: Complete 38-field Profile */}
            <div className="space-y-4 lg:col-span-5">
              {/* Location Progression Banner */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                  Location Progression
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700">
                    1: {v.location_1 || '—'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700">
                    2: {v.location_2 || '—'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
                    Current: {v.current_location || v.location || '—'}
                  </span>
                </div>
              </div>

              {/* Technical Specs */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Identity & Technical Specs
                </h3>
                <InfoRow label="Serial No" value={v.serial_no} mono />
                <InfoRow label="Assets Code" value={v.assets_code} mono />
                <InfoRow label="Number Plate" value={v.registration_number} mono />
                <InfoRow label="Make & Model" value={v.make_model} />
                <InfoRow label="Type / Fuel" value={v.type} />
                <InfoRow label="Type of Vehicle" value={v.type_of_vehicle} />
                <InfoRow label="Chassis No" value={v.chassis_no} mono />
                <InfoRow label="Engine No." value={v.engine_no} mono />
                <InfoRow label="Engine Capacity" value={v.engine_capacity} />
                <InfoRow label="Year of Manufacture" value={v.year_of_manufacture} mono />
                <InfoRow label="Color of the Vehicle" value={v.color} />
              </div>

              {/* Jurisdiction & Assignment */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Jurisdiction & Assignment
                </h3>
                <InfoRow label="Province" value={v.province} />
                <InfoRow label="PD / CE / EE" value={v.pd_ce_ee} />
                <InfoRow label="Division" value={v.division} />
                <InfoRow label="HO / Project / Plant / EMU" value={v.ho_project_plant_emu} />
                <InfoRow label="Location" value={v.location} />
                <InfoRow label="Handed Over / No" value={v.handed_over} />
                <div className="flex items-center justify-between border-b border-slate-100 py-2">
                  <span className="text-xs text-slate-500">Assigned, Yes/No</span>
                  <AssignedBadge assigned={v.assigned_status} />
                </div>
                <InfoRow label="Assigned to - Designation" value={v.assigned_designation} />
                <InfoRow label="Officer Name" value={v.assigned_person_name} />
                <InfoRow label="Driver" value={v.driver} />
              </div>

              {/* RDA Acquisition & Dates */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Acquisition & Dates
                </h3>
                <InfoRow label="Ownership" value={v.ownership} />
                <InfoRow label="Purchased Price (Rs.)" value={v.purchased_price_rs} mono />
                <InfoRow label="Date of Reg. in Sri Lanka" value={v.date_reg_sri_lanka} mono />
                <InfoRow label="Reg. Date" value={v.reg_date} mono />
                <InfoRow label="Date Taken Over by RDA" value={v.date_taken_over_rda} mono />
                <InfoRow label="Received from (Project)" value={v.received_from_project} />
                <InfoRow label="Received Dated (RDA)" value={v.received_dated_rda} mono />
              </div>

              {/* Repair, Insurance & Disposal */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Repair, Insurance & Remarks
                </h3>
                <InfoRow label="Condition" value={v.condition_status} />
                <InfoRow label="Under Repair" value={v.under_repair} />
                <InfoRow label="Repaired At" value={v.repaired_at} />
                <InfoRow label="Insu2021 (Insurance)" value={v.insu_2021} />
                <InfoRow label="Disposal File Comment" value={v.disposal_file_comment} />
                <InfoRow label="Remarks Ranga" value={v.remarks_ranga} />
                <InfoRow label="Remarks" value={v.remarks} />
              </div>
            </div>

            {/* Right Column: Vehicle Lifecycle & History Timeline */}
            <div className="flex flex-col space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Vehicle History & Lifecycle Timeline ({history.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Chronological log of transfers, repairs, assignments, insurance & disposal
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddEvent((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log History Event
                </button>
              </div>

              {/* Add History Event Inline Form */}
              {showAddEvent && (
                <form
                  onSubmit={handleAddEvent}
                  className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm"
                >
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-indigo-900">
                    Add New Lifecycle Event
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Event Type
                      </label>
                      <select
                        value={eventForm.event_type}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, event_type: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        {Object.entries(EVENT_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Event Date
                      </label>
                      <input
                        type="date"
                        value={eventForm.event_date}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, event_date: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Event Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Transferred to Galle EE Division / Engine Overhaul at EMU"
                        value={eventForm.title}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, title: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        From Location
                      </label>
                      <input
                        type="text"
                        value={eventForm.from_location}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, from_location: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        To Location / Destination
                      </label>
                      <input
                        type="text"
                        value={eventForm.to_location}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, to_location: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Officer / Driver
                      </label>
                      <input
                        type="text"
                        value={eventForm.officer_or_driver}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, officer_or_driver: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Workshop / Division / Entity
                      </label>
                      <input
                        type="text"
                        value={eventForm.workshop_or_entity}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, workshop_or_entity: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Cost (Rs.) (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 125,000"
                        value={eventForm.cost_rs}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, cost_rs: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Recorded By
                      </label>
                      <input
                        type="text"
                        value={eventForm.recorded_by}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, recorded_by: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Details / Remarks
                      </label>
                      <textarea
                        rows={2}
                        value={eventForm.description}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, description: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>

                    <div className="flex items-center gap-2 sm:col-span-2">
                      <input
                        id="sync_vehicle"
                        type="checkbox"
                        checked={eventForm.sync_vehicle}
                        onChange={(e) =>
                          setEventForm((p) => ({ ...p, sync_vehicle: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-slate-900"
                      />
                      <label htmlFor="sync_vehicle" className="text-xs text-slate-700">
                        Automatically update vehicle&apos;s current location / repair / driver status from this event
                      </label>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddEvent(false)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {submitting ? 'Saving...' : 'Save Event'}
                    </button>
                  </div>
                </form>
              )}

              {/* Timeline List */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                {history.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No lifecycle events recorded for this vehicle yet.
                  </p>
                ) : (
                  <div className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-0.5 before:bg-slate-200">
                    {history.map((ev) => {
                      const meta = getEventMeta(ev.event_type);
                      const Icon = meta.icon;
                      return (
                        <div key={ev.id} className="relative flex gap-4 pl-1">
                          <div
                            className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.dotCls}`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>

                          <div className="min-w-0 flex-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeCls}`}
                                >
                                  {meta.label}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                                  <Calendar className="h-3 w-3" />
                                  {ev.event_date || ev.created_at?.slice(0, 10)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteEvent(ev.id)}
                                title="Delete entry"
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <h4 className="mt-1.5 text-sm font-semibold text-slate-900">
                              {ev.title}
                            </h4>
                            {ev.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {ev.description}
                              </p>
                            )}

                            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
                              {(ev.from_location || ev.to_location) && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3 text-indigo-600" />
                                  {ev.from_location || '—'} → {ev.to_location || '—'}
                                </span>
                              )}
                              {ev.officer_or_driver && (
                                <span className="inline-flex items-center gap-1">
                                  <User className="h-3 w-3 text-violet-600" />
                                  {ev.officer_or_driver}
                                </span>
                              )}
                              {ev.workshop_or_entity && (
                                <span className="inline-flex items-center gap-1">
                                  <Building2 className="h-3 w-3 text-amber-600" />
                                  {ev.workshop_or_entity}
                                </span>
                              )}
                              {ev.cost_rs && (
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                                  <Banknote className="h-3 w-3" />
                                  Rs. {ev.cost_rs}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <FileText className="h-3 w-3" />
                                By: {ev.recorded_by || 'System'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
