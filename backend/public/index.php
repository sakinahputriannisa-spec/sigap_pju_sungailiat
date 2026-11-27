<?php
declare(strict_types=1);

use Sigap\Api;
use Sigap\DatabaseMigrations;

$root = dirname(__DIR__, 2);
$backend = dirname(__DIR__);
require $backend . '/vendor/autoload.php';
require $backend . '/src/Api.php';
require $backend . '/src/DatabaseMigrations.php';

$basePath = rtrim(getenv('PJU_BASE_PATH') ?: '/sigap_pju_sungailiat', '/');
if ($basePath === '') {
    $basePath = '';
}

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 7 * 24 * 60 * 60,
        'path' => $basePath !== '' ? $basePath . '/' : '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

$config = require $backend . '/config/database.php';
$dsn = sprintf(
    'mysql:host=%s;port=%s;dbname=%s;charset=%s',
    $config['host'],
    $config['port'],
    $config['database'],
    $config['charset']
);

try {
    $pdo = new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    DatabaseMigrations::apply($pdo, $backend);

    $requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    if ($basePath !== '' && str_starts_with($requestPath, $basePath . '/')) {
        $requestPath = substr($requestPath, strlen($basePath));
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && $requestPath === '/api/health') {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => true,
            'backend' => 'php',
            'database' => (string) $pdo->query('SELECT DATABASE()')->fetchColumn(),
            'mysql_version' => (string) $pdo->query('SELECT VERSION()')->fetchColumn(),
        ], JSON_UNESCAPED_SLASHES);
        exit;
    }

    (new Api($pdo, $root))->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', $requestPath);
} catch (PDOException $error) {
    error_log('SIGAP-PJU database error: ' . $error->getMessage());
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'message' => 'Koneksi atau operasi database gagal.']);
} catch (Throwable $error) {
    error_log('SIGAP-PJU API error: ' . $error->getMessage());
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}
