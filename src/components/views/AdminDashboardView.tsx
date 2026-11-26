import { AlertTriangle, CheckCircle2, Clock, Lightbulb, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AdminDashboardData } from '../../types';
import { apiRequest, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ReportStatusBadge } from '../StatusBadge';

export function AdminDashboardView({ onNavigateReports }: { onNavigateReports: () => void }) {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ success: boolean; data: AdminDashboardData }>('/api/dashboard/admin')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat dasbor.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-5 text-sm">
        {error || 'Data dasbor tidak tersedia.'}
      </div>
    );
  }

  const m = data.metrics;
  const kpiCards = [
    { label: 'Total PJU Terdaftar', value: m.total_pju, sub: 'Titik lampu di Sungailiat', icon: Lightbulb, tone: 'text-[#134E4A]' },
    { label: 'PJU Kondisi Baik', value: m.pju_baik, sub: 'Berfungsi normal', icon: CheckCircle2, tone: 'text-emerald-700' },
    { label: 'PJU Rusak', value: m.pju_rusak, sub: `${m.pju_dalam_perbaikan} sedang dalam perbaikan`, icon: AlertTriangle, tone: 'text-rose-700' },
    { label: 'Laporan Menunggu', value: m.laporan_menunggu, sub: 'Menunggu penugasan petugas', icon: Clock, tone: 'text-amber-700' },
    { label: 'Laporan Diproses', value: m.laporan_diproses, sub: 'Sedang ditangani di lapangan', icon: Wrench, tone: 'text-[#0D9488]' },
    { label: 'Laporan Selesai', value: m.laporan_selesai, sub: 'Tercatat pada riwayat perbaikan', icon: CheckCircle2, tone: 'text-emerald-700' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Dashboard Administrator</h1>
        <p className="text-sm text-slate-600 mt-1">
          Ringkasan kondisi penerangan jalan umum dan progres penanganan laporan di Kecamatan Sungailiat.
        </p>
      </div>

      {/* 6 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500">{card.label}</div>
                <div className={`text-3xl font-bold font-mono-tabular mt-1.5 ${card.tone}`}>{card.value}</div>
                <div className="text-xs text-slate-500 mt-1">{card.sub}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 shrink-0">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Geospatial Map */}
      <div>
        <div className="mb-3">
          <h2 className="font-display text-lg font-bold text-[#134E4A]">Peta Persebaran PJU Terkini</h2>
          <p className="text-xs text-slate-500">Visualisasi kondisi seluruh titik tiang PJU secara langsung dari basis data.</p>
        </div>
        <PjuMap heightClass="h-[420px]" showControls />
      </div>

      {/* Latest Damage Reports Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#134E4A]">Laporan Kerusakan Terbaru</h2>
            <p className="text-xs text-slate-500">6 laporan terakhir yang masuk dari masyarakat</p>
          </div>
          <button
            type="button"
            onClick={onNavigateReports}
            className="px-3.5 py-2 text-xs font-semibold text-[#134E4A] bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kelola Semua Laporan
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Pelapor</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.latest_reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    Belum ada laporan kerusakan tercatat.
                  </td>
                </tr>
              ) : (
                data.latest_reports.map((rep) => (
                  <tr key={rep.report_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                      {rep.pju_code}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{rep.road_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.reporter_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.damage_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {formatDateId(rep.report_date)}
                    </td>
                    <td className="px-4 py-3">
                      <ReportStatusBadge status={rep.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
