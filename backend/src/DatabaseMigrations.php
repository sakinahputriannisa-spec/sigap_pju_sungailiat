<?php
declare(strict_types=1);

namespace Sigap;

use PDO;
use RuntimeException;

final class DatabaseMigrations
{
    public static function apply(PDO $db, string $backendRoot): void
    {
        $db->exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations (
                migration_id VARCHAR(100) NOT NULL PRIMARY KEY,
                applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB'
        );

        $migrationId = '20261127_add_report_withdrawal';
        $databaseName = (string) $db->query('SELECT DATABASE()')->fetchColumn();
        $lockName = 'sigap-pju-' . substr(hash('sha256', $databaseName . ':' . $migrationId), 0, 48);
        $lock = $db->prepare('SELECT GET_LOCK(?, 10)');
        $lock->execute([$lockName]);
        if ((int) $lock->fetchColumn() !== 1) {
            throw new RuntimeException('Could not acquire the database migration lock.');
        }

        try {
            $check = $db->prepare('SELECT 1 FROM schema_migrations WHERE migration_id = ?');
            $check->execute([$migrationId]);
            if (!$check->fetchColumn()) {
                if (!self::reportWithdrawalSchemaReady($db)) {
                    $migrationPath = $backendRoot . '/database/migrations/' . $migrationId . '.sql';
                    $migrationSql = file_get_contents($migrationPath);
                    if ($migrationSql === false || trim($migrationSql) === '') {
                        throw new RuntimeException('Report withdrawal migration SQL is missing or empty.');
                    }
                    $db->exec($migrationSql);
                }

                $record = $db->prepare('INSERT INTO schema_migrations (migration_id) VALUES (?)');
                $record->execute([$migrationId]);
            }

            self::applyUsernameMigration($db);
        } finally {
            $release = $db->prepare('SELECT RELEASE_LOCK(?)');
            $release->execute([$lockName]);
        }
    }

    private static function applyUsernameMigration(PDO $db): void
    {
        $migrationId = '20261209_add_usernames';
        $check = $db->prepare('SELECT 1 FROM schema_migrations WHERE migration_id = ?');
        $check->execute([$migrationId]);
        if ($check->fetchColumn()) {
            return;
        }

        $column = $db->prepare(
            'SELECT IS_NULLABLE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $column->execute(['users', 'username']);
        $nullable = $column->fetchColumn();
        if ($nullable === false) {
            $db->exec('ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL AFTER user_id');
            $nullable = 'YES';
        }

        $db->exec(
            "UPDATE users SET username = CASE
                WHEN role = 'ADMIN' AND phone_number = '081234567890' THEN 'admin'
                WHEN role = 'PETUGAS' AND phone_number = '081234567891' THEN 'petugas'
                WHEN role = 'PELAPOR' AND phone_number = '081234567893' THEN 'pelapor'
                ELSE CONCAT('user_', user_id)
             END
             WHERE username IS NULL OR username = ''"
        );

        if ($nullable === 'YES') {
            $db->exec('ALTER TABLE users MODIFY COLUMN username VARCHAR(50) NOT NULL');
        }

        $index = $db->prepare(
            'SELECT COUNT(*) FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? AND NON_UNIQUE = 0'
        );
        $index->execute(['users', 'username']);
        if ((int) $index->fetchColumn() === 0) {
            $db->exec('CREATE UNIQUE INDEX uq_users_username ON users (username)');
        }

        $record = $db->prepare('INSERT INTO schema_migrations (migration_id) VALUES (?)');
        $record->execute([$migrationId]);
    }

    private static function reportWithdrawalSchemaReady(PDO $db): bool
    {
        $columns = $db->prepare(
            'SELECT COLUMN_NAME FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?'
        );
        $columns->execute(['laporan_kerusakan']);
        $availableColumns = array_flip($columns->fetchAll(PDO::FETCH_COLUMN));
        foreach (['withdrawal_reason', 'withdrawn_at', 'withdrawn_by', 'withdrawn_by_name'] as $column) {
            if (!isset($availableColumns[$column])) {
                return false;
            }
        }

        $status = $db->prepare(
            'SELECT COLUMN_TYPE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $status->execute(['laporan_kerusakan', 'status']);
        $statusType = (string) $status->fetchColumn();
        if (!str_contains($statusType, "'DITARIK'") || !str_contains($statusType, "'DITOLAK'")) {
            return false;
        }

        $foreignKey = $db->prepare(
            'SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
             WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ?
               AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = ?'
        );
        $foreignKey->execute(['laporan_kerusakan', 'withdrawn_by', 'users']);
        return (int) $foreignKey->fetchColumn() > 0;
    }
}
