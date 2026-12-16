import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';

const GROUPS = [
  { id: 'Identity', label: '1. Identity & Number Plate' },
  { id: 'Specs', label: '2. Technical Specifications' },
  { id: 'Acquisition', label: '3. RDA Acquisition & Dates' },
  { id: 'Location', label: '4. Province, Division & Locations' },
  { id: 'Assignment', label: '5. Assignment & Driver' },
  { id: 'Status', label: '6. Condition, Repair, Insurance & Disposal' },
];

export default function VehicleFormModal({ open, vehicle, columns, onClose, onSave }) {
  const [formData, setFormData] = useState({});
  const [activeGroup, setActiveGroup] = useState('Identity');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      const initial = {};
      columns.forEach((c) => {
        initial[c.key] = vehicle?.[c.key] || '';
      });
      initial.source_sheet = vehicle?.source_sheet || 'Manual Entry';
      setFormData(initial);
      setActiveGroup('Identity');
      setError('');
    }
  }, [open, vehicle, columns]);

  if (!open) return null;

  const isEdit = Boolean(vehicle?.id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.registration_number?.trim() && !formData.assets_code?.trim()) {
      setError('Please enter at least a Vehicle Registration Number or Assets Code.');
      setActiveGroup('Identity');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(formData, vehicle?.id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const groupColumns = columns.filter((c) => c.group === activeGroup);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEdit
                ? `Edit Vehicle — ${vehicle.registration_number || vehicle.assets_code}`
                : 'Register New RDA Vehicle'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? 'Changes to location, driver, repair status, condition, or disposal will automatically be logged in the Vehicle History Timeline.'
                : 'Complete all relevant Road Development Authority registry fields.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Group Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-6 py-3">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroup(g.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeGroup === g.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Fields Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {groupColumns.map((col) => {
                const isLongText =
                  col.key === 'remarks' ||
                  col.key === 'remarks_ranga' ||
                  col.key === 'disposal_file_comment';

                const isYesNo =
                  col.key === 'under_repair' ||
                  col.key === 'assigned_status' ||
                  col.key === 'handed_over';

                return (
                  <div key={col.key} className={isLongText ? 'sm:col-span-2' : ''}>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {col.excelHeader}
                    </label>
                    {isLongText ? (
                      <textarea
                        rows={2}
                        value={formData[col.key] || ''}
                        onChange={(e) =>
                          setFormData((p) => ({ ...p, [col.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    ) : isYesNo ? (
                      <select
                        value={formData[col.key] || ''}
                        onChange={(e) =>
                          setFormData((p) => ({ ...p, [col.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                      >
                        <option value="">— Select —</option>
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={formData[col.key] || ''}
                        onChange={(e) =>
                          setFormData((p) => ({ ...p, [col.key]: e.target.value }))
                        }
                        placeholder={col.label}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}

              {activeGroup === 'Identity' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Worksheet / Table Name
                  </label>
                  <input
                    type="text"
                    value={formData.source_sheet || ''}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, source_sheet: e.target.value }))
                    }
                    placeholder="e.g. Western_Province"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : isEdit ? 'Save & Log Changes' : 'Create Vehicle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
