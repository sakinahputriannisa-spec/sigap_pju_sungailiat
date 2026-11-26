import { ArrowRight, CheckCircle2, Clock, Eye, Search, ShieldCheck, Wrench, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { DamageType, PublicReportProgress, PublicSummary, ReportStatus, User } from '../../types';
import { apiUrl, formatDateId } from '../../utils/api';
import { ConditionBadge, ReportStatusBadge } from '../StatusBadge';

interface PublicServicesProgressViewProps {
  currentUser: User | null;
  summary: PublicSummary | null;
  publicReports: PublicReportProgress[];
  reportsLoading: boolean;
  onNavigateAuth: (mode?: 'login' | 'register') => void;
  onNavigateDashboard: () => void;
}

export function PublicServicesProgressView({
  currentUser,
  summary,
  publicReports,
  reportsLoading,
  onNavigateAuth,
  onNavigateDashboard,
}: PublicServicesProgressViewProps) {
  const [damageTypes, setDamageTypes] = useState<DamageType[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReportStatus>('ALL');
  const [reportSearch, setReportSearch] = useState('');
  const [selectedProgress, setSelectedProgress] = useState<PublicReportProgress | null>(null);
  const [officerImgErr, setOfficerImgErr] = useState(false);

  useEffect(() => {
    fetch(apiUrl('/api/damage-types'))
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data)) setDamageTypes(res.data);
      })
      .catch(() => {});
  }, []);

  const filteredPublicReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return publicReports.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.report_id).includes(q) ||
        item.pju_code.toLowerCase().includes(q) ||
        item.road_name.toLowerCase().includes(q) ||
        item.damage_name.toLowerCase().includes(q)
      );
    });
  }, [publicReports, statusFilter, reportSearch]);

  const completionPercent = useMemo(() => {
    if (!summary || summary.total_laporan === 0) return 0;
    return Math.round((summary.laporan_selesai / summary.total_laporan) * 100);
  }, [summary]);

  return (
    <div className="bg-[#F4F7F7]">
      {/* Page Header & Service Flow Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#0D9488] mb-2">
                Layanan Publik &amp; Transparansi Penanganan
              </p>
              <h1
                className="font-display text-2xl sm:text-3xl font-bold text-[#134E4A] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Alur Layanan Pengaduan &amp; Pemantauan Progres PJU
              </h1>
              <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
                Pelajari alur pelaporan kerusakan lampu jalan, jenis gangguan teknis yang dilayani, serta pantau secara
                terbuka perkembangan setiap laporan warga Kecamatan Sungailiat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (currentUser) onNavigateDashboard();
                else onNavigateAuth('login');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              {currentUser ? 'Buat / Kelola Laporan' : 'Ajukan Laporan Kerusakan'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Step Workflow + Field Inspection Media */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <h2 className="font-display text-xl font-bold text-[#134E4A]">
                Tahapan Alur Layanan Penanganan PJU
              </h2>

              <div className="space-y-5">
                <div className="pb-5 border-b border-slate-200">
                  <div className="font-display text-base font-semibold text-[#134E4A]">
                    01. Pilih Titik PJU dan Kirim Laporan Warga
                  </div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Warga mendaftar atau masuk dengan akun Pelapor, memilih kode tiang PJU pada peta atau daftar ruas
                    jalan, menentukan kategori kerusakan, melampirkan foto bukti bila tersedia, lalu mengirim laporan.
                  </p>
                </div>

                <div className="pb-5 border-b border-slate-200">
                  <div className="font-display text-base font-semibold text-[#134E4A]">
                    02. Verifikasi Administrator &amp; Penugasan Teknisi
                  </div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Administrator memeriksa kelengkapan laporan berstatus Menunggu, menugaskan petugas teknisi lapangan
                    sesuai wilayah ruas jalan, dan memperbarui status menjadi Diproses.
                  </p>
                </div>

                <div>
                  <div className="font-display text-base font-semibold text-[#134E4A]">
                    03. Perbaikan Lapangan &amp; Pembaruan Status Peta
                  </div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Petugas mendatangi koordinat lokasi, melakukan perbaikan teknis, mencatat uraian tindakan, dan
                    menandai laporan Selesai sehingga kondisi tiang pada peta kembali Baik.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]">
                {!officerImgErr ? (
                  <img
                    src={`${import.meta.env.BASE_URL}src/assets/images/field_officer_inspection_1794926055202.jpg`}
                    alt="Petugas teknis memeriksa panel kontrol penerangan jalan umum"
                    referrerPolicy="no-referrer"
                    onError={() => setOfficerImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-600">
                    <ShieldCheck className="w-10 h-10 text-[#134E4A] mb-2" />
                    <div className="font-semibold text-sm">Pemeriksaan Teknis Lapangan</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Supported Damage Categories */}
          {damageTypes.length > 0 && (
            <div className="pt-8 border-t border-slate-200 space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#134E4A]">
                  Kategori Kerusakan yang Dilayani
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Daftar jenis gangguan PJU yang dapat dilaporkan oleh masyarakat untuk ditangani petugas lapangan.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {damageTypes.map((dt, idx) => (
                  <div key={dt.damage_type_id} className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
                    <div className="text-xs font-mono-tabular font-semibold text-[#0D9488]">
                      {String(idx + 1).padStart(2, '0')}.
                    </div>
                    <div className="font-semibold text-sm text-[#134E4A] mt-1">{dt.damage_name}</div>
                    {dt.description && (
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{dt.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Public Transparency: Citizen Complaint Progress Monitoring */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
              Pemantauan Progres Pengaduan Warga
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Pantau secara terbuka status penanganan setiap laporan masuk dari warga mulai dari verifikasi admin
              hingga perbaikan tuntas di lapangan.
            </p>
          </div>
          <div className="text-left lg:text-right shrink-0">
            <div className="text-xs font-medium text-slate-500">Tingkat Penyelesaian Pengaduan</div>
            <div className="text-2xl font-bold font-mono-tabular text-[#134E4A] mt-0.5">
              {completionPercent}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({summary?.laporan_selesai ?? 0} dari {summary?.total_laporan ?? 0} laporan)
              </span>
            </div>
          </div>
        </div>

        {/* 3-Stage Summary & Progress Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#F4F7F7] border border-slate-200 rounded-lg p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">01. Menunggu Verifikasi</div>
                <div className="text-2xl font-bold font-mono-tabular text-amber-700 mt-1">
                  {summary?.laporan_menunggu ?? 0}
                </div>
              </div>
              <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            </div>

            <div className="bg-[#F4F7F7] border border-slate-200 rounded-lg p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">02. Sedang Diproses Petugas</div>
                <div className="text-2xl font-bold font-mono-tabular text-[#0D9488] mt-1">
                  {summary?.laporan_diproses ?? 0}
                </div>
              </div>
              <Wrench className="w-5 h-5 text-[#0D9488] shrink-0" />
            </div>

            <div className="bg-[#F4F7F7] border border-slate-200 rounded-lg p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">03. Selesai Ditangani</div>
                <div className="text-2xl font-bold font-mono-tabular text-emerald-700 mt-1">
                  {summary?.laporan_selesai ?? 0}
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>
          </div>

          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            {(
              [
                { id: 'ALL', label: 'Semua Aduan' },
                { id: 'MENUNGGU', label: 'Menunggu' },
                { id: 'DIPROSES', label: 'Diproses' },
                { id: 'SELESAI', label: 'Selesai' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#134E4A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Cari #ID, kode PJU, atau nama jalan..."
              className="w-full bg-white pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
            />
          </div>
        </div>

        {/* Public Progress Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Tiket</th>
                  <th className="px-4 py-3">Kode PJU &amp; Lokasi</th>
                  <th className="px-4 py-3">Keluhan Warga</th>
                  <th className="px-4 py-3">Progres Penanganan</th>
                  <th className="px-4 py-3">Tanggal Lapor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportsLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Memuat progres pengaduan warga...
                    </td>
                  </tr>
                ) : filteredPublicReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada pengaduan warga yang sesuai filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredPublicReports.map((item) => {
                    const stepNum = item.status === 'SELESAI' ? 3 : item.status === 'DIPROSES' ? 2 : 1;
                    return (
                      <tr key={item.report_id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 font-mono-tabular font-semibold text-slate-500 whitespace-nowrap">
                          #{item.report_id}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono-tabular font-semibold text-[#134E4A]">{item.pju_code}</div>
                          <div className="text-xs text-slate-600">{item.road_name}</div>
                        </td>
                        <td className="px-4 py-3.5 max-w-xs">
                          <div className="font-medium text-slate-900">{item.damage_name}</div>
                          <div className="text-xs text-slate-500 truncate">{item.description}</div>
                        </td>
                        <td className="px-4 py-3.5 min-w-[180px]">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="h-1.5 flex-1 rounded-full bg-[#134E4A]" />
                            <span
                              className={`h-1.5 flex-1 rounded-full ${
                                stepNum >= 2 ? 'bg-[#0D9488]' : 'bg-slate-200'
                              }`}
                            />
                            <span
                              className={`h-1.5 flex-1 rounded-full ${
                                stepNum >= 3 ? 'bg-emerald-600' : 'bg-slate-200'
                              }`}
                            />
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.status === 'MENUNGGU' && 'Menunggu penugasan admin'}
                            {item.status === 'DIPROSES' &&
                              `Ditangani: ${item.officer_name || 'Petugas Lapangan'}`}
                            {item.status === 'SELESAI' &&
                              `Tuntas oleh ${item.officer_name || 'Petugas Lapangan'}`}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                          {formatDateId(item.report_date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <ReportStatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedProgress(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#134E4A] bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Lihat Progres
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Public Complaint Progress Detail Modal */}
      {selectedProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-lg font-bold text-[#134E4A]">
                  Progres Pengaduan #{selectedProgress.report_id}
                </h3>
                <ReportStatusBadge status={selectedProgress.status} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedProgress(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                aria-label="Tutup Rincian"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <div className="font-mono-tabular font-bold text-[#134E4A]">{selectedProgress.pju_code}</div>
                  <div className="font-semibold text-slate-900">{selectedProgress.road_name}</div>
                  <div className="text-xs text-slate-500">{selectedProgress.pju_address}</div>
                </div>
                <ConditionBadge condition={selectedProgress.pju_condition} />
              </div>

              <div>
                <div className="text-xs text-slate-500 mb-1">
                  Keluhan Dilaporkan ({selectedProgress.damage_name})
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {selectedProgress.description}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-700">Tahapan Penanganan</div>

                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#134E4A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">Laporan Warga Diterima</div>
                    <div className="text-xs font-mono-tabular text-slate-500">
                      {formatDateId(selectedProgress.report_date)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      selectedProgress.status === 'DIPROSES' || selectedProgress.status === 'SELESAI'
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    2
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">Penugasan &amp; Penanganan Lapangan</div>
                    <div className="text-xs text-slate-500">
                      {selectedProgress.officer_name
                        ? `Ditangani oleh ${selectedProgress.officer_name}`
                        : 'Menunggu verifikasi dan penugasan petugas oleh admin.'}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      selectedProgress.status === 'SELESAI'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    3
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900">Perbaikan Selesai</div>
                    {selectedProgress.repair_description ? (
                      <div className="mt-1 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                        <div className="font-mono-tabular font-semibold mb-1">
                          Selesai: {formatDateId(selectedProgress.repair_date)}
                        </div>
                        {selectedProgress.repair_description}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">Belum selesai diperbaiki.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
