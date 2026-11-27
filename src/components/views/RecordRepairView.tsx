import { ArrowLeft, CheckCircle2, ClipboardCheck, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { DamageReport, DamageType, PjuGeoFeature, PjuItem, User } from '../../types';
import { showError, showSuccess } from '../../utils/alerts';
import { apiRequest, formatDateId } from '../../utils/api';
import { PjuMap } from '../PjuMap';
import { ConditionBadge, ReportStatusBadge } from '../StatusBadge';

type RecordMode = 'from_report' | 'direct_pju';

export function RecordRepairView({
  onSaved,
  onBackHistory,
}: {
  onSaved: () => void;
  onBackHistory: () => void;
}) {
  const [mode, setMode] = useState<RecordMode>('from_report');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [openReports, setOpenReports] = useState<DamageReport[]>([]);
  const [pjus, setPjus] = useState<PjuItem[]>([]);
  const [damageTypes, setDamageTypes] = useState<DamageType[]>([]);
  const [handlers, setHandlers] = useState<User[]>([]);

  // Form states
  const [selectedReportId, setSelectedReportId] = useState('');
  const [selectedPjuId, setSelectedPjuId] = useState('');
  const [damageTypeId, setDamageTypeId] = useState('');
  const [damageDescription, setDamageDescription] = useState('');
  const [handledBy, setHandledBy] = useState('');
  const [repairDescription, setRepairDescription] = useState('');
  const [markPjuBaik, setMarkPjuBaik] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest<{ success: boolean; data: DamageReport[] }>('/api/reports'),
      apiRequest<{ success: boolean; data: PjuItem[] }>('/api/pju'),
      apiRequest<{ success: boolean; data: DamageType[] }>('/api/damage-types'),
      apiRequest<{ success: boolean; data: User[] }>('/api/users'),
    ])
      .then(([repRes, pjuRes, dtRes, userRes]) => {
        if (!active) return;
        const pendingOrActive = repRes.data.filter(
          (r) => r.status === 'MENUNGGU' || r.status === 'DIPROSES'
        );
        setOpenReports(pendingOrActive);
        setPjus(pjuRes.data);
        setDamageTypes(dtRes.data);

        const validHandlers = userRes.data.filter((u) => u.role === 'PETUGAS' || u.role === 'ADMIN');
        setHandlers(validHandlers);

        if (pendingOrActive.length > 0) {
          setSelectedReportId(String(pendingOrActive[0].report_id));
          if (pendingOrActive[0].assigned_officer_id) {
            setHandledBy(String(pendingOrActive[0].assigned_officer_id));
          } else if (validHandlers.length > 0) {
            setHandledBy(String(validHandlers[0].user_id));
          }
        } else {
          setMode('direct_pju');
          if (validHandlers.length > 0) {
            setHandledBy(String(validHandlers[0].user_id));
          }
        }

        if (pjuRes.data.length > 0) {
          setSelectedPjuId(String(pjuRes.data[0].pju_id));
        }
        if (dtRes.data.length > 0) {
          setDamageTypeId(String(dtRes.data[0].damage_type_id));
        }
      })
      .catch((err) => {
        if (active) {
          showError('Gagal Memuat Data', err instanceof Error ? err.message : 'Terjadi kesalahan.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedReport = useMemo(
    () => openReports.find((r) => String(r.report_id) === selectedReportId) || null,
    [openReports, selectedReportId]
  );

  const selectedPju = useMemo(
    () => pjus.find((p) => String(p.pju_id) === selectedPjuId) || null,
    [pjus, selectedPjuId]
  );

  const activeFocusPjuId =
    mode === 'from_report' ? selectedReport?.pju_id ?? null : selectedPju?.pju_id ?? null;

  const handleReportChange = (repId: string) => {
    setSelectedReportId(repId);
    const found = openReports.find((r) => String(r.report_id) === repId);
    if (found?.assigned_officer_id) {
      setHandledBy(String(found.assigned_officer_id));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (repairDescription.trim().length < 10) {
      await showError('Deskripsi Terlalu Singkat', 'Isi deskripsi tindakan perbaikan minimal 10 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'from_report') {
        if (!selectedReportId) {
          await showError('Pilih Laporan', 'Silakan pilih laporan kerusakan yang ingin diselesaikan.');
          setSubmitting(false);
          return;
        }
        await apiRequest('/api/repairs', {
          method: 'POST',
          body: JSON.stringify({
            report_id: Number(selectedReportId),
            handled_by: handledBy ? Number(handledBy) : undefined,
            repair_description: repairDescription.trim(),
            mark_pju_baik: markPjuBaik,
          }),
        });
      } else {
        if (!selectedPjuId || !damageTypeId) {
          await showError('Data Belum Lengkap', 'Pilih titik PJU dan jenis penanganan/kerusakan.');
          setSubmitting(false);
          return;
        }
        await apiRequest('/api/repairs', {
          method: 'POST',
          body: JSON.stringify({
            pju_id: Number(selectedPjuId),
            damage_type_id: Number(damageTypeId),
            damage_description: damageDescription.trim(),
            handled_by: handledBy ? Number(handledBy) : undefined,
            repair_description: repairDescription.trim(),
            mark_pju_baik: markPjuBaik,
          }),
        });
      }

      await showSuccess(
        'Aktivitas Perbaikan Tercatat',
        'Catatan perbaikan berhasil disimpan ke riwayat dan kondisi PJU telah diperbarui.'
      );
      onSaved();
    } catch (err) {
      await showError('Gagal Mencatat Perbaikan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
            Catat Aktivitas Perbaikan Baru
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Dokumentasikan tindakan perbaikan dari laporan aktif maupun pemeliharaan langsung pada titik PJU.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackHistory}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#134E4A] bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Lihat Riwayat Perbaikan
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setMode('from_report')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            mode === 'from_report'
              ? 'bg-white text-[#134E4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Dari Laporan Aktif ({openReports.length})
        </button>
        <button
          type="button"
          onClick={() => setMode('direct_pju')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            mode === 'direct_pju'
              ? 'bg-white text-[#134E4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Perbaikan Langsung Titik PJU
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {mode === 'from_report' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Laporan Kerusakan Aktif (Menunggu / Diproses) *
                </label>
                {openReports.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                    Saat ini seluruh laporan masyarakat sudah berstatus Selesai. Gunakan tab{' '}
                    <strong>Perbaikan Langsung Titik PJU</strong> untuk mencatat pemeliharaan rutin.
                  </div>
                ) : (
                  <select
                    required
                    value={selectedReportId}
                    onChange={(e) => handleReportChange(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {openReports.map((rep) => (
                      <option key={rep.report_id} value={rep.report_id}>
                        #{rep.report_id} · {rep.pju_code} — {rep.road_name} ({rep.damage_name})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedReport && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-bold text-[#134E4A]">
                      Laporan #{selectedReport.report_id} · {selectedReport.pju_code}
                    </span>
                    <ReportStatusBadge status={selectedReport.status} />
                  </div>
                  <div className="font-semibold text-slate-900">
                    {selectedReport.road_name} — {selectedReport.damage_name}
                  </div>
                  <div className="text-slate-600 leading-relaxed">{selectedReport.description}</div>
                  <div className="text-slate-500 font-mono-tabular">
                    Pelapor: {selectedReport.reporter_name} · {formatDateId(selectedReport.report_date)}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Pilih Titik PJU *</label>
                <select
                  required
                  value={selectedPjuId}
                  onChange={(e) => setSelectedPjuId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {pjus.map((p) => (
                    <option key={p.pju_id} value={p.pju_id}>
                      {p.pju_code} — {p.road_name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPju && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular font-bold text-[#134E4A]">{selectedPju.pju_code}</span>
                    <ConditionBadge condition={selectedPju.condition_status} />
                  </div>
                  <div className="font-semibold text-slate-800">{selectedPju.road_name}</div>
                  <div className="text-slate-600">{selectedPju.address}</div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kategori Kerusakan / Pemeliharaan *
                </label>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan Temuan Awal (Opsional)
                </label>
                <input
                  type="text"
                  value={damageDescription}
                  onChange={(e) => setDamageDescription(e.target.value)}
                  placeholder="Contoh: Hasil inspeksi rutin malam hari ditemukan photocell aus"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Petugas Pelaksana Perbaikan *</label>
            <select
              required
              value={handledBy}
              onChange={(e) => setHandledBy(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {handlers.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.full_name} ({u.role === 'PETUGAS' ? 'Petugas Lapangan' : 'Administrator'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Deskripsi Tindakan Perbaikan *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={repairDescription}
              onChange={(e) => setRepairDescription(e.target.value)}
              placeholder="Jelaskan langkah perbaikan, penggantian komponen, atau hasil pengujian nyala lampu..."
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
            Perbarui status kondisi titik PJU di peta menjadi <strong>BAIK</strong>
          </label>

          <button
            type="submit"
            disabled={submitting || (mode === 'from_report' && openReports.length === 0)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] disabled:opacity-60 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            {submitting ? 'Menyimpan Aktivitas...' : 'Simpan Aktivitas Perbaikan'}
          </button>
        </form>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[#0D9488]" />
              Lokasi Titik PJU Terpilih
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Otomatis tersinkron ke peta
            </span>
          </div>
          <PjuMap
            heightClass="h-[520px]"
            showControls
            selectedPjuId={activeFocusPjuId}
            focusPjuId={activeFocusPjuId}
            onSelectPju={(feature: PjuGeoFeature) => {
              if (mode === 'direct_pju') {
                setSelectedPjuId(String(feature.properties.pju_id));
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
