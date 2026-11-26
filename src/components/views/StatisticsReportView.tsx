import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AdminDashboardData, StatisticsReportData } from '../../types';
import { showError } from '../../utils/alerts';
import { apiRequest } from '../../utils/api';
import { ChartsPanel } from '../ChartsPanel';

export function StatisticsReportView() {
  const [stats, setStats] = useState<StatisticsReportData | null>(null);
  const [dashCharts, setDashCharts] = useState<AdminDashboardData['charts'] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ success: boolean; data: StatisticsReportData }>('/api/dashboard/statistics'),
      apiRequest<{ success: boolean; data: AdminDashboardData }>('/api/dashboard/admin'),
    ])
      .then(([sRes, dRes]) => {
        if (!active) return;
        setStats(sRes.data);
        setDashCharts(dRes.data.charts);
      })
      .catch((err) => {
        if (active) showError('Gagal Memuat Statistik', err instanceof Error ? err.message : 'Terjadi kesalahan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleExportCsv = () => {
    if (!stats) return;
    const header = ['Nama Jalan', 'Total PJU', 'Kondisi Baik', 'Kondisi Rusak', 'Dalam Perbaikan', 'Total Laporan'];
    const rows = stats.by_road.map((r) => [
      `"${r.road_name.replace(/"/g, '""')}"`,
      r.total_pju,
      r.pju_baik,
      r.pju_rusak,
      r.pju_perbaikan,
      r.total_reports,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'statistik-pju-sungailiat.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Laporan Statistik PJU</h1>
          <p className="text-sm text-slate-600 mt-1">
            Rekapitulasi kondisi penerangan per ruas jalan dan kinerja penyelesaian perbaikan petugas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D9488] rounded-lg hover:bg-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Unduh CSV Ruas Jalan
        </button>
      </div>

      {dashCharts && <ChartsPanel charts={dashCharts} />}

      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Road Breakdown */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-[#134E4A]">Rekapitulasi Per Ruas Jalan</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Ruas Jalan</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Baik</th>
                    <th className="px-4 py-3 text-right">Rusak</th>
                    <th className="px-4 py-3 text-right">Perbaikan</th>
                    <th className="px-4 py-3 text-right">Laporan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stats.by_road.map((r) => (
                    <tr key={r.road_name} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{r.road_name}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">{r.total_pju}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-emerald-700">{r.pju_baik}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-rose-700">{r.pju_rusak}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-amber-700">{r.pju_perbaikan}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-[#134E4A]">
                        {r.total_reports}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Officer Performance */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-[#134E4A]">Kinerja Petugas Lapangan</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nama Petugas</th>
                    <th className="px-4 py-3 text-right">Ditugaskan</th>
                    <th className="px-4 py-3 text-right">Tuntas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stats.by_officer.map((o) => (
                    <tr key={o.user_id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{o.full_name}</div>
                        <div className="text-xs font-mono-tabular text-slate-500">{o.phone_number}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular">{o.assigned_count}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-emerald-700">
                        {o.completed_repairs}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
