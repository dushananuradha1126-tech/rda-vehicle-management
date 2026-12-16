import React from 'react';
import {
  Truck,
  ArrowRightLeft,
  Wrench,
  CheckCircle2,
  UserCheck,
  ShieldCheck,
  FileWarning,
  ClipboardCheck,
  FileSpreadsheet,
  Flag,
  Activity,
} from 'lucide-react';

export function PlateBadge({ regNo }) {
  if (!regNo) {
    return <span className="text-xs italic text-slate-400">No Plate</span>;
  }
  return (
    <span className="inline-flex items-center rounded border border-amber-400/80 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-slate-900 shadow-2xs">
      {regNo}
    </span>
  );
}

export function ConditionBadge({ condition }) {
  const val = (condition || '').trim();
  const lower = val.toLowerCase();

  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (lower.includes('running') || lower.includes('good') || lower.includes('excellent')) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (lower.includes('repair') || lower.includes('garage')) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (lower.includes('fair') || lower.includes('average')) {
    cls = 'bg-sky-50 text-sky-700 border-sky-200';
  } else if (
    lower.includes('disposal') ||
    lower.includes('unserviceable') ||
    lower.includes('condemned') ||
    lower.includes('bad')
  ) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {val || 'Unspecified'}
    </span>
  );
}

export function RepairBadge({ underRepair }) {
  const isYes = String(underRepair || '').trim().toLowerCase() === 'yes';
  return isYes ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
      <Wrench className="h-3 w-3" />
      Under Repair
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
      No
    </span>
  );
}

export function AssignedBadge({ assigned }) {
  const isYes = String(assigned || '').trim().toLowerCase() === 'yes';
  return isYes ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
      Yes
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-500">
      No
    </span>
  );
}

export const EVENT_META = {
  TAKEN_OVER: {
    label: 'Taken Over by RDA',
    icon: Flag,
    dotCls: 'bg-blue-600 text-white',
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  REGISTRATION: {
    label: 'SL Registration',
    icon: ClipboardCheck,
    dotCls: 'bg-slate-700 text-white',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  HANDOVER: {
    label: 'Project Handover',
    icon: Truck,
    dotCls: 'bg-cyan-600 text-white',
    badgeCls: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  LOCATION_TRANSFER: {
    label: 'Location Transfer',
    icon: ArrowRightLeft,
    dotCls: 'bg-indigo-600 text-white',
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  ASSIGNMENT: {
    label: 'Driver / Officer Assignment',
    icon: UserCheck,
    dotCls: 'bg-violet-600 text-white',
    badgeCls: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  REPAIR_START: {
    label: 'Sent for Repair',
    icon: Wrench,
    dotCls: 'bg-amber-600 text-white',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  REPAIR_COMPLETE: {
    label: 'Repair Completed',
    icon: CheckCircle2,
    dotCls: 'bg-emerald-600 text-white',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  INSURANCE_UPDATE: {
    label: 'Insurance Update',
    icon: ShieldCheck,
    dotCls: 'bg-teal-600 text-white',
    badgeCls: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  CONDITION_CHANGE: {
    label: 'Condition Inspection',
    icon: Activity,
    dotCls: 'bg-sky-600 text-white',
    badgeCls: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  DISPOSAL: {
    label: 'Disposal / Board of Survey',
    icon: FileWarning,
    dotCls: 'bg-rose-600 text-white',
    badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  EXCEL_IMPORT: {
    label: 'Excel Sync',
    icon: FileSpreadsheet,
    dotCls: 'bg-emerald-700 text-white',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  GENERAL_UPDATE: {
    label: 'General Note',
    icon: ClipboardCheck,
    dotCls: 'bg-slate-600 text-white',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function getEventMeta(eventType) {
  return EVENT_META[eventType] || EVENT_META.GENERAL_UPDATE;
}
