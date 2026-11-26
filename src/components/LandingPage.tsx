import { ArrowRight, ClipboardList, HelpCircle, MapPin, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PublicReportProgress, PublicSummary, User } from '../types';
import { apiUrl } from '../utils/api';
import { PublicFaqView } from './public/PublicFaqView';
import { PublicPjuMapView } from './public/PublicPjuMapView';
import { PublicServicesProgressView } from './public/PublicServicesProgressView';

export type PublicPageTab = 'beranda' | 'peta' | 'layanan' | 'faq';

interface LandingPageProps {
  currentUser: User | null;
  onNavigateAuth: (mode?: 'login' | 'register') => void;
  onNavigateDashboard: () => void;
  onReportFromMap: (pjuId: number) => void;
}

const PUBLIC_NAV_ITEMS: Array<{ id: PublicPageTab; label: string }> = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'peta', label: 'Peta PJU' },
  { id: 'layanan', label: 'Layanan & Progres' },
  { id: 'faq', label: 'FAQ' },
];

export function LandingPage({
  currentUser,
  onNavigateAuth,
  onNavigateDashboard,
  onReportFromMap,
}: LandingPageProps) {
  const [activeTab, setActiveTab] = useState<PublicPageTab>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [publicReports, setPublicReports] = useState<PublicReportProgress[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [heroImgErr, setHeroImgErr] = useState(false);

  useEffect(() => {
    fetch(apiUrl('/api/public/summary'))
      .then((r) => r.json())
      .then((res) => {
        if (res?.data) setSummary(res.data);
      })
      .catch(() => {});

    fetch(apiUrl('/api/public/reports'))
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data)) setPublicReports(res.data);
      })
      .catch(() => {})
      .finally(() => setReportsLoading(false));
  }, []);

  const handleSelectTab = (tab: PublicPageTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F4F7F7] text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones (Wordmark — 4 concise links — 1 primary CTA) */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleSelectTab('beranda')}
            className="font-display text-lg font-bold tracking-tight text-[#134E4A] whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            SIGAP-PJU Sungailiat
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#134E4A] font-semibold border-[#134E4A]'
                      : 'text-slate-600 border-transparent hover:text-[#134E4A] hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka Dasbor
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#134E4A] rounded-lg hover:bg-[#0D3B38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk / Daftar
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Buka Menu Navigasi"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#134E4A] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <main className="flex-1">
        {activeTab === 'beranda' && (
          <>
            {/* Unified Rounded Teal & Photo Hero Card (Beranda only) */}
            <section className="bg-white">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4">
                <div className="relative overflow-hidden rounded-2xl bg-[#0A6B5E] text-white">
                  {/* Right-aligned Photo seamlessly blended into the solid teal left half */}
                  {!heroImgErr && (
                    <div className="relative h-56 sm:h-64 lg:h-auto lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58%] overflow-hidden">
                      <img
                        src={`${import.meta.env.BASE_URL}src/assets/images/hero_sungailiat_pju_1794926054880.jpg`}
                        alt="Penerangan Jalan Umum di kawasan Kecamatan Sungailiat pada waktu senja"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgErr(true)}
                        className="w-full h-full object-cover object-center"
                      />
                      {/* Smooth horizontal teal fade from left + gentle teal atmospheric tint */}
                      <div
                        aria-hidden="true"
                        className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#0A6B5E] via-[#0A6B5E]/70 via-30% to-[#0A6B5E]/15"
                      />
                      <div
                        aria-hidden="true"
                        className="lg:hidden absolute inset-0 bg-gradient-to-t from-[#0A6B5E] via-[#0A6B5E]/40 to-transparent"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#0A6B5E]/20"
                      />
                    </div>
                  )}

                  {/* Left Content Block (Exact original text preserved) */}
                  <div className="relative z-10 px-7 sm:px-10 lg:px-12 py-10 sm:py-12 lg:py-16 lg:w-[54%]">
                    <p className="text-xs font-semibold tracking-wide text-teal-200 mb-3">
                      Layanan Infrastruktur Kecamatan Sungailiat · Kabupaten Bangka
                    </p>
                    <h1
                      className="font-display font-bold text-white leading-[1.15] tracking-tight mb-4"
                      style={{ fontSize: 'clamp(2rem, 3.4vw, 3.1rem)', textWrap: 'balance' }}
                    >
                      Penerangan Jalan Lebih Baik, Sungailiat Lebih Aman.
                    </h1>
                    <p className="text-sm sm:text-base text-teal-50/90 leading-relaxed max-w-xl mb-7">
                      Laporkan kerusakan Lampu Penerangan Jalan Umum (PJU) dengan mudah. Pantau lokasi, kondisi, dan
                      proses penanganan laporan secara digital berbasis peta geospasial.
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (currentUser) {
                            onNavigateDashboard();
                          } else {
                            onNavigateAuth('login');
                          }
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0A6B5E] bg-white rounded-lg hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Laporkan Kerusakan
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('peta')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-teal-200" />
                        Lihat Peta PJU
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-Width 4-Column KPI Strip directly below hero */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">Total Titik PJU</div>
                  <div className="mt-1.5 text-3xl font-bold font-mono-tabular text-[#134E4A]">
                    {summary ? summary.total_pju : '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Unit terdaftar pada basis data</div>
                </div>

                <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">PJU Kondisi Baik</div>
                  <div className="mt-1.5 text-3xl font-bold font-mono-tabular text-emerald-700">
                    {summary ? summary.pju_baik : '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Berfungsi normal di lapangan</div>
                </div>

                <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">PJU Rusak</div>
                  <div className="mt-1.5 text-3xl font-bold font-mono-tabular text-rose-700">
                    {summary ? summary.pju_rusak : '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Memerlukan penanganan teknis</div>
                </div>

                <div className="p-4 rounded-xl bg-[#F4F7F7] border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">Laporan Selesai</div>
                  <div className="mt-1.5 text-3xl font-bold font-mono-tabular text-[#0D9488]">
                    {summary ? summary.laporan_selesai : '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Perbaikan tuntas tercatat</div>
                </div>
              </div>
            </section>

            {/* Concise Portal Navigation Cards (Directing to Dedicated Pages) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
                  Eksplorasi Menu Layanan Publik
                </h2>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  Setiap layanan informasi telah dipisahkan ke halaman tersendiri agar pencarian lokasi peta, alur
                  layanan, progres pengaduan warga, dan pusat bantuan lebih nyaman diakses.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-400 mb-3">
                      <span>01 · GEOSPASIAL</span>
                      <MapPin className="w-4 h-4 text-[#0D9488]" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#134E4A]">Peta Persebaran PJU</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      Jelajahi peta interaktif OpenStreetMap, inspeksi titik tiang per ruas jalan, daftar prioritas
                      perbaikan, dan direktori lengkap koordinat PJU.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('peta')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-[#134E4A] cursor-pointer w-fit"
                  >
                    Buka Halaman Peta PJU
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-400 mb-3">
                      <span>02 · PENGADUAN</span>
                      <ClipboardList className="w-4 h-4 text-[#0D9488]" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#134E4A]">Layanan &amp; Progres Aduan</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      Lihat panduan alur pelaporan, jenis kerusakan yang ditangani, serta tabel transparansi progres
                      penanganan aduan warga secara terbuka.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('layanan')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-[#134E4A] cursor-pointer w-fit"
                  >
                    Buka Layanan &amp; Progres
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-400 mb-3">
                      <span>03 · BANTUAN</span>
                      <HelpCircle className="w-4 h-4 text-[#0D9488]" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#134E4A]">Pertanyaan Umum (FAQ)</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      Temukan jawaban cepat seputar pendaftaran akun masyarakat, arti warna penanda peta, bukti foto,
                      dan alur verifikasi perbaikan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('faq')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D9488] hover:text-[#134E4A] cursor-pointer w-fit"
                  >
                    Baca Halaman FAQ
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* System Information Banner */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
              <div className="bg-[#134E4A] text-white rounded-xl p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8">
                  <h2 className="font-display text-2xl font-bold tracking-tight mb-3">
                    Tentang Sistem SIGAP-PJU Sungailiat
                  </h2>
                  <p className="text-sm text-slate-200 leading-relaxed max-w-2xl">
                    SIGAP-PJU Sungailiat adalah Sistem Informasi Pelaporan dan Monitoring Kerusakan Lampu Penerangan Jalan
                    Umum berbasis geospasial (Leaflet &amp; OpenStreetMap) untuk mendukung tata kelola pemeliharaan
                    penerangan jalan yang responsif, terukur, dan terdokumentasi di wilayah Kecamatan Sungailiat.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
                    <span>Pengembang: Annisa Sakinah Putri</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">NIM: 3042411033</span>
                    <span aria-hidden="true">·</span>
                    <span>Kelas: 24BD2</span>
                  </div>
                </div>
                <div className="lg:col-span-4 flex lg:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser) onNavigateDashboard();
                      else onNavigateAuth('register');
                    }}
                    className="px-5 py-3 text-sm font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {currentUser ? 'Masuk ke Dasbor' : 'Daftar Akun Pelapor'}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'peta' && <PublicPjuMapView onReportFromMap={onReportFromMap} />}

        {activeTab === 'layanan' && (
          <PublicServicesProgressView
            currentUser={currentUser}
            summary={summary}
            publicReports={publicReports}
            reportsLoading={reportsLoading}
            onNavigateAuth={onNavigateAuth}
            onNavigateDashboard={onNavigateDashboard}
          />
        )}

        {activeTab === 'faq' && (
          <PublicFaqView
            currentUser={currentUser}
            onNavigateTab={(tab) => handleSelectTab(tab)}
            onNavigateAuth={onNavigateAuth}
            onNavigateDashboard={onNavigateDashboard}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} SIGAP-PJU Sungailiat — Kecamatan Sungailiat, Kabupaten Bangka.
          </div>
          <div>Annisa Sakinah Putri · NIM 3042411033 · Kelas 24BD2</div>
        </div>
      </footer>
    </div>
  );
}
