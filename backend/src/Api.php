<?php
declare(strict_types=1);

namespace Sigap;

use PDO;
use RuntimeException;
use Throwable;
use function Vinsaj9\Crypto\Scrypt\scrypt;

final class Api
{
    private PDO $db;
    private string $root;

    public function __construct(PDO $db, string $root)
    {
        $this->db = $db;
        $this->root = $root;
    }

    public function dispatch(string $method, string $path): never
    {
        $path = '/' . trim($path, '/');
        if ($path === '//') {
            $path = '/';
        }

        if ($method === 'GET' && $path === '/api/public/summary') {
            $this->publicSummary();
        }
        if ($method === 'GET' && $path === '/api/public/reports') {
            $this->publicReports();
        }
        if ($method === 'GET' && $path === '/api/pju/map') {
            $this->pjuMap();
        }
        if ($method === 'POST' && $path === '/api/auth/register') {
            $this->register();
        }
        if ($method === 'POST' && $path === '/api/auth/login') {
            $this->login();
        }
        if ($method === 'POST' && $path === '/api/auth/logout') {
            $this->logout();
        }
        if ($method === 'GET' && $path === '/api/auth/profile') {
            $this->profile();
        }
        if ($method === 'PUT' && $path === '/api/auth/profile') {
            $this->updateProfile();
        }
        if ($method === 'GET' && $path === '/api/users') {
            $this->listUsers();
        }
        if ($method === 'POST' && $path === '/api/users') {
            $this->createUser();
        }
        if (preg_match('#^/api/users/(\d+)$#', $path, $match)) {
            $this->userById($method, (int) $match[1]);
        }
        if ($method === 'GET' && $path === '/api/pju') {
            $this->listPju();
        }
        if ($method === 'POST' && $path === '/api/pju') {
            $this->createPju();
        }
        if (preg_match('#^/api/pju/(\d+)$#', $path, $match)) {
            $this->pjuById($method, (int) $match[1]);
        }
        if ($method === 'GET' && $path === '/api/damage-types') {
            $this->listDamageTypes();
        }
        if ($method === 'POST' && $path === '/api/damage-types') {
            $this->createDamageType();
        }
        if (preg_match('#^/api/damage-types/(\d+)$#', $path, $match)) {
            $this->damageTypeById($method, (int) $match[1]);
        }
        if ($method === 'GET' && $path === '/api/reports/my-reports') {
            $this->myReports();
        }
        if ($method === 'GET' && $path === '/api/reports') {
            $this->listReports();
        }
        if ($method === 'POST' && $path === '/api/reports') {
            $this->createReport();
        }
        if (preg_match('#^/api/reports/(\d+)/withdraw$#', $path, $match)) {
            $this->withdrawReport($method, (int) $match[1]);
        }
        if (preg_match('#^/api/reports/(\d+)/assign$#', $path, $match)) {
            $this->assignReport($method, (int) $match[1]);
        }
        if (preg_match('#^/api/reports/(\d+)/status$#', $path, $match)) {
            $this->updateReportStatus($method, (int) $match[1]);
        }
        if (preg_match('#^/api/reports/(\d+)$#', $path, $match)) {
            $this->reportById($method, (int) $match[1]);
        }
        if ($method === 'GET' && $path === '/api/repairs') {
            $this->listRepairs();
        }
        if ($method === 'POST' && $path === '/api/repairs') {
            $this->createRepair();
        }
        if (preg_match('#^/api/repairs/(\d+)$#', $path, $match)) {
            $this->repairById($method, (int) $match[1]);
        }
        if ($method === 'GET' && $path === '/api/dashboard/admin') {
            $this->adminDashboard();
        }
        if ($method === 'GET' && $path === '/api/dashboard/officer') {
            $this->officerDashboard();
        }
        if ($method === 'GET' && $path === '/api/dashboard/reporter') {
            $this->reporterDashboard();
        }
        if ($method === 'GET' && $path === '/api/dashboard/statistics') {
            $this->statistics();
        }
        if ($method === 'GET' && $path === '/api/export/php-laragon') {
            $this->exportPackage();
        }

        $this->json(['success' => false, 'message' => 'Endpoint API tidak ditemukan.'], 404);
    }

    private function publicSummary(): never
    {
        $metrics = [];
        $metrics['total_pju'] = $this->count('pju');
        $metrics['pju_baik'] = $this->count('pju', "condition_status = 'BAIK'");
        $metrics['pju_rusak'] = $this->count('pju', "condition_status = 'RUSAK'");
        $metrics['pju_dalam_perbaikan'] = $this->count('pju', "condition_status = 'DALAM_PERBAIKAN'");
        $metrics['laporan_menunggu'] = $this->count('laporan_kerusakan', "status = 'MENUNGGU'");
        $metrics['laporan_diproses'] = $this->count('laporan_kerusakan', "status = 'DIPROSES'");
        $metrics['laporan_selesai'] = $this->count('laporan_kerusakan', "status = 'SELESAI'");
        $metrics['total_laporan'] = $metrics['laporan_menunggu'] + $metrics['laporan_diproses'] + $metrics['laporan_selesai'];
        $this->json(['success' => true, 'data' => $metrics]);
    }

    private function publicReports(): never
    {
        $sql = $this->reportSelect() . " WHERE lr.status NOT IN ('DITARIK', 'DITOLAK')";
        $params = [];
        $status = $this->queryText('status');
        $search = $this->queryText('search');
        if (in_array($status, ['MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK'], true)) {
            $sql .= ' AND lr.status = ?';
            $params[] = $status;
        }
        if ($search !== '') {
            $sql .= ' AND (CAST(lr.report_id AS CHAR) LIKE ? OR p.pju_code LIKE ? OR p.road_name LIKE ? OR jk.damage_name LIKE ?)';
            array_push($params, ...array_fill(0, 4, '%' . $search . '%'));
        }
        $sql .= ' ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 30';
        $this->json(['success' => true, 'data' => $this->all($sql, $params)]);
    }

    private function pjuMap(): never
    {
        $sql = "SELECT p.pju_id, p.pju_code, p.address, p.road_name, p.condition_status,
                       ST_Latitude(p.location) AS latitude, ST_Longitude(p.location) AS longitude,
                       p.is_demo_sample, p.created_at,
                       (SELECT CONCAT(lr.description, ' (', lr.status, ')')
                          FROM laporan_kerusakan lr WHERE lr.pju_id = p.pju_id AND lr.status <> 'DITARIK'
                          ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 1) AS latest_report,
                       (SELECT lr.report_date FROM laporan_kerusakan lr WHERE lr.pju_id = p.pju_id AND lr.status <> 'DITARIK'
                          ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 1) AS latest_report_date
                FROM pju p WHERE 1=1";
        $params = [];
        $search = $this->queryText('search');
        $condition = $this->queryText('condition');
        if ($search !== '') {
            $sql .= ' AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR p.address LIKE ?)';
            array_push($params, ...array_fill(0, 3, '%' . $search . '%'));
        }
        if (in_array($condition, ['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'], true)) {
            $sql .= ' AND p.condition_status = ?';
            $params[] = $condition;
        }
        $sql .= ' ORDER BY p.pju_code ASC';
        $features = [];
        foreach ($this->all($sql, $params) as $row) {
            $latitude = (float) $row['latitude'];
            $longitude = (float) $row['longitude'];
            unset($row['latitude'], $row['longitude']);
            $row['latitude'] = $latitude;
            $row['longitude'] = $longitude;
            $row['is_demo_sample'] = (bool) $row['is_demo_sample'];
            $features[] = [
                'type' => 'Feature',
                'geometry' => ['type' => 'Point', 'coordinates' => [$longitude, $latitude]],
                'properties' => $this->normalize($row),
            ];
        }
        $this->json(['type' => 'FeatureCollection', 'features' => $features]);
    }

    private function register(): never
    {
        $body = $this->body();
        $name = $this->text($body['full_name'] ?? null);
        $username = $this->username($body['username'] ?? null);
        $phone = $this->text($body['phone_number'] ?? null);
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';
        $confirmation = is_string($body['password_confirmation'] ?? null) ? $body['password_confirmation'] : '';
        if (strlen($name) < 3) {
            $this->error('Nama lengkap minimal 3 karakter.', 422);
        }
        if (!preg_match('/^[0-9+\-\s]{8,15}$/', $phone)) {
            $this->error('Format nomor telepon tidak valid (8-15 digit).', 422);
        }
        if ($this->one('SELECT user_id FROM users WHERE username = ?', [$username])) {
            $this->error('Username sudah digunakan.', 409);
        }
        if (strlen($password) < 6) {
            $this->error('Kata sandi minimal 6 karakter.', 422);
        }
        if ($password !== $confirmation) {
            $this->error('Konfirmasi kata sandi tidak cocok.', 422);
        }
        if ($this->one('SELECT user_id FROM users WHERE phone_number = ?', [$phone])) {
            $this->error('Nomor telepon sudah terdaftar.', 409);
        }
        $this->run(
            'INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)',
            [$username, $name, $phone, password_hash($password, PASSWORD_DEFAULT), 'PELAPOR']
        );
        $id = (int) $this->db->lastInsertId();
        $token = $this->startSession($id);
        $user = $this->one('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?', [$id]);
        $this->json(['success' => true, 'user' => $user, 'token' => $token], 201);
    }

    private function login(): never
    {
        $body = $this->body();
        $username = strtolower($this->text($body['username'] ?? null));
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';
        if ($username === '' || $password === '') {
            $this->error('Username dan kata sandi wajib diisi.', 422);
        }
        $user = $this->one('SELECT * FROM users WHERE username = ?', [$username]);
        if (!$user || !$this->verifyPassword($password, (string) $user['password'])) {
            $this->error('Username atau kata sandi salah.', 401);
        }
        if (str_contains((string) $user['password'], ':')) {
            $this->run('UPDATE users SET password = ? WHERE user_id = ?', [password_hash($password, PASSWORD_DEFAULT), $user['user_id']]);
        }
        $token = $this->startSession((int) $user['user_id']);
        unset($user['password']);
        $this->json(['success' => true, 'token' => $token, 'user' => $this->normalize($user)]);
    }

    private function logout(): never
    {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        $this->json(['success' => true, 'message' => 'Berhasil keluar dari sistem.']);
    }

    private function profile(): never
    {
        $user = $this->requireUser();
        $this->json(['success' => true, 'user' => $user]);
    }

    private function updateProfile(): never
    {
        $user = $this->requireUser();
        $body = $this->body();
        $name = $this->text($body['full_name'] ?? null);
        $phone = $this->text($body['phone_number'] ?? null);
        $newPassword = is_string($body['new_password'] ?? null) ? $body['new_password'] : '';
        if (strlen($name) < 3 || !preg_match('/^[0-9+\-\s]{8,15}$/', $phone)) {
            $this->error('Nama atau nomor telepon tidak valid.', 422);
        }
        if ($this->one('SELECT user_id FROM users WHERE phone_number = ? AND user_id <> ?', [$phone, $user['user_id']])) {
            $this->error('Nomor telepon sudah digunakan akun lain.', 409);
        }
        if ($newPassword !== '' && strlen($newPassword) < 6) {
            $this->error('Kata sandi baru minimal 6 karakter.', 422);
        }
        if ($newPassword !== '') {
            $this->run('UPDATE users SET full_name = ?, phone_number = ?, password = ? WHERE user_id = ?', [
                $name, $phone, password_hash($newPassword, PASSWORD_DEFAULT), $user['user_id'],
            ]);
        } else {
            $this->run('UPDATE users SET full_name = ?, phone_number = ? WHERE user_id = ?', [$name, $phone, $user['user_id']]);
        }
        $this->json(['success' => true, 'user' => $this->userRecord((int) $user['user_id'])]);
    }

    private function listUsers(): never
    {
        $this->requireRole(['ADMIN']);
        $sql = 'SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE 1=1';
        $params = [];
        $role = $this->queryText('role');
        $search = $this->queryText('search');
        if (in_array($role, ['ADMIN', 'PETUGAS', 'PELAPOR'], true)) {
            $sql .= ' AND role = ?';
            $params[] = $role;
        }
        if ($search !== '') {
            $sql .= ' AND (username LIKE ? OR full_name LIKE ? OR phone_number LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like);
        }
        $sql .= ' ORDER BY created_at DESC, user_id DESC';
        $this->json(['success' => true, 'data' => $this->all($sql, $params)]);
    }

    private function createUser(): never
    {
        $this->requireRole(['ADMIN']);
        $body = $this->body();
        $name = $this->text($body['full_name'] ?? null);
        $username = $this->username($body['username'] ?? null);
        $phone = $this->text($body['phone_number'] ?? null);
        $password = is_string($body['password'] ?? null) ? $body['password'] : '';
        $role = $this->text($body['role'] ?? null);
        if (strlen($name) < 3 || !preg_match('/^[0-9+\-\s]{8,15}$/', $phone)) {
            $this->error('Nama lengkap atau nomor telepon tidak valid.', 422);
        }
        if (strlen($password) < 6) {
            $this->error('Kata sandi minimal 6 karakter.', 422);
        }
        if (!in_array($role, ['ADMIN', 'PETUGAS', 'PELAPOR'], true)) {
            $this->error('Peran pengguna tidak valid.', 422);
        }
        if ($this->one('SELECT user_id FROM users WHERE phone_number = ?', [$phone])) {
            $this->error('Nomor telepon sudah terdaftar.', 409);
        }
        if ($this->one('SELECT user_id FROM users WHERE username = ?', [$username])) {
            $this->error('Username sudah digunakan.', 409);
        }
        $this->run('INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)', [
            $username, $name, $phone, password_hash($password, PASSWORD_DEFAULT), $role,
        ]);
        $this->json(['success' => true, 'data' => $this->userRecord((int) $this->db->lastInsertId())], 201);
    }

    private function userById(string $method, int $id): never
    {
        $this->requireRole(['ADMIN']);
        if ($method === 'GET') {
            $user = $this->userRecord($id);
            if (!$user) {
                $this->error('Pengguna tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'data' => $user]);
        }
        if ($method === 'PUT') {
            $body = $this->body();
            $existing = $this->userRecord($id);
            if (!$existing) {
                $this->error('Pengguna tidak ditemukan.', 404);
            }
            $name = $this->text($body['full_name'] ?? null);
            $username = $this->username($body['username'] ?? null);
            $phone = $this->text($body['phone_number'] ?? null);
            $role = $this->text($body['role'] ?? null);
            $password = is_string($body['password'] ?? null) ? $body['password'] : '';
            if (strlen($name) < 3 || !preg_match('/^[0-9+\-\s]{8,15}$/', $phone)) {
                $this->error('Nama lengkap atau nomor telepon tidak valid.', 422);
            }
            if (!in_array($role, ['ADMIN', 'PETUGAS', 'PELAPOR'], true)) {
                $this->error('Peran pengguna tidak valid.', 422);
            }
            if ($this->one('SELECT user_id FROM users WHERE phone_number = ? AND user_id <> ?', [$phone, $id])) {
                $this->error('Nomor telepon sudah dipakai akun lain.', 409);
            }
            if ($this->one('SELECT user_id FROM users WHERE username = ? AND user_id <> ?', [$username, $id])) {
                $this->error('Username sudah digunakan akun lain.', 409);
            }
            if (
                $this->isDemoUsername((string) $existing['username'], (string) $existing['role'])
                && ($username !== $existing['username'] || $role !== $existing['role'])
            ) {
                $this->error('Username dan peran akun demo tidak dapat diubah.', 422);
            }
            if ($password !== '' && strlen($password) < 6) {
                $this->error('Kata sandi minimal 6 karakter.', 422);
            }
            if ($password !== '') {
                $this->run('UPDATE users SET username=?, full_name=?, phone_number=?, role=?, password=? WHERE user_id=?', [
                    $username, $name, $phone, $role, password_hash($password, PASSWORD_DEFAULT), $id,
                ]);
            } else {
                $this->run('UPDATE users SET username=?, full_name=?, phone_number=?, role=? WHERE user_id=?', [$username, $name, $phone, $role, $id]);
            }
            $this->json(['success' => true, 'data' => $this->userRecord($id)]);
        }
        if ($method === 'DELETE') {
            $user = $this->requireUser();
            if ($id === (int) $user['user_id']) {
                $this->error('Tidak dapat menghapus akun Anda sendiri yang sedang aktif.', 400);
            }
            try {
                $statement = $this->run('DELETE FROM users WHERE user_id = ?', [$id]);
            } catch (Throwable $e) {
                $this->error('Pengguna tidak dapat dihapus karena masih memiliki catatan riwayat perbaikan.', 409);
            }
            if ($statement->rowCount() === 0) {
                $this->error('Pengguna tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'message' => 'Pengguna berhasil dihapus.']);
        }
        $this->methodNotAllowed();
    }

    private function listPju(): never
    {
        $this->requireUser();
        $sql = $this->pjuSelect() . ' WHERE 1=1';
        $params = [];
        $search = $this->queryText('search');
        $road = $this->queryText('road_name');
        $condition = $this->queryText('condition_status');
        if ($search !== '') {
            $sql .= ' AND (pju_code LIKE ? OR road_name LIKE ? OR address LIKE ?)';
            array_push($params, ...array_fill(0, 3, '%' . $search . '%'));
        }
        if ($road !== '') {
            $sql .= ' AND road_name = ?';
            $params[] = $road;
        }
        if (in_array($condition, ['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'], true)) {
            $sql .= ' AND condition_status = ?';
            $params[] = $condition;
        }
        $sql .= ' ORDER BY pju_code ASC';
        $this->json(['success' => true, 'data' => $this->all($sql, $params)]);
    }

    private function createPju(): never
    {
        $this->requireRole(['ADMIN']);
        $body = $this->body();
        $input = $this->validPjuInput($body, false);
        if ($this->one('SELECT pju_id FROM pju WHERE pju_code = ?', [$input['pju_code']])) {
            $this->error("Kode PJU {$input['pju_code']} sudah terdaftar.", 409);
        }
        $this->run(
            "INSERT INTO pju (pju_code,address,road_name,condition_status,location,is_demo_sample)
             VALUES (?,?,?,?,ST_GeomFromText(?,4326,'axis-order=long-lat'),0)",
            [$input['pju_code'], $input['address'], $input['road_name'], $input['condition_status'], $input['wkt']]
        );
        $this->json(['success' => true, 'data' => $this->pjuRecord((int) $this->db->lastInsertId())], 201);
    }

    private function pjuById(string $method, int $id): never
    {
        $this->requireUser();
        if ($method === 'GET') {
            $row = $this->pjuRecord($id);
            if (!$row) {
                $this->error('Data PJU tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'data' => $row]);
        }
        $this->requireRole(['ADMIN']);
        if ($method === 'PUT') {
            if (!$this->pjuRecord($id)) {
                $this->error('Data PJU tidak ditemukan.', 404);
            }
            $input = $this->validPjuInput($this->body(), true);
            if ($this->one('SELECT pju_id FROM pju WHERE pju_code = ? AND pju_id <> ?', [$input['pju_code'], $id])) {
                $this->error("Kode PJU {$input['pju_code']} sudah digunakan.", 409);
            }
            $this->run(
                "UPDATE pju SET pju_code=?,address=?,road_name=?,condition_status=?,
                 location=ST_GeomFromText(?,4326,'axis-order=long-lat') WHERE pju_id=?",
                [$input['pju_code'], $input['address'], $input['road_name'], $input['condition_status'], $input['wkt'], $id]
            );
            $this->json(['success' => true, 'data' => $this->pjuRecord($id)]);
        }
        if ($method === 'DELETE') {
            $statement = $this->run('DELETE FROM pju WHERE pju_id=?', [$id]);
            if ($statement->rowCount() === 0) {
                $this->error('Data PJU tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'message' => 'Data PJU berhasil dihapus.']);
        }
        $this->methodNotAllowed();
    }

    private function listDamageTypes(): never
    {
        $this->json(['success' => true, 'data' => $this->all('SELECT * FROM jenis_kerusakan ORDER BY damage_type_id')]);
    }

    private function createDamageType(): never
    {
        $this->requireRole(['ADMIN']);
        $body = $this->body();
        $name = $this->text($body['damage_name'] ?? null);
        $description = $this->text($body['description'] ?? null);
        if (strlen($name) < 3) {
            $this->error('Nama kategori kerusakan minimal 3 karakter.', 422);
        }
        $this->run('INSERT INTO jenis_kerusakan (damage_name, description) VALUES (?, ?)', [$name, $description]);
        $id = (int) $this->db->lastInsertId();
        $this->json(['success' => true, 'data' => $this->one('SELECT * FROM jenis_kerusakan WHERE damage_type_id=?', [$id])], 201);
    }

    private function damageTypeById(string $method, int $id): never
    {
        $this->requireRole(['ADMIN']);
        if ($method === 'PUT') {
            $body = $this->body();
            $name = $this->text($body['damage_name'] ?? null);
            $description = $this->text($body['description'] ?? null);
            if (strlen($name) < 3) {
                $this->error('Nama kategori kerusakan minimal 3 karakter.', 422);
            }
            $statement = $this->run('UPDATE jenis_kerusakan SET damage_name=?, description=? WHERE damage_type_id=?', [$name, $description, $id]);
            if ($statement->rowCount() === 0 && !$this->one('SELECT damage_type_id FROM jenis_kerusakan WHERE damage_type_id=?', [$id])) {
                $this->error('Kategori kerusakan tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'data' => $this->one('SELECT * FROM jenis_kerusakan WHERE damage_type_id=?', [$id])]);
        }
        if ($method === 'DELETE') {
            try {
                $statement = $this->run('DELETE FROM jenis_kerusakan WHERE damage_type_id=?', [$id]);
            } catch (Throwable $e) {
                $this->error('Kategori tidak dapat dihapus karena sedang digunakan pada laporan kerusakan.', 409);
            }
            if ($statement->rowCount() === 0) {
                $this->error('Kategori kerusakan tidak ditemukan.', 404);
            }
            $this->json(['success' => true, 'message' => 'Kategori kerusakan berhasil dihapus.']);
        }
        $this->methodNotAllowed();
    }

    private function myReports(): never
    {
        $user = $this->requireRole(['PELAPOR']);
        $this->json([
            'success' => true,
            'data' => $this->all($this->reportSelect() . ' WHERE lr.user_id=? ORDER BY lr.report_date DESC,lr.report_id DESC', [$user['user_id']]),
        ]);
    }

    private function listReports(): never
    {
        $user = $this->requireRole(['ADMIN', 'PETUGAS']);
        $sql = $this->reportSelect() . ' WHERE 1=1';
        $params = [];
        if ($user['role'] === 'PETUGAS') {
            $sql .= " AND (lr.assigned_officer_id=? OR lr.status='DITARIK')";
            $params[] = $user['user_id'];
        }
        $search = $this->queryText('search');
        $status = $this->queryText('status');
        $damageTypeId = (int) ($this->queryText('damage_type_id') ?: 0);
        $date = $this->queryText('date');
        if ($search !== '') {
            $sql .= ' AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR u.full_name LIKE ? OR lr.description LIKE ? OR lr.withdrawal_reason LIKE ? OR lr.withdrawn_by_name LIKE ?)';
            array_push($params, ...array_fill(0, 6, '%' . $search . '%'));
        }
        if (in_array($status, ['MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK'], true)) {
            $sql .= ' AND lr.status=?';
            $params[] = $status;
        }
        if ($damageTypeId > 0) {
            $sql .= ' AND lr.damage_type_id=?';
            $params[] = $damageTypeId;
        }
        if ($date !== '') {
            $sql .= ' AND DATE(lr.report_date)=DATE(?)';
            $params[] = $date;
        }
        $sql .= ' ORDER BY lr.report_date DESC,lr.report_id DESC';
        $this->json(['success' => true, 'data' => $this->all($sql, $params)]);
    }

    private function reportById(string $method, int $id): never
    {
        if ($method !== 'GET') {
            $this->methodNotAllowed();
        }
        $user = $this->requireUser();
        $row = $this->one($this->reportSelect() . ' WHERE lr.report_id=?', [$id]);
        if (!$row) {
            $this->error('Laporan tidak ditemukan.', 404);
        }
        if ($user['role'] === 'PELAPOR' && (int) $row['user_id'] !== (int) $user['user_id']) {
            $this->error('Anda tidak berhak melihat laporan pengguna lain.', 403);
        }
        if (
            $user['role'] === 'PETUGAS'
            && (int) $row['assigned_officer_id'] !== (int) $user['user_id']
            && $row['status'] !== 'DITARIK'
        ) {
            $this->error('Laporan ini tidak ditugaskan kepada Anda.', 403);
        }
        $this->json(['success' => true, 'data' => $row]);
    }

    private function createReport(): never
    {
        $user = $this->requireRole(['PELAPOR']);
        $body = $_POST;
        $pjuId = (int) ($body['pju_id'] ?? 0);
        $damageTypeId = (int) ($body['damage_type_id'] ?? 0);
        $description = $this->text($body['description'] ?? null);
        if ($pjuId < 1 || $damageTypeId < 1 || strlen($description) < 10) {
            $this->error('Pilih titik PJU, kategori kerusakan, dan isi deskripsi minimal 10 karakter.', 422);
        }
        $pju = $this->one('SELECT pju_id,condition_status FROM pju WHERE pju_id=?', [$pjuId]);
        if (!$pju) {
            $this->error('Titik PJU tidak ditemukan.', 404);
        }
        if (!$this->one('SELECT damage_type_id FROM jenis_kerusakan WHERE damage_type_id=?', [$damageTypeId])) {
            $this->error('Kategori kerusakan tidak ditemukan.', 404);
        }
        $photoUrl = $this->saveEvidencePhoto();
        try {
            $this->db->beginTransaction();
            $this->run("INSERT INTO laporan_kerusakan (pju_id,user_id,damage_type_id,description,evidence_photo_url,status)
                        VALUES (?,?,?,?,?,'MENUNGGU')", [$pjuId, $user['user_id'], $damageTypeId, $description, $photoUrl]);
            $reportId = (int) $this->db->lastInsertId();
            if ($pju['condition_status'] === 'BAIK') {
                $this->run("UPDATE pju SET condition_status='RUSAK' WHERE pju_id=?", [$pjuId]);
            }
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
        $this->json([
            'success' => true,
            'message' => 'Laporan kerusakan berhasil dikirim dengan status MENUNGGU.',
            'data' => $this->one($this->reportSelect() . ' WHERE lr.report_id=?', [$reportId]),
        ], 201);
    }

    private function withdrawReport(string $method, int $reportId): never
    {
        $user = $this->requireRole(['PELAPOR']);
        if ($method !== 'POST') {
            $this->methodNotAllowed();
        }

        $body = $this->body();
        $reason = $this->text($body['withdrawal_reason'] ?? null);
        if ($reason === '') {
            $this->error('Alasan penarikan wajib diisi.', 422);
        }

        $report = $this->one('SELECT report_id,user_id,status FROM laporan_kerusakan WHERE report_id=?', [$reportId]);
        if (!$report) {
            $this->error('Laporan tidak ditemukan.', 404);
        }
        if ((int) $report['user_id'] !== (int) $user['user_id']) {
            $this->error('Anda hanya dapat menarik laporan milik sendiri.', 403);
        }
        if ($report['status'] !== 'MENUNGGU') {
            $this->error('Hanya laporan berstatus MENUNGGU yang dapat ditarik.', 409);
        }

        $updated = $this->run(
            "UPDATE laporan_kerusakan
             SET status='DITARIK',withdrawal_reason=?,withdrawn_at=CURRENT_TIMESTAMP,
                 withdrawn_by=?,withdrawn_by_name=?
             WHERE report_id=? AND user_id=? AND status='MENUNGGU'",
            [$reason, $user['user_id'], $user['full_name'], $reportId, $user['user_id']]
        );
        if ($updated->rowCount() !== 1) {
            $this->error('Status laporan telah berubah. Muat ulang riwayat dan coba kembali.', 409);
        }

        $this->json([
            'success' => true,
            'message' => 'Laporan berhasil ditarik.',
            'data' => $this->one($this->reportSelect() . ' WHERE lr.report_id=?', [$reportId]),
        ]);
    }

    private function assignReport(string $method, int $reportId): never
    {
        $this->requireRole(['ADMIN']);
        if ($method !== 'PUT') {
            $this->methodNotAllowed();
        }
        $body = $this->body();
        $officerId = (int) ($body['officer_id'] ?? 0);
        $report = $this->one('SELECT report_id,pju_id,status FROM laporan_kerusakan WHERE report_id=?', [$reportId]);
        if (!$report) {
            $this->error('Laporan tidak ditemukan.', 404);
        }
        if ($report['status'] !== 'MENUNGGU') {
            $this->error('Hanya laporan berstatus MENUNGGU yang dapat ditugaskan.', 400);
        }
        $officer = $this->one("SELECT user_id,full_name FROM users WHERE user_id=? AND role='PETUGAS'", [$officerId]);
        if (!$officer) {
            $this->error('Petugas lapangan yang dipilih tidak valid.', 422);
        }
        $this->db->beginTransaction();
        try {
            $this->run("UPDATE laporan_kerusakan SET assigned_officer_id=?,status='DIPROSES' WHERE report_id=?", [$officerId, $reportId]);
            $this->run("UPDATE pju SET condition_status='DALAM_PERBAIKAN' WHERE pju_id=?", [$report['pju_id']]);
            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
        $this->json([
            'success' => true,
            'message' => 'Laporan ditugaskan kepada ' . $officer['full_name'] . ' dan berstatus DIPROSES.',
            'data' => $this->one($this->reportSelect() . ' WHERE lr.report_id=?', [$reportId]),
        ]);
    }

    private function updateReportStatus(string $method, int $reportId): never
    {
        $user = $this->requireRole(['ADMIN', 'PETUGAS']);
        if ($method !== 'PUT') {
            $this->methodNotAllowed();
        }
        $body = $this->body();
        $status = $this->text($body['status'] ?? null);
        $repairDescription = $this->text($body['repair_description'] ?? null);
        $officerInput = (int) ($body['officer_id'] ?? 0);
        $markPjuBaik = ($body['mark_pju_baik'] ?? true) !== false;
        if (!in_array($status, ['MENUNGGU', 'DIPROSES', 'SELESAI'], true)) {
            $this->error('Status laporan tidak valid.', 422);
        }
        $report = $this->one('SELECT report_id,pju_id,assigned_officer_id,status FROM laporan_kerusakan WHERE report_id=?', [$reportId]);
        if (!$report) {
            $this->error('Laporan tidak ditemukan.', 404);
        }
        if ($user['role'] === 'PETUGAS' && (int) $report['assigned_officer_id'] !== (int) $user['user_id']) {
            $this->error('Anda hanya dapat memperbarui laporan yang ditugaskan kepada Anda.', 403);
        }
        if ($report['status'] === 'SELESAI') {
            $this->error('Laporan yang sudah berstatus SELESAI tidak dapat diubah kembali untuk menjaga integritas riwayat.', 400);
        }
        if (in_array($report['status'], ['DITARIK', 'DITOLAK'], true)) {
            $this->error('Laporan yang ditarik atau ditolak tidak dapat diproses.', 400);
        }

        $this->db->beginTransaction();
        try {
            if ($status === 'DIPROSES') {
                $officerId = $user['role'] === 'PETUGAS'
                    ? (int) $user['user_id']
                    : ($officerInput ?: (int) $report['assigned_officer_id']);
                if ($officerId < 1 || !$this->one("SELECT user_id FROM users WHERE user_id=? AND role='PETUGAS'", [$officerId])) {
                    $this->db->rollBack();
                    $this->error('Penugasan petugas lapangan wajib dipilih saat mengubah status ke DIPROSES.', 422);
                }
                $this->run("UPDATE laporan_kerusakan SET status='DIPROSES',assigned_officer_id=? WHERE report_id=?", [$officerId, $reportId]);
                $this->run("UPDATE pju SET condition_status='DALAM_PERBAIKAN' WHERE pju_id=?", [$report['pju_id']]);
            } elseif ($status === 'SELESAI') {
                if (strlen($repairDescription) < 10) {
                    $this->db->rollBack();
                    $this->error('Deskripsi tindakan perbaikan minimal 10 karakter wajib diisi saat menyelesaikan laporan.', 422);
                }
                if ($this->one('SELECT repair_id FROM riwayat_perbaikan WHERE report_id=?', [$reportId])) {
                    $this->db->rollBack();
                    $this->error('Catatan perbaikan untuk laporan ini sudah tersimpan sebelumnya.', 409);
                }
                $handledBy = $user['role'] === 'PETUGAS'
                    ? (int) $user['user_id']
                    : ((int) $report['assigned_officer_id'] ?: ($officerInput ?: (int) $user['user_id']));
                $this->run('INSERT INTO riwayat_perbaikan (report_id,handled_by,repair_description) VALUES (?,?,?)', [$reportId, $handledBy, $repairDescription]);
                $this->run('UPDATE laporan_kerusakan SET status=?,assigned_officer_id=COALESCE(assigned_officer_id,?) WHERE report_id=?', [$status, $handledBy, $reportId]);
                if ($markPjuBaik) {
                    $this->run("UPDATE pju SET condition_status='BAIK' WHERE pju_id=?", [$report['pju_id']]);
                }
            } else {
                $this->run("UPDATE laporan_kerusakan SET status='MENUNGGU' WHERE report_id=?", [$reportId]);
                $this->run("UPDATE pju SET condition_status='RUSAK' WHERE pju_id=?", [$report['pju_id']]);
            }
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
        $this->json([
            'success' => true,
            'message' => "Status laporan diperbarui menjadi {$status}.",
            'data' => $this->one($this->reportSelect() . ' WHERE lr.report_id=?', [$reportId]),
        ]);
    }

    private function listRepairs(): never
    {
        $user = $this->requireRole(['ADMIN', 'PETUGAS']);
        $sql = $this->repairSelect() . ' WHERE 1=1';
        $params = [];
        $officerId = (int) ($this->queryText('officer_id') ?: 0);
        if ($user['role'] === 'PETUGAS') {
            $sql .= ' AND rp.handled_by=?';
            $params[] = $user['user_id'];
        } elseif ($officerId > 0) {
            $sql .= ' AND rp.handled_by=?';
            $params[] = $officerId;
        }
        $search = $this->queryText('search');
        $date = $this->queryText('date');
        if ($search !== '') {
            $sql .= ' AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR o.full_name LIKE ? OR rp.repair_description LIKE ?)';
            array_push($params, ...array_fill(0, 4, '%' . $search . '%'));
        }
        if ($date !== '') {
            $sql .= ' AND DATE(rp.repair_date)=DATE(?)';
            $params[] = $date;
        }
        $sql .= ' ORDER BY rp.repair_date DESC,rp.repair_id DESC';
        $this->json(['success' => true, 'data' => $this->all($sql, $params)]);
    }

    private function repairById(string $method, int $id): never
    {
        $user = $this->requireRole(['ADMIN', 'PETUGAS']);
        if ($method !== 'GET') {
            $this->methodNotAllowed();
        }
        $row = $this->one($this->repairSelect() . ' WHERE rp.repair_id=?', [$id]);
        if (!$row) {
            $this->error('Riwayat perbaikan tidak ditemukan.', 404);
        }
        if ($user['role'] === 'PETUGAS' && (int) $row['handled_by'] !== (int) $user['user_id']) {
            $this->error('Anda tidak berhak mengakses catatan petugas lain.', 403);
        }
        $this->json(['success' => true, 'data' => $row]);
    }

    private function createRepair(): never
    {
        $user = $this->requireRole(['ADMIN', 'PETUGAS']);
        $body = $this->body();
        $reportId = (int) ($body['report_id'] ?? 0);
        $pjuId = (int) ($body['pju_id'] ?? 0);
        $damageTypeId = (int) ($body['damage_type_id'] ?? 0);
        $damageDescription = $this->text($body['damage_description'] ?? null);
        $handlerInput = (int) ($body['handled_by'] ?? 0);
        $repairDescription = $this->text($body['repair_description'] ?? null);
        $markPjuBaik = ($body['mark_pju_baik'] ?? true) !== false;
        if (strlen($repairDescription) < 10) {
            $this->error('Deskripsi tindakan perbaikan minimal 10 karakter wajib diisi.', 422);
        }
        $this->db->beginTransaction();
        try {
            if ($reportId > 0) {
                $report = $this->one('SELECT report_id,pju_id,assigned_officer_id,status FROM laporan_kerusakan WHERE report_id=?', [$reportId]);
                if (!$report) {
                    $this->db->rollBack();
                    $this->error('Laporan tidak ditemukan.', 404);
                }
                if (in_array($report['status'], ['DITARIK', 'DITOLAK'], true)) {
                    $this->db->rollBack();
                    $this->error('Laporan yang ditarik atau ditolak tidak dapat diperbaiki.', 400);
                }
                if ($user['role'] === 'PETUGAS' && (int) $report['assigned_officer_id'] !== (int) $user['user_id']) {
                    $this->db->rollBack();
                    $this->error('Laporan ini bukan penugasan Anda.', 403);
                }
                if ($this->one('SELECT repair_id FROM riwayat_perbaikan WHERE report_id=?', [$reportId])) {
                    $this->db->rollBack();
                    $this->error('Riwayat perbaikan untuk laporan ini sudah tercatat.', 409);
                }
                $handlerId = (int) $user['user_id'];
                if ($user['role'] === 'ADMIN') {
                    if ($handlerInput > 0) {
                        if (!$this->one("SELECT user_id FROM users WHERE user_id=? AND role IN ('PETUGAS','ADMIN')", [$handlerInput])) {
                            $this->db->rollBack();
                            $this->error('Petugas pelaksana yang dipilih tidak valid.', 422);
                        }
                        $handlerId = $handlerInput;
                    } elseif (!empty($report['assigned_officer_id'])) {
                        $handlerId = (int) $report['assigned_officer_id'];
                    }
                }
                $this->run('INSERT INTO riwayat_perbaikan (report_id,handled_by,repair_description) VALUES (?,?,?)', [$reportId, $handlerId, $repairDescription]);
                $this->run("UPDATE laporan_kerusakan SET status='SELESAI',assigned_officer_id=COALESCE(assigned_officer_id,?) WHERE report_id=?", [$handlerId, $reportId]);
                if ($markPjuBaik) {
                    $this->run("UPDATE pju SET condition_status='BAIK' WHERE pju_id=?", [$report['pju_id']]);
                }
                $repairId = (int) $this->db->lastInsertId();
            } else {
                if ($user['role'] !== 'ADMIN') {
                    $this->db->rollBack();
                    $this->error('ID laporan wajib dipilih.', 422);
                }
                if ($pjuId < 1 || $damageTypeId < 1) {
                    $this->db->rollBack();
                    $this->error('Pilih titik PJU dan kategori penanganan/kerusakan terlebih dahulu.', 422);
                }
                if (!$this->one('SELECT pju_id FROM pju WHERE pju_id=?', [$pjuId])) {
                    $this->db->rollBack();
                    $this->error('Titik PJU tidak ditemukan.', 404);
                }
                $type = $this->one('SELECT damage_type_id,damage_name FROM jenis_kerusakan WHERE damage_type_id=?', [$damageTypeId]);
                if (!$type) {
                    $this->db->rollBack();
                    $this->error('Kategori kerusakan tidak ditemukan.', 404);
                }
                $handlerId = (int) $user['user_id'];
                if ($handlerInput > 0) {
                    if (!$this->one("SELECT user_id FROM users WHERE user_id=? AND role IN ('PETUGAS','ADMIN')", [$handlerInput])) {
                        $this->db->rollBack();
                        $this->error('Petugas pelaksana yang dipilih tidak valid.', 422);
                    }
                    $handlerId = $handlerInput;
                }
                $issue = strlen($damageDescription) >= 5 ? $damageDescription : 'Temuan pemeliharaan lapangan: ' . $type['damage_name'];
                $this->run("INSERT INTO laporan_kerusakan (pju_id,user_id,assigned_officer_id,damage_type_id,description,status)
                            VALUES (?,?,?,?,?,'SELESAI')", [$pjuId, $user['user_id'], $handlerId, $damageTypeId, $issue]);
                $newReportId = (int) $this->db->lastInsertId();
                $this->run('INSERT INTO riwayat_perbaikan (report_id,handled_by,repair_description) VALUES (?,?,?)', [$newReportId, $handlerId, $repairDescription]);
                $repairId = (int) $this->db->lastInsertId();
                if ($markPjuBaik) {
                    $this->run("UPDATE pju SET condition_status='BAIK' WHERE pju_id=?", [$pjuId]);
                }
            }
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
        $this->json([
            'success' => true,
            'message' => $reportId > 0 ? 'Perbaikan berhasil dicatat dan diselesaikan.' : 'Aktivitas perbaikan baru berhasil dicatat ke riwayat perbaikan.',
            'data' => $this->one($this->repairSelect() . ' WHERE rp.repair_id=?', [$repairId]),
        ], 201);
    }

    private function adminDashboard(): never
    {
        $this->requireRole(['ADMIN']);
        $metrics = [
            'total_pju' => $this->count('pju'),
            'pju_baik' => $this->count('pju', "condition_status='BAIK'"),
            'pju_rusak' => $this->count('pju', "condition_status='RUSAK'"),
            'pju_dalam_perbaikan' => $this->count('pju', "condition_status='DALAM_PERBAIKAN'"),
            'laporan_menunggu' => $this->count('laporan_kerusakan', "status='MENUNGGU'"),
            'laporan_diproses' => $this->count('laporan_kerusakan', "status='DIPROSES'"),
            'laporan_selesai' => $this->count('laporan_kerusakan', "status='SELESAI'"),
        ];
        $damage = $this->all(
            'SELECT jk.damage_name,COUNT(lr.report_id) AS total FROM jenis_kerusakan jk
             LEFT JOIN laporan_kerusakan lr ON lr.damage_type_id=jk.damage_type_id
             GROUP BY jk.damage_type_id,jk.damage_name ORDER BY total DESC,jk.damage_type_id ASC'
        );
        $monthly = $this->all(
            "SELECT DATE_FORMAT(report_date,'%Y-%m') AS month,COUNT(*) AS total
             FROM laporan_kerusakan GROUP BY DATE_FORMAT(report_date,'%Y-%m') ORDER BY month ASC"
        );
        $latest = $this->all($this->reportSelect() . ' ORDER BY lr.report_date DESC,lr.report_id DESC LIMIT 6');
        $this->json(['success' => true, 'data' => [
            'metrics' => $metrics,
            'charts' => [
                'damage_by_category' => $damage,
                'pju_by_condition' => [
                    ['label' => 'BAIK', 'total' => $metrics['pju_baik']],
                    ['label' => 'RUSAK', 'total' => $metrics['pju_rusak']],
                    ['label' => 'DALAM_PERBAIKAN', 'total' => $metrics['pju_dalam_perbaikan']],
                ],
                'monthly_reports' => $monthly,
            ],
            'latest_reports' => $latest,
        ]]);
    }

    private function officerDashboard(): never
    {
        $user = $this->requireRole(['PETUGAS']);
        $id = (int) $user['user_id'];
        $metrics = ['total_assigned' => $this->count('laporan_kerusakan', 'assigned_officer_id=?', [$id])];
        foreach (['MENUNGGU' => 'menunggu', 'DIPROSES' => 'diproses', 'SELESAI' => 'selesai'] as $status => $key) {
            $metrics[$key] = $this->count('laporan_kerusakan', 'assigned_officer_id=? AND status=?', [$id, $status]);
        }
        $this->json(['success' => true, 'data' => [
            'metrics' => $metrics,
            'assigned_reports' => $this->all($this->reportSelect() . " WHERE lr.assigned_officer_id=? OR lr.status='DITARIK' ORDER BY lr.report_date DESC,lr.report_id DESC", [$id]),
            'recent_repairs' => $this->all($this->repairSelect() . ' WHERE rp.handled_by=? ORDER BY rp.repair_date DESC LIMIT 5', [$id]),
        ]]);
    }

    private function reporterDashboard(): never
    {
        $user = $this->requireRole(['PELAPOR']);
        $id = (int) $user['user_id'];
        $metrics = ['total' => $this->count('laporan_kerusakan', 'user_id=?', [$id])];
        foreach (['MENUNGGU' => 'menunggu', 'DIPROSES' => 'diproses', 'SELESAI' => 'selesai'] as $status => $key) {
            $metrics[$key] = $this->count('laporan_kerusakan', 'user_id=? AND status=?', [$id, $status]);
        }
        $this->json(['success' => true, 'data' => [
            'metrics' => $metrics,
            'recent_reports' => $this->all($this->reportSelect() . ' WHERE lr.user_id=? ORDER BY lr.report_date DESC,lr.report_id DESC LIMIT 6', [$id]),
        ]]);
    }

    private function statistics(): never
    {
        $this->requireRole(['ADMIN']);
        $byRoad = $this->all(
            "SELECT p.road_name,COUNT(DISTINCT p.pju_id) AS total_pju,
                    SUM(CASE WHEN p.condition_status='BAIK' THEN 1 ELSE 0 END) AS pju_baik,
                    SUM(CASE WHEN p.condition_status='RUSAK' THEN 1 ELSE 0 END) AS pju_rusak,
                    SUM(CASE WHEN p.condition_status='DALAM_PERBAIKAN' THEN 1 ELSE 0 END) AS pju_perbaikan,
                    COUNT(DISTINCT lr.report_id) AS total_reports
             FROM pju p LEFT JOIN laporan_kerusakan lr ON lr.pju_id=p.pju_id
             GROUP BY p.road_name ORDER BY total_reports DESC,total_pju DESC"
        );
        $byOfficer = $this->all(
            "SELECT u.user_id,u.full_name,u.phone_number,COUNT(DISTINCT lr.report_id) AS assigned_count,
                    COUNT(DISTINCT rp.repair_id) AS completed_repairs
             FROM users u LEFT JOIN laporan_kerusakan lr ON lr.assigned_officer_id=u.user_id
             LEFT JOIN riwayat_perbaikan rp ON rp.handled_by=u.user_id
             WHERE u.role='PETUGAS' GROUP BY u.user_id,u.full_name,u.phone_number
             ORDER BY completed_repairs DESC"
        );
        $this->json(['success' => true, 'data' => ['by_road' => $byRoad, 'by_officer' => $byOfficer]]);
    }

    private function exportPackage(): never
    {
        $this->requireRole(['ADMIN']);
        $file = $this->root . '/backend/downloads/pju-sungailiat-php-laragon.zip';
        if (!is_file($file)) {
            $this->error('Paket ekspor belum dibuat pada build ini.', 503);
        }
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="pju-sungailiat-php-laragon.zip"');
        header('Content-Length: ' . filesize($file));
        readfile($file);
        exit;
    }

    private function userRecord(int $id): ?array
    {
        return $this->one('SELECT user_id,username,full_name,phone_number,role,created_at FROM users WHERE user_id=?', [$id]);
    }

    private function pjuRecord(int $id): ?array
    {
        $row = $this->one($this->pjuSelect() . ' WHERE pju_id=?', [$id]);
        if ($row) {
            $row['latitude'] = (float) $row['latitude'];
            $row['longitude'] = (float) $row['longitude'];
            $row['is_demo_sample'] = (bool) $row['is_demo_sample'];
        }
        return $row;
    }

    private function pjuSelect(): string
    {
        return 'SELECT pju_id,pju_code,address,road_name,condition_status,
                       ST_Latitude(location) AS latitude,ST_Longitude(location) AS longitude,
                       is_demo_sample,created_at FROM pju';
    }

    private function reportSelect(): string
    {
        return 'SELECT lr.report_id,lr.pju_id,lr.user_id,lr.assigned_officer_id,lr.damage_type_id,
                       lr.description,lr.evidence_photo_url,lr.report_date,lr.status,
                       lr.withdrawal_reason,lr.withdrawn_at,lr.withdrawn_by,lr.withdrawn_by_name,
                       p.pju_code,p.road_name,p.address AS pju_address,p.condition_status AS pju_condition,
                       ST_Latitude(p.location) AS latitude,ST_Longitude(p.location) AS longitude,
                       u.full_name AS reporter_name,u.phone_number AS reporter_phone,
                       o.full_name AS officer_name,o.phone_number AS officer_phone,jk.damage_name,
                       rp.repair_id,rp.repair_date,rp.repair_description
                FROM laporan_kerusakan lr
                JOIN pju p ON p.pju_id=lr.pju_id
                JOIN users u ON u.user_id=lr.user_id
                LEFT JOIN users o ON o.user_id=lr.assigned_officer_id
                JOIN jenis_kerusakan jk ON jk.damage_type_id=lr.damage_type_id
                LEFT JOIN riwayat_perbaikan rp ON rp.report_id=lr.report_id';
    }

    private function repairSelect(): string
    {
        return 'SELECT rp.repair_id,rp.report_id,rp.handled_by,rp.repair_date,rp.repair_description,
                       lr.pju_id,lr.report_date,lr.description AS damage_description,
                       p.pju_code,p.road_name,p.address AS pju_address,p.condition_status AS pju_condition,
                       ST_Latitude(p.location) AS latitude,ST_Longitude(p.location) AS longitude,
                       jk.damage_name,o.full_name AS officer_name,o.phone_number AS officer_phone,
                       rep.full_name AS reporter_name
                FROM riwayat_perbaikan rp
                JOIN laporan_kerusakan lr ON lr.report_id=rp.report_id
                JOIN pju p ON p.pju_id=lr.pju_id
                JOIN jenis_kerusakan jk ON jk.damage_type_id=lr.damage_type_id
                JOIN users o ON o.user_id=rp.handled_by
                JOIN users rep ON rep.user_id=lr.user_id';
    }

    private function validPjuInput(array $body, bool $requireCondition): array
    {
        $code = strtoupper($this->text($body['pju_code'] ?? null));
        $road = $this->text($body['road_name'] ?? null);
        $address = $this->text($body['address'] ?? null);
        $condition = $this->text($body['condition_status'] ?? null);
        if (!$requireCondition && $condition === '') {
            $condition = 'BAIK';
        }
        $lat = filter_var($body['latitude'] ?? null, FILTER_VALIDATE_FLOAT);
        $lon = filter_var($body['longitude'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($code === '' || $road === '' || $address === '') {
            $this->error('Kode PJU, nama jalan, dan alamat wajib diisi.', 422);
        }
        if (!in_array($condition, ['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'], true)) {
            $this->error('Status kondisi PJU tidak valid.', 422);
        }
        if ($lat === false || $lon === false || $lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
            $this->error('Koordinat lintang dan bujur tidak valid.', 422);
        }
        return [
            'pju_code' => $code,
            'road_name' => $road,
            'address' => $address,
            'condition_status' => $condition,
            'wkt' => sprintf('POINT(%.15F %.15F)', (float) $lon, (float) $lat),
        ];
    }

    private function saveEvidencePhoto(): ?string
    {
        if (!isset($_FILES['evidence_photo']) || $_FILES['evidence_photo']['error'] === UPLOAD_ERR_NO_FILE) {
            return null;
        }
        $file = $_FILES['evidence_photo'];
        if ($file['error'] !== UPLOAD_ERR_OK || $file['size'] > 3 * 1024 * 1024) {
            $this->error('Foto bukti gagal diunggah atau melebihi 3 MB.', 400);
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (!isset($extensions[$mime])) {
            $this->error('Format foto harus JPG, PNG, atau WEBP (maksimal 3 MB).', 400);
        }
        $directory = $this->root . '/uploads';
        if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw new RuntimeException('Upload directory could not be created.');
        }
        $name = 'pju-' . time() . '-' . bin2hex(random_bytes(6)) . '.' . $extensions[$mime];
        if (!move_uploaded_file($file['tmp_name'], $directory . '/' . $name)) {
            throw new RuntimeException('Evidence photo could not be saved.');
        }
        return '/uploads/' . $name;
    }

    private function startSession(int $userId): string
    {
        session_regenerate_id(true);
        $token = bin2hex(random_bytes(32));
        $_SESSION['user_id'] = $userId;
        $_SESSION['bearer_token'] = $token;
        return $token;
    }

    private function requireUser(): array
    {
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (str_starts_with($authorization, 'Bearer ')) {
            $provided = trim(substr($authorization, 7));
            if (!isset($_SESSION['bearer_token']) || !hash_equals((string) $_SESSION['bearer_token'], $provided)) {
                $this->error('Sesi tidak valid atau telah kedaluwarsa.', 401);
            }
        } elseif (!isset($_SESSION['user_id'])) {
            $this->error('Autentikasi diperlukan. Silakan masuk terlebih dahulu.', 401);
        }
        $id = (int) ($_SESSION['user_id'] ?? 0);
        $user = $this->one('SELECT user_id,username,full_name,phone_number,role,created_at FROM users WHERE user_id=?', [$id]);
        if (!$user) {
            $_SESSION = [];
            $this->error('Akun pengguna tidak ditemukan.', 401);
        }
        return $this->normalize($user);
    }

    private function requireRole(array $roles): array
    {
        $user = $this->requireUser();
        if (!in_array($user['role'], $roles, true)) {
            $this->error('Akses ditolak. Anda tidak memiliki izin untuk fitur ini.', 403);
        }
        return $user;
    }

    private function verifyPassword(string $plain, string $stored): bool
    {
        if (preg_match('/^([a-f0-9]{32}):([a-f0-9]{128})$/i', $stored, $parts)) {
            $actual = scrypt($plain, $parts[1], 16384, 8, 1, 64);
            return hash_equals(strtolower($parts[2]), strtolower($actual));
        }
        return password_verify($plain, $stored);
    }

    private function body(): array
    {
        if (isset($_POST) && $_POST !== []) {
            return $_POST;
        }
        $decoded = json_decode((string) file_get_contents('php://input'), true);
        return is_array($decoded) ? $decoded : [];
    }

    private function queryText(string $key): string
    {
        return $this->text($_GET[$key] ?? null);
    }

    private function text(mixed $value): string
    {
        return is_string($value) || is_numeric($value) ? trim((string) $value) : '';
    }

    private function username(mixed $value): string
    {
        $username = strtolower($this->text($value));
        if (!preg_match('/^[a-z0-9._-]{3,30}$/', $username)) {
            $this->error('Username harus 3-30 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.', 422);
        }
        return $username;
    }

    private function isDemoUsername(string $username, string $role): bool
    {
        return in_array([$username, $role], [
            ['admin', 'ADMIN'],
            ['petugas', 'PETUGAS'],
            ['pelapor', 'PELAPOR'],
        ], true);
    }

    private function all(string $sql, array $params = []): array
    {
        $statement = $this->run($sql, $params);
        return array_map(fn(array $row): array => $this->normalize($row), $statement->fetchAll());
    }

    private function one(string $sql, array $params = []): ?array
    {
        $row = $this->run($sql, $params)->fetch();
        return $row === false ? null : $this->normalize($row);
    }

    private function run(string $sql, array $params = []): \PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($params);
        return $statement;
    }

    private function count(string $table, string $where = '1=1', array $params = []): int
    {
        $allowed = ['pju', 'laporan_kerusakan'];
        if (!in_array($table, $allowed, true)) {
            throw new RuntimeException('Unsupported count table.');
        }
        return (int) $this->run("SELECT COUNT(*) FROM {$table} WHERE {$where}", $params)->fetchColumn();
    }

    private function normalize(mixed $value, string $key = ''): mixed
    {
        if (!is_array($value)) {
            $numericKeys = [
                'user_id', 'pju_id', 'report_id', 'damage_type_id', 'repair_id',
                'assigned_officer_id', 'handled_by', 'latitude', 'longitude',
                'total', 'total_pju', 'total_laporan', 'total_assigned', 'total_reports',
                'pju_baik', 'pju_rusak', 'pju_dalam_perbaikan', 'pju_perbaikan',
                'laporan_menunggu', 'laporan_diproses', 'laporan_selesai',
                'menunggu', 'diproses', 'selesai', 'assigned_count', 'completed_repairs',
            ];
            if (is_string($value) && is_numeric($value) && in_array($key, $numericKeys, true)) {
                return (float) $value;
            }
            return $value;
        }
        foreach ($value as $itemKey => $item) {
            $value[$itemKey] = $this->normalize($item, (string) $itemKey);
        }
        return $value;
    }

    private function json(array $payload, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    private function error(string $message, int $status): never
    {
        $this->json(['success' => false, 'message' => $message], $status);
    }

    private function methodNotAllowed(): never
    {
        header('Allow: GET, POST, PUT, DELETE');
        $this->error('Metode HTTP tidak diizinkan.', 405);
    }
}
