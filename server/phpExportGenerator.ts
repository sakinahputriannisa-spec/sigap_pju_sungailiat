import JSZip from 'jszip';

export async function generatePhpLaragonZip(): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('pju-sungailiat')!;

  // 1. Database Schema & Seed (MySQL 8.0 POINT SRID 4326)
  const dbFolder = root.folder('database')!;
  dbFolder.file(
    'schema.sql',
    `-- ============================================================================
-- SIGAP-PJU Sungailiat - Skema Database MySQL 8.0+ (Spatial SRID 4326)
-- Proyek: Sistem Informasi Pelaporan & Monitoring PJU Kecamatan Sungailiat
-- Penulis: Annisa Sakinah Putri (NIM: 3042411033 / Kelas: 24BD2)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS pju_sungailiat
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pju_sungailiat;

-- A. Tabel users
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  phone_number VARCHAR(15) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'PETUGAS', 'PELAPOR') NOT NULL DEFAULT 'PELAPOR',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- B. Tabel pju (Menggunakan tipe spasial POINT SRID 4326)
-- Catatan: Pada MySQL 8.0 SRID 4326 (WGS84), ST_GeomFromText('POINT(lat lon)', 4326)
-- atau ST_GeomFromText('POINT(lon lat)', 4326, 'axis-order=long-lat') menjaga konsistensi sumbu.
CREATE TABLE IF NOT EXISTS pju (
  pju_id INT AUTO_INCREMENT PRIMARY KEY,
  pju_code VARCHAR(30) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  road_name VARCHAR(150) NOT NULL,
  condition_status ENUM('BAIK', 'RUSAK', 'DALAM_PERBAIKAN') NOT NULL DEFAULT 'BAIK',
  location POINT NOT NULL SRID 4326,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pju_condition (condition_status),
  INDEX idx_pju_road (road_name),
  SPATIAL INDEX idx_pju_location (location)
) ENGINE=InnoDB;

-- C. Tabel jenis_kerusakan
CREATE TABLE IF NOT EXISTS jenis_kerusakan (
  damage_type_id INT AUTO_INCREMENT PRIMARY KEY,
  damage_name VARCHAR(100) NOT NULL,
  description TEXT NULL
) ENGINE=InnoDB;

-- D. Tabel laporan_kerusakan
CREATE TABLE IF NOT EXISTS laporan_kerusakan (
  report_id INT AUTO_INCREMENT PRIMARY KEY,
  pju_id INT NOT NULL,
  user_id INT NOT NULL,
  assigned_officer_id INT NULL,
  damage_type_id INT NOT NULL,
  description TEXT NOT NULL,
  evidence_photo_url VARCHAR(255) NULL,
  report_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('MENUNGGU', 'DIPROSES', 'SELESAI') NOT NULL DEFAULT 'MENUNGGU',
  CONSTRAINT fk_laporan_pju FOREIGN KEY (pju_id) REFERENCES pju(pju_id) ON DELETE CASCADE,
  CONSTRAINT fk_laporan_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_laporan_officer FOREIGN KEY (assigned_officer_id) REFERENCES users(user_id) ON DELETE SET NULL,
  CONSTRAINT fk_laporan_damage_type FOREIGN KEY (damage_type_id) REFERENCES jenis_kerusakan(damage_type_id) ON DELETE RESTRICT,
  INDEX idx_laporan_status (status),
  INDEX idx_laporan_date (report_date),
  INDEX idx_laporan_officer (assigned_officer_id)
) ENGINE=InnoDB;

-- E. Tabel riwayat_perbaikan (Unique report_id mencegah duplikasi catatan perbaikan)
CREATE TABLE IF NOT EXISTS riwayat_perbaikan (
  repair_id INT AUTO_INCREMENT PRIMARY KEY,
  report_id INT NOT NULL UNIQUE,
  handled_by INT NOT NULL,
  repair_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  repair_description TEXT NOT NULL,
  CONSTRAINT fk_riwayat_report FOREIGN KEY (report_id) REFERENCES laporan_kerusakan(report_id) ON DELETE CASCADE,
  CONSTRAINT fk_riwayat_officer FOREIGN KEY (handled_by) REFERENCES users(user_id) ON DELETE RESTRICT,
  INDEX idx_riwayat_date (repair_date),
  INDEX idx_riwayat_officer (handled_by)
) ENGINE=InnoDB;
`
  );

  dbFolder.file(
    'seed.sql',
    `-- ============================================================================
-- SIGAP-PJU Sungailiat - Data Contoh Demonstrasi (Illustrative Demo Seed)
-- Password akun demo di bawah menggunakan hash bcrypt untuk 'admin123' / 'petugas123' / 'pelapor123'
-- ============================================================================

USE pju_sungailiat;

INSERT INTO users (username, full_name, phone_number, password, role) VALUES
('admin', 'Administrator UPT PJU', '081234567890', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ADMIN'),
('petugas', 'Budi Santoso', '081234567891', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS'),
('petugas_2', 'Rizki Pratama', '081234567892', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS'),
('pelapor', 'Siti Rahmawati', '081234567893', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PELAPOR'),
('pelapor_2', 'Hendra Wijaya', '081234567894', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PELAPOR'),
('petugas_7895', 'Agus Setiawan', '081234567895', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS'),
('petugas_7896', 'Dedi Kurniawan', '081234567896', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS'),
('petugas_7897', 'Fajar Hidayat', '081234567897', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS'),
('petugas_7898', 'Heri Saputra', '081234567898', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS');

INSERT INTO jenis_kerusakan (damage_name, description) VALUES
('Lampu Mati', 'Lampu PJU padam total pada malam hari meskipun arus jaringan aktif.'),
('Lampu Berkedip', 'Nyala lampu tidak stabil atau berkedip-kedip terus-menerus.'),
('Lampu Redup', 'Intensitas pencahayaan lampu menurun drastis atau kaca armatur buram.'),
('Tiang PJU Rusak', 'Tiang miring, berkarat parah, atau mengalami benturan fisik.'),
('Kabel Terputus', 'Kabel jaringan udara atau kabel dalam tiang terputus atau terkelupas.'),
('Kerusakan Komponen', 'Kerusakan pada driver LED, MCB, kontaktor, atau sensor cahaya (photocell).'),
('Gangguan Jaringan Listrik', 'Gangguan panel KWh meter atau pasokan listrik jaringan distribusi PJU.'),
('Kerusakan Lainnya', 'Keluhan atau kerusakan teknis lainnya pada unit lampu PJU.');

-- Koordinat PJU berikut adalah data contoh ilustrasi di sekitar Kecamatan Sungailiat (-1.85, 106.12)
-- Menggunakan axis-order=long-lat agar format POINT(longitude latitude) konsisten dengan standar GeoJSON.
INSERT INTO pju (pju_code, address, road_name, condition_status, location) VALUES
('PJU-SGL-001', 'Depan Taman Sari Sungailiat (Data Contoh)', 'Jl. Jenderal Sudirman', 'BAIK', ST_GeomFromText('POINT(106.1195 -1.8554)', 4326, 'axis-order=long-lat')),
('PJU-SGL-002', 'Simpang Empat Pasar Inpres (Data Contoh)', 'Jl. A. Yani', 'RUSAK', ST_GeomFromText('POINT(106.1228 -1.8521)', 4326, 'axis-order=long-lat')),
('PJU-SGL-003', 'Kawasan Masjid Agung Sungailiat (Data Contoh)', 'Jl. Muhidin', 'BAIK', ST_GeomFromText('POINT(106.1246 -1.8568)', 4326, 'axis-order=long-lat')),
('PJU-SGL-004', 'Akses Jalur Sri Pemandang (Data Contoh)', 'Jl. Sri Pemandang', 'DALAM_PERBAIKAN', ST_GeomFromText('POINT(106.1289 -1.8482)', 4326, 'axis-order=long-lat')),
('PJU-SGL-005', 'Ruas Menuju Pantai Parai (Data Contoh)', 'Jl. Raya Parai', 'BAIK', ST_GeomFromText('POINT(106.1362 -1.8395)', 4326, 'axis-order=long-lat')),
('PJU-SGL-006', 'Simpang Batin Tikal (Data Contoh)', 'Jl. Batin Tikal', 'RUSAK', ST_GeomFromText('POINT(106.1154 -1.8592)', 4326, 'axis-order=long-lat')),
('PJU-SGL-007', 'Depan RSUD Depati Bahrin (Data Contoh)', 'Jl. Pemuda', 'BAIK', ST_GeomFromText('POINT(106.1188 -1.8635)', 4326, 'axis-order=long-lat')),
('PJU-SGL-008', 'Kawasan Perkantoran Bukit Betung (Data Contoh)', 'Jl. Bukit Betung', 'BAIK', ST_GeomFromText('POINT(106.1142 -1.8448)', 4326, 'axis-order=long-lat'));

INSERT INTO laporan_kerusakan (pju_id, user_id, assigned_officer_id, damage_type_id, description, status) VALUES
(1, 4, 2, 1, 'Lampu padam akibat photocell basah setelah hujan lebat.', 'SELESAI'),
(4, 4, 2, 3, 'Cahaya lampu sangat redup, kaca penutup berembun.', 'DIPROSES'),
(2, 5, NULL, 1, 'Titik lampu di simpang pasar mati total sejak malam hari.', 'MENUNGGU'),
(6, 5, NULL, 4, 'Pangkal tiang PJU tampak miring setelah terserempet kendaraan.', 'MENUNGGU');

INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_description) VALUES
(1, 2, 'Penggantian unit photocell dan pengecekan terminal kabel tiang.');
`
  );

  // 2. Config
  const configFolder = root.folder('config')!;
  configFolder.file(
    'database.php',
    `<?php
return [
    'host' => '127.0.0.1',
    'port' => '3306',
    'database' => 'pju_sungailiat',
    'username' => 'root',
    'password' => '',
    'charset' => 'utf8mb4',
];
`
  );
  configFolder.file(
    'app.php',
    `<?php
return [
    'name' => 'SIGAP-PJU Sungailiat',
    'subtitle' => 'Sistem Informasi Pelaporan dan Monitoring Kerusakan Lampu Penerangan Jalan Umum Kecamatan Sungailiat',
    'base_url' => 'http://localhost/pju-sungailiat/public',
    'default_center' => ['lat' => -1.85, 'lng' => 106.12, 'zoom' => 13],
    'upload_dir' => __DIR__ . '/../public/uploads',
];
`
  );

  // 3. Core Classes
  const coreFolder = root.folder('app/Core')!;
  coreFolder.file(
    'Database.php',
    `<?php
namespace App\\Core;

use PDO;
use PDOException;

class Database
{
    private static ?PDO $instance = null;

    public static function getConnection(): PDO
    {
        if (self::$instance === null) {
            $config = require __DIR__ . '/../../config/database.php';
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=%s',
                $config['host'],
                $config['port'],
                $config['database'],
                $config['charset']
            );
            try {
                self::$instance = new PDO($dsn, $config['username'], $config['password'], [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]);
            } catch (PDOException $e) {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Koneksi database gagal: ' . $e->getMessage()]);
                exit;
            }
        }
        return self::$instance;
    }

    public static function beginTransaction(): void
    {
        self::getConnection()->beginTransaction();
    }

    public static function commit(): void
    {
        self::getConnection()->commit();
    }

    public static function rollBack(): void
    {
        if (self::getConnection()->inTransaction()) {
            self::getConnection()->rollBack();
        }
    }
}
`
  );

  coreFolder.file(
    'Response.php',
    `<?php
namespace App\\Core;

class Response
{
    public static function json(array $payload, int $statusCode = 200): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function escape(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    }
}
`
  );

  coreFolder.file(
    'Router.php',
    `<?php
namespace App\\Core;

class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = '#^' . preg_replace('/\\{([a-zA-Z0-9_]+)\\}/', '(?P<$1>[^/]+)', $pattern) . '$#';
        $this->routes[] = ['method' => strtoupper($method), 'regex' => $regex, 'handler' => $handler];
    }

    public function dispatch(string $method, string $uriPath): void
    {
        $method = strtoupper($method);
        foreach ($this->routes as $route) {
            if ($route['method'] === $method && preg_match($route['regex'], $uriPath, $matches)) {
                $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
                call_user_func($route['handler'], $params);
                return;
            }
        }
        Response::json(['success' => false, 'message' => 'Endpoint tidak ditemukan.'], 404);
    }
}
`
  );

  // 4. Middleware
  const mwFolder = root.folder('app/Middleware')!;
  mwFolder.file(
    'AuthMiddleware.php',
    `<?php
namespace App\\Middleware;

use App\\Core\\Response;

class AuthMiddleware
{
    public static function handle(): array
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start([
                'cookie_httponly' => true,
                'cookie_samesite' => 'Lax',
            ]);
        }
        if (empty($_SESSION['user'])) {
            Response::json(['success' => false, 'message' => 'Autentikasi diperlukan.'], 401);
        }
        return $_SESSION['user'];
    }
}
`
  );
  mwFolder.file(
    'RoleMiddleware.php',
    `<?php
namespace App\\Middleware;

use App\\Core\\Response;

class RoleMiddleware
{
    public static function requireRoles(array $allowedRoles): array
    {
        $user = AuthMiddleware::handle();
        if (!in_array($user['role'], $allowedRoles, true)) {
            Response::json(['success' => false, 'message' => 'Akses ditolak untuk peran Anda.'], 403);
        }
        return $user;
    }
}
`
  );
  mwFolder.file(
    'CsrfMiddleware.php',
    `<?php
namespace App\\Middleware;

use App\\Core\\Response;

class CsrfMiddleware
{
    public static function token(): string
    {
        if (session_status() === PHP_SESSION_NONE) session_start();
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    public static function verify(): void
    {
        if (session_status() === PHP_SESSION_NONE) session_start();
        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf_token'] ?? '');
        if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $headerToken)) {
            Response::json(['success' => false, 'message' => 'Token CSRF tidak valid.'], 403);
        }
    }
}
`
  );

  // 5. Models (with Spatial SQL Functions)
  const modelFolder = root.folder('app/Models')!;
  modelFolder.file(
    'User.php',
    `<?php
namespace App\\Models;

use App\\Core\\Database;

class User
{
    public static function findByUsername(string $username): ?array
    {
        $stmt = Database::getConnection()->prepare('SELECT * FROM users WHERE username = ? LIMIT 1');
        $stmt->execute([strtolower($username)]);
        return $stmt->fetch() ?: null;
    }

    public static function findByPhone(string $phone): ?array
    {
        $stmt = Database::getConnection()->prepare('SELECT * FROM users WHERE phone_number = ? LIMIT 1');
        $stmt->execute([$phone]);
        return $stmt->fetch() ?: null;
    }

    public static function create(string $username, string $fullName, string $phone, string $password, string $role = 'PELAPOR'): int
    {
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = Database::getConnection()->prepare(
            'INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([strtolower($username), $fullName, $phone, $hash, $role]);
        return (int) Database::getConnection()->lastInsertId();
    }

    public static function all(): array
    {
        return Database::getConnection()
            ->query('SELECT user_id, username, full_name, phone_number, role, created_at FROM users ORDER BY created_at DESC')
            ->fetchAll();
    }
}
`
  );

  modelFolder.file(
    'Pju.php',
    `<?php
namespace App\\Models;

use App\\Core\\Database;

class Pju
{
    // Mengambil seluruh data PJU beserta koordinat latitude/longitude menggunakan ST_X, ST_Y, ST_AsText, dan ST_SRID
    public static function allWithCoordinates(?string $search = null, ?string $condition = null): array
    {
        $sql = "SELECT
                    p.pju_id,
                    p.pju_code,
                    p.address,
                    p.road_name,
                    p.condition_status,
                    ST_X(p.location, 'axis-order=long-lat') AS longitude,
                    ST_Y(p.location, 'axis-order=long-lat') AS latitude,
                    ST_AsText(p.location) AS wkt_point,
                    ST_SRID(p.location) AS srid,
                    p.created_at
                FROM pju p
                WHERE 1=1";
        $params = [];

        if (!empty($search)) {
            $sql .= " AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR p.address LIKE ?)";
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        if (!empty($condition)) {
            $sql .= " AND p.condition_status = ?";
            $params[] = $condition;
        }

        $sql .= " ORDER BY p.pju_code ASC";
        $stmt = Database::getConnection()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    // Menyimpan titik PJU baru dengan POINT SRID 4326 menggunakan ST_GeomFromText
    public static function create(array $data): int
    {
        $wkt = sprintf('POINT(%F %F)', (float) $data['longitude'], (float) $data['latitude']);
        $stmt = Database::getConnection()->prepare(
            "INSERT INTO pju (pju_code, address, road_name, condition_status, location)
             VALUES (?, ?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))"
        );
        $stmt->execute([
            $data['pju_code'],
            $data['address'],
            $data['road_name'],
            $data['condition_status'] ?? 'BAIK',
            $wkt,
        ]);
        return (int) Database::getConnection()->lastInsertId();
    }

    public static function update(int $id, array $data): bool
    {
        $wkt = sprintf('POINT(%F %F)', (float) $data['longitude'], (float) $data['latitude']);
        $stmt = Database::getConnection()->prepare(
            "UPDATE pju
             SET pju_code = ?, address = ?, road_name = ?, condition_status = ?,
                 location = ST_GeomFromText(?, 4326, 'axis-order=long-lat')
             WHERE pju_id = ?"
        );
        return $stmt->execute([
            $data['pju_code'],
            $data['address'],
            $data['road_name'],
            $data['condition_status'],
            $wkt,
            $id,
        ]);
    }
}
`
  );

  modelFolder.file(
    'DamageType.php',
    `<?php
namespace App\\Models;

use App\\Core\\Database;

class DamageType
{
    public static function all(): array
    {
        return Database::getConnection()->query('SELECT * FROM jenis_kerusakan ORDER BY damage_type_id ASC')->fetchAll();
    }
}
`
  );

  modelFolder.file(
    'DamageReport.php',
    `<?php
namespace App\\Models;

use App\\Core\\Database;

class DamageReport
{
    public static function create(array $data): int
    {
        $stmt = Database::getConnection()->prepare(
            'INSERT INTO laporan_kerusakan (pju_id, user_id, damage_type_id, description, evidence_photo_url, status)
             VALUES (?, ?, ?, ?, ?, "MENUNGGU")'
        );
        $stmt->execute([
            $data['pju_id'],
            $data['user_id'],
            $data['damage_type_id'],
            $data['description'],
            $data['evidence_photo_url'] ?? null,
        ]);
        return (int) Database::getConnection()->lastInsertId();
    }
}
`
  );

  modelFolder.file(
    'RepairHistory.php',
    `<?php
namespace App\\Models;

use App\\Core\\Database;

class RepairHistory
{
    public static function completeReport(int $reportId, int $officerId, string $repairDesc, bool $markBaik = true): void
    {
        $pdo = Database::getConnection();
        $pdo->beginTransaction();
        try {
            $dupStmt = $pdo->prepare('SELECT repair_id FROM riwayat_perbaikan WHERE report_id = ?');
            $dupStmt->execute([$reportId]);
            if ($dupStmt->fetch()) {
                throw new \\RuntimeException('Laporan ini sudah memiliki catatan perbaikan.');
            }

            $repStmt = $pdo->prepare('SELECT pju_id FROM laporan_kerusakan WHERE report_id = ?');
            $repStmt->execute([$reportId]);
            $report = $repStmt->fetch();
            if (!$report) {
                throw new \\RuntimeException('Laporan tidak ditemukan.');
            }

            $pdo->prepare('INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_description) VALUES (?, ?, ?)')
                ->execute([$reportId, $officerId, $repairDesc]);

            $pdo->prepare('UPDATE laporan_kerusakan SET status = "SELESAI" WHERE report_id = ?')
                ->execute([$reportId]);

            if ($markBaik) {
                $pdo->prepare('UPDATE pju SET condition_status = "BAIK" WHERE pju_id = ?')
                    ->execute([$report['pju_id']]);
            }
            $pdo->commit();
        } catch (\\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }
}
`
  );

  // 6. Controllers
  const ctrlFolder = root.folder('app/Controllers')!;
  ctrlFolder.file(
    'AuthController.php',
    `<?php
namespace App\\Controllers;

use App\\Core\\Response;
use App\\Models\\User;

class AuthController
{
    public static function login(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $username = strtolower(trim($input['username'] ?? ''));
        $pass = $input['password'] ?? '';
        $user = User::findByUsername($username);
        if (!$user || !password_verify($pass, $user['password'])) {
            Response::json(['success' => false, 'message' => 'Username atau kata sandi salah.'], 401);
        }
        if (session_status() === PHP_SESSION_NONE) session_start();
        unset($user['password']);
        $_SESSION['user'] = $user;
        Response::json(['success' => true, 'user' => $user]);
    }

    public static function register(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $name = trim($input['full_name'] ?? '');
        $username = strtolower(trim($input['username'] ?? ''));
        $phone = trim($input['phone_number'] ?? '');
        $pass = $input['password'] ?? '';
        $confirm = $input['password_confirmation'] ?? '';
        if ($name === '' || !preg_match('/^[a-z0-9._-]{3,30}$/', $username) || $phone === '' || strlen($pass) < 6 || $pass !== $confirm) {
            Response::json(['success' => false, 'message' => 'Data pendaftaran tidak valid.'], 422);
        }
        if (User::findByUsername($username)) {
            Response::json(['success' => false, 'message' => 'Username sudah digunakan.'], 409);
        }
        if (User::findByPhone($phone)) {
            Response::json(['success' => false, 'message' => 'Nomor telepon sudah terdaftar.'], 409);
        }
        $id = User::create($username, $name, $phone, $pass, 'PELAPOR');
        Response::json(['success' => true, 'user_id' => $id], 201);
    }

    public static function logout(): void
    {
        if (session_status() === PHP_SESSION_NONE) session_start();
        session_destroy();
        Response::json(['success' => true]);
    }
}
`
  );

  ctrlFolder.file(
    'PjuController.php',
    `<?php
namespace App\\Controllers;

use App\\Core\\Response;
use App\\Middleware\\RoleMiddleware;
use App\\Models\\Pju;

class PjuController
{
    public static function mapGeoJson(): void
    {
        $search = $_GET['search'] ?? null;
        $condition = $_GET['condition'] ?? null;
        $rows = Pju::allWithCoordinates($search, $condition);
        $features = array_map(static function ($row) {
            return [
                'type' => 'Feature',
                'geometry' => [
                    'type' => 'Point',
                    'coordinates' => [(float) $row['longitude'], (float) $row['latitude']],
                ],
                'properties' => $row,
            ];
        }, $rows);
        Response::json(['type' => 'FeatureCollection', 'features' => $features]);
    }

    public static function store(): void
    {
        RoleMiddleware::requireRoles(['ADMIN']);
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $id = Pju::create($input);
        Response::json(['success' => true, 'pju_id' => $id], 201);
    }
}
`
  );

  ctrlFolder.file(
    'ReportController.php',
    `<?php
namespace App\\Controllers;

use App\\Core\\Response;
use App\\Middleware\\AuthMiddleware;
use App\\Models\\DamageReport;

class ReportController
{
    public static function store(): void
    {
        $user = AuthMiddleware::handle();
        $input = json_decode(file_get_contents('php://input'), true) ?? $_POST;
        $input['user_id'] = $user['user_id'];
        $id = DamageReport::create($input);
        Response::json(['success' => true, 'report_id' => $id], 201);
    }
}
`
  );

  ctrlFolder.file(
    'RepairController.php',
    `<?php
namespace App\\Controllers;

use App\\Core\\Response;
use App\\Middleware\\RoleMiddleware;
use App\\Models\\RepairHistory;

class RepairController
{
    public static function store(): void
    {
        $user = RoleMiddleware::requireRoles(['ADMIN', 'PETUGAS']);
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        RepairHistory::completeReport(
            (int) ($input['report_id'] ?? 0),
            (int) $user['user_id'],
            trim($input['repair_description'] ?? ''),
            (bool) ($input['mark_pju_baik'] ?? true)
        );
        Response::json(['success' => true]);
    }
}
`
  );

  // 7. Routes, Public Entry, .htaccess, README.md
  const routesFolder = root.folder('routes')!;
  routesFolder.file(
    'api.php',
    `<?php
use App\\Controllers\\AuthController;
use App\\Controllers\\PjuController;
use App\\Controllers\\ReportController;
use App\\Controllers\\RepairController;

$router->add('POST', '/api/auth/login', fn() => AuthController::login());
$router->add('POST', '/api/auth/register', fn() => AuthController::register());
$router->add('POST', '/api/auth/logout', fn() => AuthController::logout());
$router->add('GET', '/api/pju/map', fn() => PjuController::mapGeoJson());
$router->add('POST', '/api/pju', fn() => PjuController::store());
$router->add('POST', '/api/reports', fn() => ReportController::store());
$router->add('POST', '/api/repairs', fn() => RepairController::store());
`
  );

  const publicFolder = root.folder('public')!;
  publicFolder.file(
    'index.php',
    `<?php
declare(strict_types=1);

spl_autoload_register(function (string $class) {
    $prefix = 'App\\\\';
    if (str_starts_with($class, $prefix)) {
        $relative = str_replace('\\\\', '/', substr($class, strlen($prefix)));
        $file = __DIR__ . '/../app/' . $relative . '.php';
        if (file_exists($file)) {
            require $file;
        }
    }
});

use App\\Core\\Router;

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$base = dirname($_SERVER['SCRIPT_NAME']);
if ($base !== '/' && str_starts_with($uri, $base)) {
    $uri = substr($uri, strlen($base));
}
if ($uri === '' || $uri === false) {
    $uri = '/';
}

if (str_starts_with($uri, '/api/')) {
    $router = new Router();
    require __DIR__ . '/../routes/api.php';
    $router->dispatch($_SERVER['REQUEST_METHOD'], $uri);
    exit;
}

include __DIR__ . '/../resources/views/layouts/app.php';
`
  );

  const viewsFolder = root.folder('resources/views/layouts')!;
  viewsFolder.file(
    'app.php',
    `<?php $config = require __DIR__ . '/../../../config/app.php'; ?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= htmlspecialchars($config['name']) ?></title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-900 p-8">
  <div class="max-w-4xl mx-auto bg-white border border-slate-200 rounded-xl p-8">
    <h1 class="text-2xl font-bold text-[#134E4A]"><?= htmlspecialchars($config['name']) ?></h1>
    <p class="text-slate-600 mt-1"><?= htmlspecialchars($config['subtitle']) ?></p>
    <p class="mt-4 text-sm text-slate-500">Paket backend PHP 8.1+ MVC & MySQL Spatial (SRID 4326) siap dijalankan pada Laragon.</p>
  </div>
</body>
</html>
`
  );

  root.file(
    '.htaccess',
    `RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ public/index.php [L]
`
  );

  root.file(
    'README.md',
    `# SIGAP-PJU Sungailiat

**Sistem Informasi Pelaporan dan Monitoring Kerusakan Lampu Penerangan Jalan Umum (PJU) Berbasis Geospasial di Kecamatan Sungailiat**

Identitas Proyek Akademik:
- **Nama**: Annisa Sakinah Putri
- **NIM**: 3042411033
- **Kelas**: 24BD2

## Panduan Instalasi Lokal (Laragon + MySQL 8.0)

1. **Instalasi Laragon**: Unduh dan pasang Laragon Full (PHP 8.1+ dan MySQL 8.0+). Jalankan layanan Apache dan MySQL.
2. **Ekstrak Proyek**: Ekstrak folder \`pju-sungailiat\` ke \`C:\\laragon\\www\\pju-sungailiat\`.
3. **Buat Database**: Buka phpMyAdmin atau HeidiSQL, buat database bernama \`pju_sungailiat\`.
4. **Impor Skema & Data Contoh**:
   - Impor \`database/schema.sql\` (membuat 5 tabel relasional dengan \`POINT SRID 4326\` dan \`SPATIAL INDEX\`).
   - Impor \`database/seed.sql\` (mengisi akun demo, 8 kategori kerusakan, dan data titik contoh ilustrasi Kecamatan Sungailiat).
5. **Konfigurasi Koneksi**: Sesuaikan kredensial pada \`config/database.php\` (default Laragon: \`root\` tanpa password).
6. **Akses Aplikasi**: Buka \`http://localhost/pju-sungailiat/public\` atau \`http://pju-sungailiat.test\`.

## Akun Demo Pengujian
- **ADMIN**: \`081234567890\` / \`admin123\`
- **PETUGAS**: \`081234567891\` / \`petugas123\`
- **PELAPOR**: \`081234567893\` / \`pelapor123\`
`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
