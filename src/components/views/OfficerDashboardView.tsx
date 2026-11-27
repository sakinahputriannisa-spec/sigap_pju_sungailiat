import { CheckCircle2, ClipboardList, Clock, Eye, Wrench, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { DamageReport, OfficerDashboardData } from '../../types';
import { showError, showSuccess } from '../../utils/alerts';
import { apiRequest, appUrl, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ReportStatusBadge } from '../StatusBadge';

export function OfficerDashboardView({ mode }: { mode: 'dashboard' | 'assigned' }) {
  const [data, setData] = useState<OfficerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailReport, setDetailReport] = useState<DamageReport | null>(null);
  const [repairModalReport, setRepairModalReport] = useState<DamageReport | null>(null);
  const [repairDesc, setRepairDesc] = useState('');
  const [markPjuBaik, setMarkPjuBaik] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: OfficerDashboardData }>('/api/dashboard/officer');
      setData(res.data);
    } catch (err) {
      await showError('Gagal Memuat Tugas', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStartProcess = async (rep: DamageReport) => {
    try {
      await apiRequest(`/api/reports/${rep.report_id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'DIPROSES' }),
      });
      await showSuccess('Status Diperbarui', `Laporan #${rep.report_id} kini berstatus DIPROSES.`);
      await loadData();
    } catch (err) {
      await showError('Gagal Memperbarui', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const handleCompleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!repairModalReport) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/reports/${repairModalReport.report_id}/status`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'SELESAI',
          repair_description: repairDesc,
          mark_pju_baik: markPjuBaik,
        }),
      });
      await showSuccess(
        'Perbaikan Selesai',
        `Riwayat perbaikan untuk ${repairModalReport.pju_code} berhasil dicatat.`
      );
      setRepairModalReport(null);
      setRepairDesc('');
      await loadData();
    } catch (err) {
      await showError('Gagal Menyelesaikan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !data) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
          {mode === 'dashboard' ? 'Dashboard Petugas Lapangan' : 'Daftar Laporan Ditugaskan'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola penugasan perbaikan PJU khusus untuk akun petugas Anda dan catat penyelesaian teknis.
        </p>
      </div>

      {mode === 'dashboard' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Ditugaskan</span>
              <ClipboardList className="w-4 h-4 text-[#134E4A]" />
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-[#134E4A] mt-2">{m.total_assigned}</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Menunggu</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-amber-700 mt-2">{m.menunggu}</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Sedang Diproses</span>
              <Wrench className="w-4 h-4 text-[#0D9488]" />
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-[#0D9488] mt-2">{m.diproses}</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Perbaikan Selesai</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-bold font-mono-tabular text-emerald-700 mt-2">{m.selesai}</div>
          </div>
        </div>
      )}

      {/* Assigned Reports Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-[#134E4A]">Penugasan Laporan Kerusakan Anda</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tanggal Lapor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.assigned_reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Belum ada laporan yang ditugaskan kepada Anda saat ini.
                  </td>
                </tr>
              ) : (
                data.assigned_reports.map((rep) => (
                  <tr key={rep.report_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{rep.report_id}</td>
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                      {rep.pju_code}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{rep.road_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.damage_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {formatDateId(rep.report_date)}
                    </td>
                    <td className="px-4 py-3">
                      <ReportStatusBadge status={rep.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailReport(rep)}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                          title="Lihat Detail & Peta"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {rep.status === 'MENUNGGU' && (
                          <button
                            type="button"
                            onClick={() => handleStartProcess(rep)}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-md cursor-pointer"
                          >
                            Mulai Proses
                          </button>
                        )}
                        {(rep.status === 'MENUNGGU' || rep.status === 'DIPROSES') && (
                          <button
                            type="button"
                            onClick={() => {
                              setRepairModalReport(rep);
                              setRepairDesc('');
                              setMarkPjuBaik(true);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                          >
                            Catat Selesai
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {detailReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                Lokasi &amp; Detail {detailReport.pju_code}
              </h3>
              <button
                type="button"
                onClick={() => setDetailReport(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Alamat Titik PJU</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {detailReport.road_name} — {detailReport.pju_address}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Keluhan ({detailReport.damage_name})</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg mt-1">
                  {detailReport.description}
                </div>
              </div>
              {detailReport.evidence_photo_url && (
                <img
                  src={appUrl(detailReport.evidence_photo_url)}
                  alt="Foto bukti kerusakan"
                  className="max-h-56 rounded-lg border border-slate-200 object-cover"
                />
              )}
              {detailReport.status === 'DITARIK' && (
                <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg space-y-2">
                  <div className="text-xs font-semibold text-[#134E4A]">
                    Alasan Penarikan · {formatDateId(detailReport.withdrawn_at)}
                  </div>
                  <div className="text-slate-800">{detailReport.withdrawal_reason}</div>
                  {detailReport.withdrawn_by_name && (
                    <div className="text-xs text-slate-600">Ditarik oleh: {detailReport.withdrawn_by_name}</div>
                  )}
                </div>
              )}
              <PjuMap heightClass="h-[250px]" showControls={false} focusPjuId={detailReport.pju_id} />
            </div>
          </div>
        </div>
      )}

      {/* Repair Completion Modal */}
      {repairModalReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                Catat Penyelesaian — {repairModalReport.pju_code}
              </h3>
              <button
                type="button"
                onClick={() => setRepairModalReport(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCompleteSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Deskripsi Tindakan Perbaikan *
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={repairDesc}
                  onChange={(e) => setRepairDesc(e.target.value)}
                  placeholder="Contoh: Mengganti driver LED 90W dan menyambung ulang kabel terminal..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markPjuBaik}
                  onChange={(e) => setMarkPjuBaik(e.target.checked)}
                />
                Konfirmasi lampu menyala normal dan ubah kondisi PJU ke <strong>BAIK</strong>
              </label>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRepairModalReport(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Tandai Selesai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
