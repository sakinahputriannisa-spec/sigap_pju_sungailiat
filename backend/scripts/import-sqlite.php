<?php
declare(strict_types=1);

require dirname(__DIR__) . '/vendor/autoload.php';

$root = dirname(__DIR__, 2);
$defaultSource = $root . '/storage/backups/pju_sungailiat.pre-php-mysql-migration.20261125.sqlite';
$arguments = array_slice($argv, 1);
$apply = in_array('--apply', $arguments, true);
$sourcePath = $defaultSource;
foreach ($arguments as $argument) {
    if ($argument !== '--apply' && !str_starts_with($argument, '--')) {
        $sourcePath = $argument;
        break;
    }
}

if (!is_file($sourcePath)) {
    fwrite(STDERR, "SQLite source not found: {$sourcePath}\n");
    exit(1);
}
if (!extension_loaded('pdo_sqlite') || !extension_loaded('pdo_mysql')) {
    fwrite(STDERR, "Enable the pdo_sqlite and pdo_mysql PHP extensions first.\n");
    exit(1);
}

$config = require dirname(__DIR__) . '/config/database.php';
$source = new PDO('sqlite:' . $sourcePath, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$target = new PDO(
    sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        $config['host'],
        $config['port'],
        $config['database'],
        $config['charset']
    ),
    $config['username'],
    $config['password'],
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]
);

$tables = ['users', 'pju', 'jenis_kerusakan', 'laporan_kerusakan', 'riwayat_perbaikan'];
$sourceCounts = [];
foreach ($tables as $table) {
    $sourceCounts[$table] = (int) $source->query("SELECT COUNT(*) FROM {$table}")->fetchColumn();
    $targetCount = (int) $target->query("SELECT COUNT(*) FROM {$table}")->fetchColumn();
    if ($targetCount !== 0) {
        throw new RuntimeException("Target table {$table} is not empty; refusing to merge or overwrite data.");
    }
}

if (!$apply) {
    echo "DRY RUN — no rows written.\n";
    foreach ($sourceCounts as $table => $count) {
        echo "{$table}: {$count} rows to copy\n";
    }
    echo "Review the counts, then run again with --apply to import into the empty MySQL tables.\n";
    exit(0);
}

$target->beginTransaction();
try {
    $copyRows = static function (string $table, string $sql) use ($source, $target): void {
        $read = $source->query("SELECT * FROM {$table}");
        $insert = $target->prepare($sql);
        while ($row = $read->fetch()) {
            $insert->execute(array_values($row));
        }
    };

    $usersRead = $source->query('SELECT * FROM users');
    $usersInsert = $target->prepare(
        'INSERT INTO users (user_id, username, full_name, phone_number, password, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    while ($user = $usersRead->fetch()) {
        $demoUsername = match ([$user['role'], $user['phone_number']]) {
            ['ADMIN', '081234567890'] => 'admin',
            ['PETUGAS', '081234567891'] => 'petugas',
            ['PELAPOR', '081234567893'] => 'pelapor',
            default => null,
        };
        $username = $demoUsername
            ?? (is_string($user['username'] ?? null) && $user['username'] !== ''
                ? strtolower($user['username'])
                : 'user_' . $user['user_id']);
        $usersInsert->execute([
            $user['user_id'],
            $username,
            $user['full_name'],
            $user['phone_number'],
            $user['password'],
            $user['role'],
            $user['created_at'],
        ]);
    }

    $pjuRead = $source->query('SELECT * FROM pju');
    $pjuInsert = $target->prepare(
        'INSERT INTO pju (pju_id, pju_code, address, road_name, condition_status, location, is_demo_sample, created_at)
         VALUES (?, ?, ?, ?, ?, ST_GeomFromText(?, 4326, \'axis-order=long-lat\'), ?, ?)'
    );
    while ($row = $pjuRead->fetch()) {
        $wkt = sprintf('POINT(%.15F %.15F)', (float) $row['longitude'], (float) $row['latitude']);
        $pjuInsert->execute([
            $row['pju_id'],
            $row['pju_code'],
            $row['address'],
            $row['road_name'],
            $row['condition_status'],
            $wkt,
            $row['is_demo_sample'],
            $row['created_at'],
        ]);
    }

    $copyRows(
        'jenis_kerusakan',
        'INSERT INTO jenis_kerusakan (damage_type_id, damage_name, description) VALUES (?, ?, ?)'
    );
    $copyRows(
        'laporan_kerusakan',
        'INSERT INTO laporan_kerusakan
         (report_id, pju_id, user_id, assigned_officer_id, damage_type_id, description, evidence_photo_url, report_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $copyRows(
        'riwayat_perbaikan',
        'INSERT INTO riwayat_perbaikan (repair_id, report_id, handled_by, repair_date, repair_description)
         VALUES (?, ?, ?, ?, ?)'
    );

    foreach ($sourceCounts as $table => $expected) {
        $actual = (int) $target->query("SELECT COUNT(*) FROM {$table}")->fetchColumn();
        if ($actual !== $expected) {
            throw new RuntimeException("Row count mismatch for {$table}: expected {$expected}, imported {$actual}.");
        }
    }

    $sourceCoordinates = $source->query('SELECT pju_id, latitude, longitude FROM pju')->fetchAll();
    $targetCoordinates = $target->query(
        'SELECT pju_id,
                ST_Latitude(location) AS latitude,
                ST_Longitude(location) AS longitude
         FROM pju'
    )->fetchAll();
    $targetById = [];
    foreach ($targetCoordinates as $row) {
        $targetById[(int) $row['pju_id']] = $row;
    }
    foreach ($sourceCoordinates as $row) {
        $id = (int) $row['pju_id'];
        $migrated = $targetById[$id] ?? null;
        if (
            $migrated === null ||
            abs((float) $migrated['latitude'] - (float) $row['latitude']) > 0.000000000001 ||
            abs((float) $migrated['longitude'] - (float) $row['longitude']) > 0.000000000001
        ) {
            throw new RuntimeException("Coordinate verification failed for pju_id {$id}.");
        }
    }

    $target->commit();
    echo "Import committed and verified.\n";
    foreach ($sourceCounts as $table => $count) {
        echo "{$table}: {$count} rows\n";
    }
    echo 'PJU IDs and POINT SRID 4326 coordinates: verified' . PHP_EOL;
} catch (Throwable $error) {
    if ($target->inTransaction()) {
        $target->rollBack();
    }
    fwrite(STDERR, "Import rolled back: {$error->getMessage()}\n");
    exit(1);
}
