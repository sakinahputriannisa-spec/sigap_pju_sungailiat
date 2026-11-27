import type { PjuCondition, ReportStatus, UserRole } from '../types';

export function ConditionBadge({ condition }: { condition: PjuCondition }) {
  const map: Record<PjuCondition, { label: string; cls: string }> = {
    BAIK: {
      label: 'Baik',
      cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    },
    RUSAK: {
      label: 'Rusak',
      cls: 'bg-rose-50 text-rose-800 border border-rose-200',
    },
    DALAM_PERBAIKAN: {
      label: 'Dalam Perbaikan',
      cls: 'bg-amber-50 text-amber-800 border border-amber-200',
    },
  };

  const item = map[condition] ?? map.BAIK;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${item.cls}`}>
      {item.label}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const map: Record<ReportStatus, { label: string; cls: string }> = {
    MENUNGGU: {
      label: 'Menunggu',
      cls: 'bg-yellow-50 text-yellow-800 border border-yellow-200',
    },
    DIPROSES: {
      label: 'Diproses',
      cls: 'bg-teal-50 text-teal-800 border border-teal-200',
    },
    SELESAI: {
      label: 'Selesai',
      cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    },
    DITOLAK: {
      label: 'Ditolak',
      cls: 'bg-rose-50 text-rose-800 border border-rose-200',
    },
    DITARIK: {
      label: 'Ditarik',
      cls: 'bg-slate-100 text-slate-700 border border-slate-300',
    },
  };

  const item = map[status] ?? map.MENUNGGU;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${item.cls}`}>
      {item.label}
    </span>
  );
}

export function roleLabel(role: UserRole): string {
  if (role === 'ADMIN') return 'Administrator';
  if (role === 'PETUGAS') return 'Petugas Lapangan';
  return 'Masyarakat / Pelapor';
}
