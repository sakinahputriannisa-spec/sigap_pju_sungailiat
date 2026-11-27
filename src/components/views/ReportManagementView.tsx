import { Eye, Search, UserCheck, Wrench, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { DamageReport, DamageType, ReportStatus, User } from '../../types';
import { showError, showSuccess } from '../../utils/alerts';
import { apiRequest, appUrl, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ReportStatusBadge } from '../StatusBadge';

export function ReportManagementView() {
  const [reports, setReports] = useState<DamageReport[]>([]);
  const [damageTypes, setDamageTypes] = useState<DamageType[]>([]);
  const [officers, setOfficers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [damageTypeId, setDamageTypeId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Modals
  const [detailReport, setDetailReport] = useState<DamageReport | null>(null);
  const [actionReport, setActionReport] = useState<DamageReport | null>(null);
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [nextStatus, setNextStatus] = useState<ReportStatus>('DIPROSES');
  const [repairDescription, setRepairDescription] = useState('');
  const [markPjuBaik, setMarkPjuBaik] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [dtRes, offRes] = await Promise.all([
        apiRequest<{ success: boolean; data: DamageType[] }>('/api/damage-types'),
        apiRequest<{ success: boolean; data: User[] }>('/api/users?role=PETUGAS'),
      ]);
      setDamageTypes(dtRes.data);
      setOfficers(offRes.data);
    } catch {
      // ignore meta error
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (damageTypeId) qs.set('damage_type_id', damageTypeId);
      if (statusFilter) qs.set('status', statusFilter);
      if (dateFilter) qs.set('date', dateFilter);

      const res = await apiRequest<{ success: boolean; data: DamageReport[] }>(
        `/api/reports?${qs.toString()}`
      );
      setReports(res.data);
    } catch (err) {
      await showError('Gagal Memuat Laporan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, [search, damageTypeId, statusFilter, dateFilter]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openActionModal = (rep: DamageReport) => {
    setActionReport(rep);
    setSelectedOfficerId(rep.assigned_officer_id ? String(rep.assigned_officer_id) : officers[0]?.user_id ? String(officers[0].user_id) : '');
    setNextStatus(rep.status === 'MENUNGGU' ? 'DIPROSES' : 'SELESAI');
    setRepairDescription('');
    setMarkPjuBaik(true);
  };

  const handleUpdateReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!actionReport) return;

    setSubmitting(true);
    try {
      if (nextStatus === 'DIPROSES' && !actionReport.assigned_officer_id) {
        if (!selectedOfficerId) {
          await showError('Pilih Petugas', 'Silakan pilih petugas lapangan terlebih dahulu.');
          setSubmitting(false);
          return;
        }
        await apiRequest(`/api/reports/${actionReport.report_id}/assign`, {
          method: 'PUT',
          body: JSON.stringify({ officer_id: Number(selectedOfficerId) }),
        });
      } else {
        await apiRequest(`/api/reports/${actionReport.report_id}/status`, {
          method: 'PUT',
          body: JSON.stringify({
            status: nextStatus,
            officer_id: selectedOfficerId ? Number(selectedOfficerId) : undefined,
            repair_description: repairDescription,
            mark_pju_baik: markPjuBaik,
          }),
        });
      }

      await showSuccess('Laporan Diperbarui', `Status laporan #${actionReport.report_id} berhasil diperbarui.`);
      setActionReport(null);
      await loadReports();
    } catch (err) {
      await showError('Gagal Memperbarui Laporan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
          Manajemen Laporan Kerusakan
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Tinjau pengaduan masyarakat, tugaskan petugas lapangan, dan pantau alur status Menunggu → Diproses → Selesai.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode PJU atau nama pelapor..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={damageTypeId}
            onChange={(e) => setDamageTypeId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Kategori Kerusakan</option>
            {damageTypes.map((dt) => (
              <option key={dt.damage_type_id} value={dt.damage_type_id}>
                {dt.damage_name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Status</option>
            <option value="MENUNGGU">Menunggu</option>
            <option value="DIPROSES">Diproses</option>
            <option value="SELESAI">Selesai</option>
            <option value="DITOLAK">Ditolak</option>
            <option value="DITARIK">Ditarik</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Pelapor</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Memuat daftar laporan...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada laporan yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => (
                  <tr key={rep.report_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{rep.report_id}</td>
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A] whitespace-nowrap">
                      {rep.pju_code}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{rep.road_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.reporter_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.damage_name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {rep.officer_name || <span className="text-slate-400">Belum ditugaskan</span>}
                    </td>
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
                          title="Lihat Detail"
                          className="p-1.5 text-slate-600 hover:text-[#134E4A] hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {(rep.status === 'MENUNGGU' || rep.status === 'DIPROSES') && (
                          <button
                            type="button"
                            onClick={() => openActionModal(rep)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-md cursor-pointer"
                          >
                            {rep.status === 'MENUNGGU' ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" /> Tugaskan
                              </>
                            ) : (
                              <>
                                <Wrench className="w-3.5 h-3.5" /> Perbarui
                              </>
                            )}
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

      {/* Report Detail Modal */}
      {detailReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold text-[#134E4A]">
                  Detail Laporan #{detailReport.report_id}
                </h3>
                <ReportStatusBadge status={detailReport.status} />
              </div>
              <button
                type="button"
                onClick={() => setDetailReport(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Kode &amp; Jalan PJU</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    <span className="font-mono-tabular text-[#134E4A]">{detailReport.pju_code}</span> · {detailReport.road_name}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Kategori Kerusakan</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{detailReport.damage_name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Pelapor</div>
                  <div className="text-slate-800 mt-0.5">
                    {detailReport.reporter_name} ({detailReport.reporter_phone})
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Petugas Ditugaskan</div>
                  <div className="text-slate-800 mt-0.5">{detailReport.officer_name || 'Belum ditugaskan'}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 mb-1">Deskripsi Kerusakan</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {detailReport.description}
                </div>
              </div>

              {detailReport.evidence_photo_url && (
                <div>
                  <div className="text-xs text-slate-500 mb-1">Foto Bukti Lapangan</div>
                  <img
                    src={appUrl(detailReport.evidence_photo_url)}
                    alt="Foto bukti kerusakan PJU"
                    className="max-h-60 rounded-lg border border-slate-200 object-cover"
                  />
                </div>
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

              {detailReport.repair_description && (
                <div>
                  <div className="text-xs text-emerald-700 font-semibold mb-1">
                    Catatan Penyelesaian Perbaikan ({formatDateId(detailReport.repair_date)})
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                    {detailReport.repair_description}
                  </div>
                </div>
              )}

              <PjuMap heightClass="h-[240px]" showControls={false} focusPjuId={detailReport.pju_id} />
            </div>
          </div>
        </div>
      )}

      {/* Assign Officer / Update Status Modal */}
      {actionReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">
                Proses Laporan #{actionReport.report_id} ({actionReport.pju_code})
              </h3>
              <button
                type="button"
                onClick={() => setActionReport(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateReport} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Status Penanganan</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="DIPROSES">Diproses (Tugaskan Petugas)</option>
                  <option value="SELESAI">Selesai (Catat Riwayat Perbaikan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Petugas Lapangan</label>
                <select
                  required
                  value={selectedOfficerId}
                  onChange={(e) => setSelectedOfficerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Petugas --</option>
                  {officers.map((off) => (
                    <option key={off.user_id} value={off.user_id}>
                      {off.full_name} ({off.phone_number})
                    </option>
                  ))}
                </select>
              </div>

              {nextStatus === 'SELESAI' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Deskripsi Tindakan Perbaikan *
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={10}
                      value={repairDescription}
                      onChange={(e) => setRepairDescription(e.target.value)}
                      placeholder="Jelaskan komponen yang diganti atau tindakan teknis yang dilakukan..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markPjuBaik}
                      onChange={(e) => setMarkPjuBaik(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Perbarui kondisi titik PJU menjadi <strong>BAIK</strong>
                  </label>
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActionReport(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
