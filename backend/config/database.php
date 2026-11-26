<?php
declare(strict_types=1);

return [
    'host' => getenv('PJU_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('PJU_DB_PORT') ?: '3306',
    'database' => getenv('PJU_DB_NAME') ?: 'pju_sungailiat',
    'username' => getenv('PJU_DB_USER') ?: 'root',
    'password' => getenv('PJU_DB_PASSWORD') ?: '',
    'charset' => 'utf8mb4',
];
