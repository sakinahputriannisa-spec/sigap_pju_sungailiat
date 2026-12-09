# SIGAP-PJU Sungailiat

## Identitas Proyek

- **Nama Sistem:** Sistem Informasi Gangguan dan Perbaikan PJU Sungailiat
- **Nama Pemilik Proyek:** Annisa Sakinah Putri
- **NIM:** 3042411033
- **Kelas:** 24BD2

Panduan menjalankan aplikasi melalui Apache Laragon dengan PHP dan MySQL. Antarmuka React disajikan dari hasil build di `dist`; Node.js/Vite tidak perlu berjalan saat aplikasi digunakan.

## Ringkasan Sistem

SIGAP-PJU Sungailiat adalah aplikasi untuk mengelola inventaris Penerangan Jalan Umum (PJU) dan tindak lanjut laporan kerusakan di Kecamatan Sungailiat. Masyarakat dapat menemukan lokasi PJU, mengirim dan melacak laporan; Admin mengelola data serta penugasan; Petugas mencatat pekerjaan lapangan dan hasil perbaikan. Informasi PJU dan progres laporan juga tersedia melalui halaman publik.

## Tujuan Pengembangan

- Memudahkan masyarakat menyampaikan kerusakan PJU beserta lokasi dan bukti foto.
- Mendukung Admin dalam mengelola data PJU, laporan, pengguna, kategori kerusakan, dan penugasan petugas.
- Membantu Petugas memantau tugas serta mencatat tindakan perbaikan.
- Menyediakan peta, status laporan, riwayat, dan ringkasan statistik untuk mendukung pemantauan layanan PJU.

## Fitur Utama Sistem

- Halaman publik dengan peta persebaran PJU, pencarian lokasi, informasi layanan, FAQ, dan progres laporan.
- Autentikasi dan dashboard sesuai peran Admin, Petugas, dan Pelapor.
- Pengelolaan inventaris PJU, termasuk kondisi, alamat, koordinat, serta pemilihan lokasi di peta.
- Pengiriman laporan kerusakan oleh Pelapor, termasuk foto bukti, pemantauan riwayat, dan penarikan laporan yang masih Menunggu dengan alasan.
- Pengelolaan laporan oleh Admin: peninjauan, penugasan, pembaruan status, serta arsip laporan yang ditarik.
- Pengelolaan kategori kerusakan dan akun pengguna.
- Pencatatan serta penelusuran riwayat perbaikan oleh Admin dan Petugas.
- Dashboard dan statistik kondisi PJU, laporan, kategori kerusakan, ruas jalan, serta kinerja petugas; Admin juga dapat mengunduh paket kode PHP/MySQL.

## Teknologi yang Digunakan

- **Antarmuka:** React 19, TypeScript, Vite, dan Tailwind CSS.
- **Peta:** Leaflet dengan tile OpenStreetMap.
- **Grafik dan elemen UI:** Chart.js, Lucide React, Motion, dan SweetAlert2.
- **Backend operasional Laragon:** PHP 8.1+ dengan PDO, Apache, dan MySQL 8.0.16+.
- **Backend pengembangan alternatif:** Node.js, Express, TypeScript/tsx, dan SQLite melalui `better-sqlite3`.
- **Build dan pemeriksaan frontend:** npm, Vite, dan TypeScript (`tsc --noEmit`).

## Struktur Database

Database operasional MySQL menyimpan data dalam lima tabel utama:

| Tabel | Data yang disimpan |
| --- | --- |
| `users` | Identitas akun, nomor telepon, kredensial, peran (`ADMIN`, `PETUGAS`, atau `PELAPOR`), dan waktu pembuatan akun. |
| `pju` | Kode, alamat, ruas jalan, kondisi PJU, koordinat geografis `POINT SRID 4326`, penanda data contoh, dan waktu pembuatan. |
| `jenis_kerusakan` | Nama kategori kerusakan dan keterangan opsional. |
| `laporan_kerusakan` | Lokasi PJU, pelapor, petugas yang ditugaskan (jika ada), kategori, deskripsi, foto bukti, tanggal, dan status laporan. Informasi penarikan—alasan, waktu, identitas, dan nama pelapor—disimpan pada tabel ini. |
| `riwayat_perbaikan` | Laporan terkait, petugas pelaksana, waktu perbaikan, dan deskripsi tindakan. Satu laporan memiliki paling banyak satu catatan perbaikan. |

Relasi utama menggunakan foreign key: laporan merujuk ke PJU, pengguna pelapor, kategori kerusakan, serta secara opsional petugas yang ditugaskan dan pengguna yang menarik laporan. Riwayat perbaikan merujuk ke laporan dan pengguna pelaksana. Menghapus PJU atau pelapor akan menghapus laporan terkait; kategori yang masih dipakai tidak dapat dihapus; penghapusan akun petugas yang masih terhubung melepaskan penugasan atau ditolak jika akun tersebut tercatat sebagai pelaksana perbaikan. Status laporan yang digunakan meliputi `MENUNGGU`, `DIPROSES`, `SELESAI`, `DITOLAK`, dan `DITARIK`.

## Menjalankan melalui Laragon

### Persyaratan

- Laragon dengan Apache, PHP 8.1+, MySQL 8.0.16+, dan phpMyAdmin.
- Ekstensi PHP `pdo_mysql`; `pdo_sqlite` juga diperlukan hanya untuk impor data.
- Apache `mod_rewrite` aktif dan `.htaccess` diizinkan (`AllowOverride All`).

### Langkah menjalankan

1. Pastikan folder proyek bernama `sigap_pju_sungailiat` dan berada di `C:\laragon\www\sigap_pju_sungailiat`.
2. Jalankan Laragon, lalu klik **Start All** agar Apache dan MySQL aktif.
3. Database `pju_sungailiat` sudah diimpor ke MySQL. Untuk memeriksanya, buka [phpMyAdmin](http://localhost/phpmyadmin), pilih database tersebut, lalu pastikan ada tabel `users`, `pju`, `jenis_kerusakan`, `laporan_kerusakan`, dan `riwayat_perbaikan`.
4. Buka [http://localhost/sigap_pju_sungailiat/](http://localhost/sigap_pju_sungailiat/). Endpoint pemeriksaan API tersedia di [http://localhost/sigap_pju_sungailiat/api/health](http://localhost/sigap_pju_sungailiat/api/health).

Tidak perlu menjalankan `npm run dev` untuk membuka aplikasi. Apache menyajikan React build dan menangani endpoint PHP di URL yang sama.

## Masuk ke aplikasi

Masuk menggunakan username dan kata sandi. Nomor telepon tetap disimpan sebagai informasi kontak dan tidak digunakan untuk login.

| Peran | Username | Kata sandi | Nomor telepon (kontak) |
| --- | --- | --- | --- |
| Admin | `admin` | `admin123` | `081234567890` |
| Petugas | `petugas` | `petugas123` | `081234567891` |
| Pelapor | `pelapor` | `pelapor123` | `081234567893` |

Akun tersebut merupakan akun demo lokal. Ganti kata sandi sebelum aplikasi dipakai di lingkungan nyata.

## Database dan backup

- Database MySQL aktif: `pju_sungailiat`. Lokasi koneksi default ada di `backend\config\database.php` (Laragon: host `127.0.0.1`, port `3306`, pengguna `root`, kata sandi kosong). Pengaturan dapat dioverride menggunakan `PJU_DB_HOST`, `PJU_DB_PORT`, `PJU_DB_NAME`, `PJU_DB_USER`, dan `PJU_DB_PASSWORD`.
- Tabel `pju` menyimpan koordinat sebagai `POINT SRID 4326`; aplikasi mengambil dan menampilkan koordinat sebagai GeoJSON.
- Database SQLite lama tetap disimpan di `storage\pju_sungailiat.sqlite`. Backup sebelum migrasi tersedia di `storage\backups\pju_sungailiat.pre-php-mysql-migration.20261125.sqlite`. Jangan hapus kedua file tersebut sebelum backup tambahan diverifikasi.
- Backend PHP Laragon menerapkan migrasi MySQL otomatis pada request pertama, dan backend TypeScript menerapkan migrasi SQLite saat server dimulai. Migrasi login menambahkan username untuk akun lama (username demo ditetapkan sesuai tabel di atas, akun lain memakai `user_<ID>`) tanpa menghapus akun atau mengubah nomor telepon dan kata sandi. Migrasi mempertahankan laporan serta riwayat perbaikan yang sudah ada; buat backup tambahan sebelum pembaruan.
- Impor SQLite hanya diperlukan saat menyiapkan instalasi baru. Skrip `backend\scripts\import-sqlite.php` berjalan dalam mode dry-run secara default dan menolak target yang tabelnya sudah berisi data. Periksa hasil dry-run dan backup terlebih dahulu; gunakan `--apply` hanya untuk database MySQL kosong yang memang ditujukan untuk impor.

## Build ulang frontend (opsional)

Langkah ini hanya diperlukan setelah mengubah kode React; pengguna biasa tidak perlu melakukannya untuk menjalankan aplikasi.

```powershell
npm.cmd install
npm.cmd run lint
npm.cmd run build
```

Pastikan Apache tetap diarahkan ke folder proyek yang sama. Build akan memperbarui file statis di `dist`.

## Pemecahan masalah

- **Halaman tidak terbuka:** pastikan Apache dan MySQL aktif di Laragon, lalu periksa URL dengan garis bawah `sigap_pju_sungailiat`.
- **API menampilkan kesalahan koneksi database:** cek MySQL, database `pju_sungailiat`, dan kredensial di `backend\config\database.php`.
- **Halaman API tidak ditemukan:** pastikan `mod_rewrite` aktif dan Apache mengizinkan `.htaccess`.
- **Foto bukti tidak tampil:** pastikan file foto yang dirujuk tersedia di folder `uploads`.
