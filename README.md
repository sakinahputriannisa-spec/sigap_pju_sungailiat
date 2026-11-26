# SIGAP-PJU Sungailiat

Panduan menjalankan aplikasi melalui Apache Laragon dengan PHP dan MySQL. Antarmuka React disajikan dari hasil build di `dist`; Node.js/Vite tidak perlu berjalan saat aplikasi digunakan.

## Menjalankan melalui Laragon

### Persyaratan

- Laragon dengan Apache, PHP 8.1+, MySQL 8.0.16+, dan phpMyAdmin.
- Ekstensi PHP `pdo_mysql`; `pdo_sqlite` juga diperlukan hanya untuk impor data.
- Apache `mod_rewrite` aktif dan `.htaccess` diizinkan (`AllowOverride All`).

### Langkah menjalankan

1. Pastikan proyek berada di `C:\laragon\www\sigap-pju-sungailiat`.
2. Jalankan Laragon, lalu klik **Start All** agar Apache dan MySQL aktif.
3. URL yang diminta memakai garis bawah, sedangkan nama folder proyek memakai tanda hubung. Junction berikut sudah dibuat pada instalasi ini. Jika menyiapkan komputer lain, buat hanya jika path alias belum ada:

   ```powershell
   $target = 'C:\laragon\www\sigap-pju-sungailiat'
   $alias = 'C:\laragon\www\sigap_pju_sungailiat'
   if (-not (Test-Path -LiteralPath $alias)) {
     New-Item -ItemType Junction -Path $alias -Target $target
   }
   ```

4. Database `pju_sungailiat` sudah diimpor ke MySQL. Untuk memeriksanya, buka [phpMyAdmin](http://localhost/phpmyadmin), pilih database tersebut, lalu pastikan ada tabel `users`, `pju`, `jenis_kerusakan`, `laporan_kerusakan`, dan `riwayat_perbaikan`.
5. Buka [http://localhost/sigap_pju_sungailiat/](http://localhost/sigap_pju_sungailiat/). Endpoint pemeriksaan API tersedia di [http://localhost/sigap_pju_sungailiat/api/health](http://localhost/sigap_pju_sungailiat/api/health).

Tidak perlu menjalankan `npm run dev` untuk membuka aplikasi. Apache menyajikan React build dan menangani endpoint PHP di URL yang sama.

## Masuk ke aplikasi

Gunakan nomor telepon sebagai nama pengguna:

| Peran | Nomor telepon | Kata sandi |
| --- | --- | --- |
| Admin | `081234567890` | `admin123` |
| Petugas | `081234567891` | `petugas123` |
| Pelapor | `081234567893` | `pelapor123` |

Akun tersebut merupakan akun demo lokal. Ganti kata sandi sebelum aplikasi dipakai di lingkungan nyata.

## Database dan backup

- Database MySQL aktif: `pju_sungailiat`. Lokasi koneksi default ada di `backend\config\database.php` (Laragon: host `127.0.0.1`, port `3306`, pengguna `root`, kata sandi kosong). Pengaturan dapat dioverride menggunakan `PJU_DB_HOST`, `PJU_DB_PORT`, `PJU_DB_NAME`, `PJU_DB_USER`, dan `PJU_DB_PASSWORD`.
- Tabel `pju` menyimpan koordinat sebagai `POINT SRID 4326`; aplikasi mengambil dan menampilkan koordinat sebagai GeoJSON.
- Database SQLite lama tetap disimpan di `storage\pju_sungailiat.sqlite`. Backup sebelum migrasi tersedia di `storage\backups\pju_sungailiat.pre-php-mysql-migration.20261125.sqlite`. Jangan hapus kedua file tersebut sebelum backup tambahan diverifikasi.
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
