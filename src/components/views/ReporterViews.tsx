import { CheckCircle2, ClipboardList, Clock, Eye, FilePlus2, ImagePlus, Undo2, Wrench, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { DamageReport, DamageType, PjuGeoFeature, PjuItem, ReporterDashboardData, User } from '../../types';
import { showError, showSuccess } from '../../utils/alerts';
import { apiRequest, appUrl, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ConditionBadge, ReportStatusBadge, roleLabel } from '../StatusBadge';

export function ReporterDashboardView({
  onCreateReport,
  onViewAllReports,
}: {
  onCreateReport: () => void;
  onViewAllReports: () => void;
}) {
  const [data, setData] = useState<ReporterDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<{ success: boolean; data: ReporterDashboardData }>('/api/dashboard/reporter')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !data) {
    return <div className="h-60 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Dashboard Pelapor</h1>
          <p className="text-sm text-slate-600 mt-1">
            Ajukan laporan kerusakan lampu jalan dan pantau status penanganannya di Kecamatan Sungailiat.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateReport}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          Buat Laporan Baru
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Laporan Saya</span>
            <ClipboardList className="w-4 h-4 text-[#134E4A]" />
          </div>
          <div className="text-3xl font-bold font-mono-tabular text-[#134E4A] mt-2">{m.total}</div>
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
            <span>Diproses</span>
            <Wrench className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="text-3xl font-bold font-mono-tabular text-[#0D9488] mt-2">{m.diproses}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Selesai</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold font-mono-tabular text-emerald-700 mt-2">{m.selesai}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#134E4A]">Laporan Terakhir Anda</h2>
          <button
            type="button"
            onClick={onViewAllReports}
            className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
          >
            Lihat Semua Riwayat
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.recent_reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Anda belum pernah mengirimkan laporan kerusakan PJU.
                  </td>
                </tr>
              ) : (
                data.recent_reports.map((rep) => (
                  <tr key={rep.report_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A]">{rep.pju_code}</td>
                    <td className="px-4 py-3 text-slate-800">{rep.road_name}</td>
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

export function CreateReportView({
  preselectedPjuId,
  onSubmitted,
}: {
  preselectedPjuId?: number | null;
  onSubmitted: () => void;
}) {
  const [pjus, setPjus] = useState<PjuItem[]>([]);
  const [damageTypes, setDamageTypes] = useState<DamageType[]>([]);
  const [selectedPjuId, setSelectedPjuId] = useState<string>(preselectedPjuId ? String(preselectedPjuId) : '');
  const [damageTypeId, setDamageTypeId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<{ success: boolean; data: PjuItem[] }>('/api/pju'),
      apiRequest<{ success: boolean; data: DamageType[] }>('/api/damage-types'),
    ])
      .then(([pjuRes, dtRes]) => {
        setPjus(pjuRes.data);
        setDamageTypes(dtRes.data);
        if (preselectedPjuId) {
          setSelectedPjuId(String(preselectedPjuId));
        } else if (pjuRes.data.length > 0 && !selectedPjuId) {
          setSelectedPjuId(String(pjuRes.data[0].pju_id));
        }
        if (dtRes.data.length > 0) {
          setDamageTypeId(String(dtRes.data[0].damage_type_id));
        }
      })
      .catch((err) => {
        showError('Gagal Memuat Formulir', err instanceof Error ? err.message : 'Terjadi kesalahan.');
      });
  }, [preselectedPjuId]);

  const selectedPju = useMemo(
    () => pjus.find((p) => String(p.pju_id) === selectedPjuId) || null,
    [pjus, selectedPjuId]
  );

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showError('Ukuran Foto Terlalu Besar', 'Maksimal ukuran file gambar adalah 3 MB.');
      return;
    }
    setPhotoFile(file);
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPjuId || !damageTypeId || description.trim().length < 10) {
      await showError('Data Belum Lengkap', 'Pilih titik PJU, kategori kerusakan, dan isi deskripsi minimal 10 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('pju_id', selectedPjuId);
      formData.append('damage_type_id', damageTypeId);
      formData.append('description', description.trim());
      if (photoFile) {
        formData.append('evidence_photo', photoFile);
      }

      await apiRequest('/api/reports', {
        method: 'POST',
        body: formData,
      });

      await showSuccess('Laporan Terkirim', 'Laporan Anda tersimpan dengan status MENUNGGU.');
      onSubmitted();
    } catch (err) {
      await showError('Gagal Mengirim Laporan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Laporkan Kerusakan PJU</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pilih kode tiang PJU atau klik langsung titik pada peta untuk memastikan lokasi kerusakan tepat.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Pilih Kode PJU *</label>
            <select
              required
              value={selectedPjuId}
              onChange={(e) => setSelectedPjuId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Pilih Titik PJU --</option>
              {pjus.map((p) => (
                <option key={p.pju_id} value={p.pju_id}>
                  {p.pju_code} — {p.road_name}
                </option>
              ))}
            </select>
          </div>

          {selectedPju && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular font-bold text-[#134E4A]">{selectedPju.pju_code}</span>
                <ConditionBadge condition={selectedPju.condition_status} />
              </div>
              <div className="font-semibold text-slate-800">{selectedPju.road_name}</div>
              <div className="text-slate-600">{selectedPju.address}</div>
              <div className="font-mono-tabular text-slate-500">
                Koordinat: {selectedPju.latitude}, {selectedPju.longitude}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kategori Kerusakan *</label>
            <select
              required
              value={damageTypeId}
              onChange={(e) => setDamageTypeId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {damageTypes.map((dt) => (
                <option key={dt.damage_type_id} value={dt.damage_type_id}>
                  {dt.damage_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Deskripsi Kerusakan *</label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan kondisi lampu atau tiang yang rusak (minimal 10 karakter)..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Foto Bukti Kerusakan (Opsional · JPG/PNG/WEBP maks 3 MB)
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#0D9488]" />
              <span>{photoFile ? photoFile.name : 'Pilih foto dari perangkat'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            {photoPreview && (
              <div className="mt-3 relative inline-block">
                <img
                  src={photoPreview}
                  alt="Pratinjau foto bukti"
                  className="h-32 rounded-lg border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="absolute -top-2 -right-2 p-1 bg-rose-600 text-white rounded-full cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan Kerusakan'}
          </button>
        </form>

        <div className="lg:col-span-6 space-y-3">
          <div className="text-xs font-semibold text-slate-700">Pratinjau Lokasi PJU pada Peta</div>
          <PjuMap
            heightClass="h-[520px]"
            showControls
            selectedPjuId={selectedPju ? selectedPju.pju_id : null}
            focusPjuId={selectedPju ? selectedPju.pju_id : null}
            onSelectPju={(feature: PjuGeoFeature) => {
              setSelectedPjuId(String(feature.properties.pju_id));
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function MyReportsView() {
  const [reports, setReports] = useState<DamageReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<DamageReport | null>(null);
  const [withdrawReport, setWithdrawReport] = useState<DamageReport | null>(null);
  const [withdrawalReason, setWithdrawalReason] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const loadMyReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: DamageReport[] }>('/api/reports/my-reports');
      setReports(res.data);
    } catch (err) {
      await showError('Gagal Memuat Riwayat', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyReports();
  }, [loadMyReports]);

  const handleWithdraw = async (e: FormEvent) => {
    e.preventDefault();
    if (!withdrawReport || !withdrawalReason.trim()) return;

    setWithdrawing(true);
    try {
      const result = await apiRequest<{ success: boolean; message: string; data: DamageReport }>(
        `/api/reports/${withdrawReport.report_id}/withdraw`,
        {
          method: 'POST',
          body: JSON.stringify({ withdrawal_reason: withdrawalReason }),
        }
      );
      setDetail((current) => (current?.report_id === result.data.report_id ? result.data : current));
      setWithdrawReport(null);
      setWithdrawalReason('');
      await showSuccess('Laporan Berhasil Ditarik', 'Laporan Anda telah ditarik dan tersimpan sebagai arsip.');
      await loadMyReports();
    } catch (err) {
      await showError('Gagal Menarik Laporan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Riwayat &amp; Pelacakan Laporan Saya</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pantau status pengaduan yang pernah Anda kirimkan beserta keterangan hasil perbaikan petugas.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Kode PJU</th>
                <th className="px-4 py-3">Ruas Jalan</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tanggal Kirim</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Memuat laporan Anda...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Anda belum mengirimkan laporan kerusakan.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => (
                  <tr key={rep.report_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500">#{rep.report_id}</td>
                    <td className="px-4 py-3 font-mono-tabular font-semibold text-[#134E4A]">{rep.pju_code}</td>
                    <td className="px-4 py-3 text-slate-800">{rep.road_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rep.damage_name}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {formatDateId(rep.report_date)}
                    </td>
                    <td className="px-4 py-3">
                      <ReportStatusBadge status={rep.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetail(rep)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                        title="Lacak Detail"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {rep.status === 'MENUNGGU' && (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawReport(rep);
                            setWithdrawalReason('');
                          }}
                          className="inline-flex items-center gap-1 ml-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-md cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          Tarik Laporan
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold text-[#134E4A]">
                  Pelacakan Laporan #{detail.report_id}
                </h3>
                <ReportStatusBadge status={detail.status} />
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Kode &amp; Jalan PJU</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {detail.pju_code} · {detail.road_name}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Tanggal Lapor</div>
                  <div className="font-mono-tabular text-slate-700 mt-0.5">{formatDateId(detail.report_date)}</div>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 mb-1">Deskripsi Kerusakan ({detail.damage_name})</div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {detail.description}
                </div>
              </div>

              {detail.evidence_photo_url && (
                <div>
                  <div className="text-xs text-slate-500 mb-1">Foto Bukti Terlampir</div>
                  <img
                    src={appUrl(detail.evidence_photo_url)}
                    alt="Foto bukti laporan"
                    className="max-h-52 rounded-lg border border-slate-200 object-cover"
                  />
                </div>
              )}

              {detail.status === 'DITARIK' && (
                <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg space-y-2">
                  <div className="text-xs font-semibold text-[#134E4A]">
                    Alasan Penarikan · {formatDateId(detail.withdrawn_at)}
                  </div>
                  <div className="text-slate-800">{detail.withdrawal_reason}</div>
                  {detail.withdrawn_by_name && (
                    <div className="text-xs text-slate-600">Ditarik oleh: {detail.withdrawn_by_name}</div>
                  )}
                </div>
              )}

              {detail.officer_name && (
                <div className="text-xs text-slate-600">
                  Ditangani oleh Petugas: <strong className="text-slate-900">{detail.officer_name}</strong>
                </div>
              )}

              {detail.repair_description ? (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="text-xs font-semibold text-emerald-800">
                    Informasi Perbaikan Selesai ({formatDateId(detail.repair_date)})
                  </div>
                  <div className="text-emerald-900 mt-1">{detail.repair_description}</div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                  {detail.status === 'MENUNGGU'
                    ? 'Laporan Anda telah masuk dan sedang menunggu verifikasi serta penugasan petugas oleh Admin.'
                    : detail.status === 'DITARIK'
                      ? 'Laporan ini telah ditarik dan disimpan sebagai arsip.'
                      : detail.status === 'DITOLAK'
                        ? 'Laporan ini telah ditolak.'
                        : 'Petugas lapangan sedang menindaklanjuti perbaikan di lokasi.'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {withdrawReport && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#134E4A]">Tarik Laporan</h3>
              <button
                type="button"
                onClick={() => {
                  setWithdrawReport(null);
                  setWithdrawalReason('');
                }}
                disabled={withdrawing}
                className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-50 cursor-pointer"
                aria-label="Tutup dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleWithdraw} className="p-6 space-y-4">
              <p className="text-sm text-slate-700">Apakah Anda yakin ingin menarik laporan ini?</p>
              <div>
                <label htmlFor="withdrawal-reason" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Alasan Penarikan <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="withdrawal-reason"
                  required
                  rows={4}
                  value={withdrawalReason}
                  onChange={(e) => setWithdrawalReason(e.target.value)}
                  placeholder="Tuliskan alasan Anda menarik laporan ini..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawReport(null);
                    setWithdrawalReason('');
                  }}
                  disabled={withdrawing}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={withdrawing || !withdrawalReason.trim()}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0D9488] rounded-lg hover:bg-[#0F766E] disabled:opacity-50 cursor-pointer"
                >
                  {withdrawing ? 'Menyimpan...' : 'Konfirmasi Penarikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function ProfileView({ user, onProfileUpdated }: { user: User; onProfileUpdated: (u: User) => void }) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phoneNumber, setPhoneNumber] = useState(user.phone_number);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ success: boolean; user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone_number: phoneNumber,
          new_password: newPassword || undefined,
        }),
      });
      onProfileUpdated(res.user);
      setNewPassword('');
      await showSuccess('Profil Diperbarui', 'Informasi akun Anda berhasil disimpan.');
    } catch (err) {
      await showError('Gagal Memperbarui Profil', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">Profil Akun</h1>
        <p className="text-sm text-slate-600 mt-1">Kelola informasi pribadi dan kata sandi akun Anda.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
          <input
            type="text"
            disabled
            value={user.username}
            className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
          />
          <p className="mt-1 text-xs text-slate-500">Username digunakan untuk masuk dan tidak dapat diubah dari halaman profil.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Peran Akun</label>
          <input
            type="text"
            disabled
            value={roleLabel(user.role)}
            className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Lengkap *</label>
          <input
            type="text"
            required
            minLength={3}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nomor Telepon (Kontak) *</label>
          <input
            type="tel"
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kata Sandi Baru (Opsional)
          </label>
          <input
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Menyimpan...' : 'Simpan Profil'}
        </button>
      </form>
    </div>
  );
}
