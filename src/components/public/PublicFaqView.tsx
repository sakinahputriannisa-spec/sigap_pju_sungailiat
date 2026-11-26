import { ArrowRight, ChevronDown, HelpCircle, MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { User } from '../../types';

type FaqCategory = 'ALL' | 'PELAPORAN' | 'AKUN' | 'PETA' | 'PENANGANAN';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'ALL'>;
  categoryLabel: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'cara-lapor',
    category: 'PELAPORAN',
    categoryLabel: 'Pelaporan Warga',
    question: 'Bagaimana cara melaporkan lampu PJU yang mati atau rusak di Kecamatan Sungailiat?',
    answer:
      'Klik tombol Masuk / Daftar di pojok kanan atas, buat akun Pelapor pada tab Daftar Pelapor Baru, lalu buka menu Buat Laporan. Anda juga dapat langsung menekan penanda tiang pada menu Peta PJU dan memilih tombol Laporkan PJU Ini.',
  },
  {
    id: 'wajib-daftar',
    category: 'AKUN',
    categoryLabel: 'Akun & Keamanan',
    question: 'Apakah masyarakat harus membuat akun terlebih dahulu untuk melapor?',
    answer:
      'Ya. Akun Pelapor digunakan agar setiap warga memiliki riwayat pengaduan pribadi yang tercatat jelas, dapat memantau status laporannya masing-masing, serta mencegah laporan spam yang tidak valid.',
  },
  {
    id: 'isolasi-peran',
    category: 'AKUN',
    categoryLabel: 'Akun & Keamanan',
    question: 'Mengapa masyarakat tidak dapat masuk menggunakan akun Administrator atau Petugas?',
    answer:
      'Sistem menerapkan pemisahan hak akses ketat antarperan. Pendaftaran publik hanya membuat akun Pelapor, sedangkan akun Administrator dan Petugas Lapangan dikelola secara tertutup untuk menjaga keamanan data infrastruktur PJU dan penugasan teknisi.',
  },
  {
    id: 'cari-kode-pju',
    category: 'PETA',
    categoryLabel: 'Peta & Lokasi PJU',
    question: 'Bagaimana jika saya tidak hafal atau tidak melihat kode tiang PJU di lapangan?',
    answer:
      'Buka menu Peta PJU, lalu gunakan kolom pencarian nama ruas jalan atau telusuri direktori titik PJU di bawah peta. Anda dapat menekan tombol Fokus Peta untuk memastikan lokasi tiang yang dimaksud sebelum membuat laporan.',
  },
  {
    id: 'arti-warna-pin',
    category: 'PETA',
    categoryLabel: 'Peta & Lokasi PJU',
    question: 'Apa arti warna penanda hijau, kuning, dan merah pada Peta PJU?',
    answer:
      'Penanda hijau menunjukkan tiang PJU dalam kondisi Baik (menyala normal), penanda kuning atau oranye berarti sedang Dalam Perbaikan oleh petugas lapangan, dan penanda merah menunjukkan tiang dalam kondisi Rusak yang membutuhkan penanganan.',
  },
  {
    id: 'foto-bukti',
    category: 'PELAPORAN',
    categoryLabel: 'Pelaporan Warga',
    question: 'Apakah wajib melampirkan foto saat mengirim laporan kerusakan?',
    answer:
      'Pengunggahan foto bukti bersifat opsional, namun sangat disarankan. Foto kondisi lampu atau tiang (format JPG, PNG, atau WEBP maksimal 3 MB) membantu petugas memperkirakan peralatan yang harus dibawa ke lokasi.',
  },
  {
    id: 'jenis-kerusakan',
    category: 'PELAPORAN',
    categoryLabel: 'Pelaporan Warga',
    question: 'Jenis kerusakan PJU apa saja yang dapat dilaporkan melalui sistem ini?',
    answer:
      'Anda dapat melaporkan Lampu Mati, Lampu Berkedip, Lampu Redup, Tiang PJU Rusak atau miring, Kabel Terputus, Kerusakan Komponen panel/photocell, Gangguan Jaringan Listrik, maupun Kerusakan Lainnya.',
  },
  {
    id: 'arti-status',
    category: 'PENANGANAN',
    categoryLabel: 'Penanganan & Perbaikan',
    question: 'Apa perbedaan status laporan Menunggu, Diproses, dan Selesai?',
    answer:
      'Menunggu berarti laporan telah masuk dan menunggu verifikasi admin. Diproses berarti admin telah menugaskan petugas teknisi untuk menangani titik tersebut. Selesai berarti perbaikan lapangan telah tuntas beserta catatan tindakan perbaikannya.',
  },
  {
    id: 'pantau-progres',
    category: 'PENANGANAN',
    categoryLabel: 'Penanganan & Perbaikan',
    question: 'Di mana masyarakat bisa memantau perkembangan aduan yang sudah dikirim?',
    answer:
      'Seluruh perkembangan aduan dapat dipantau secara terbuka melalui menu Layanan & Progres menggunakan nomor tiket, kode PJU, atau nama ruas jalan. Pelapor yang masuk juga dapat melihat daftar khusus miliknya di menu Riwayat Laporan Saya.',
  },
  {
    id: 'ubah-profil',
    category: 'AKUN',
    categoryLabel: 'Akun & Keamanan',
    question: 'Bisakah saya mengganti nomor telepon atau kata sandi akun Pelapor setelah mendaftar?',
    answer:
      'Ya. Setelah masuk ke dasbor Pelapor, buka menu Profil di bilah navigasi samping untuk memperbarui nama lengkap, nomor telepon aktif, maupun kata sandi akun Anda.',
  },
];

interface PublicFaqViewProps {
  currentUser: User | null;
  onNavigateTab: (tab: 'peta' | 'layanan') => void;
  onNavigateAuth: (mode?: 'login' | 'register') => void;
  onNavigateDashboard: () => void;
}

export function PublicFaqView({
  currentUser,
  onNavigateTab,
  onNavigateAuth,
  onNavigateDashboard,
}: PublicFaqViewProps) {
  const [category, setCategory] = useState<FaqCategory>('ALL');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const filteredFaq = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    });
  }, [category, search]);

  return (
    <div className="bg-[#F4F7F7]">
      {/* Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#0D9488] mb-2">
              Pusat Bantuan Masyarakat · SIGAP-PJU Sungailiat
            </p>
            <h1
              className="font-display text-2xl sm:text-3xl font-bold text-[#134E4A] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Pertanyaan yang Sering Diajukan (FAQ)
            </h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
              Temukan jawaban seputar tata cara pelaporan kerusakan lampu jalan, penggunaan peta geospasial, keamanan
              akun, hingga pemantauan progres perbaikan di Kecamatan Sungailiat.
            </p>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'ALL', label: 'Semua Topik' },
                  { id: 'PELAPORAN', label: 'Pelaporan' },
                  { id: 'PETA', label: 'Peta PJU' },
                  { id: 'PENANGANAN', label: 'Penanganan' },
                  { id: 'AKUN', label: 'Akun & Keamanan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === tab.id
                      ? 'bg-white text-[#134E4A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kata kunci pertanyaan..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Accordion List */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        {filteredFaq.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <HelpCircle className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">Pertanyaan tidak ditemukan</div>
            <p className="text-xs text-slate-500">Coba ubah kata kunci pencarian atau pilih kategori Semua Topik.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredFaq.map((item, idx) => {
              const isOpen = openId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 mb-1">
                        <span className="font-mono-tabular font-semibold text-[#0D9488]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>{item.categoryLabel}</span>
                      </div>
                      <div className="font-display font-semibold text-base text-[#134E4A] leading-snug">
                        {item.question}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#134E4A]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Action Box */}
        <div className="bg-[#134E4A] text-white rounded-xl p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Siap Melaporkan atau Memeriksa Lokasi Lampu Jalan?
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
              Periksa titik lampu jalan terdekat melalui peta geospasial atau langsung daftarkan akun Pelapor untuk
              mengirim pengaduan resmi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('peta')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Buka Peta PJU
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentUser) onNavigateDashboard();
                else onNavigateAuth('register');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? 'Buka Dasbor' : 'Daftar Akun Pelapor'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
