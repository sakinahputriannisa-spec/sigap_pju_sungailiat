import { Database, Download, FileCode2, FolderArchive } from 'lucide-react';
import { useState } from 'react';
import { showError, showSuccess } from '../../utils/alerts';
import { apiUrl, getAuthToken } from '../../utils/api';

export function SettingsExportView() {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPhpZip = async () => {
    setDownloading(true);
    try {
      const token = getAuthToken();
      const res = await fetch(apiUrl('/api/export/php-laragon'), {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal mengunduh paket kode PHP/MySQL.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pju-sungailiat-php-laragon.zip';
      a.click();
      URL.revokeObjectURL(url);
      await showSuccess('Berhasil Diunduh', 'Paket aplikasi React, PHP, dan MySQL siap diekstrak ke Laragon.');
    } catch (err) {
      await showError('Gagal Mengunduh', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#134E4A] tracking-tight">
          Pengaturan &amp; Ekspor Paket Laragon
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Informasi identitas proyek akademik dan unduhan paket aplikasi untuk Apache Laragon.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-[#134E4A] text-white shrink-0">
              <FolderArchive className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#134E4A]">
                Paket Aplikasi React + PHP &amp; MySQL Spatial (SRID 4326)
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Unduh arsip ZIP aplikasi Laragon yang mencakup frontend React hasil build, API PHP dengan PDO,
                skema MySQL `POINT SRID 4326`, dan panduan instalasi `README.md`.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span>5 Tabel Relasional + Spatial Index</span>
            </div>
            <div className="flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span>Frontend React + API PHP</span>
            </div>
          </div>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPhpZip}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#134E4A] bg-[#F4B942] rounded-lg hover:bg-[#E5AA32] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Menyiapkan Arsip ZIP...' : 'Unduh Paket pju-sungailiat-php-laragon.zip'}
          </button>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#134E4A]">Identitas Proyek Akademik</h2>
          <dl className="space-y-3 text-sm">
            <div className="pb-3 border-b border-slate-100">
              <dt className="text-xs text-slate-500">Nama Aplikasi</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">SIGAP-PJU Sungailiat</dd>
            </div>
            <div className="pb-3 border-b border-slate-100">
              <dt className="text-xs text-slate-500">Mahasiswa Pengembang</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">Annisa Sakinah Putri</dd>
            </div>
            <div className="pb-3 border-b border-slate-100 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-slate-500">NIM</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">3042411033</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Kelas</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">24BD2</dd>
              </div>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Wilayah Fokus Geospasial</dt>
              <dd className="text-slate-700 mt-0.5">Kecamatan Sungailiat, Kabupaten Bangka (-1.85, 106.12)</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
