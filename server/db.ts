import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const storageDir = path.resolve(process.cwd(), 'storage');
const uploadsDir = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(storageDir)) {
  fs.mkdirSync(storageDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(storageDir, 'pju_sungailiat.sqlite');
export const db = new Database(dbPath);

db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

function applyReportWithdrawalMigration(): void {
  const migrationId = '20261127_add_report_withdrawal_sqlite';
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const applied = db.prepare('SELECT migration_id FROM schema_migrations WHERE migration_id = ?').get(migrationId);
  if (applied) return;

  const migrationPath = path.resolve(
    process.cwd(),
    'server',
    'migrations',
    `${migrationId}.sql`
  );
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');

  db.pragma('foreign_keys = OFF');
  try {
    db.transaction(() => {
      db.exec(migrationSql);
      const violations = db.pragma('foreign_key_check') as Array<{ table: string; rowid: number }>;
      if (violations.length > 0) {
        throw new Error(`Foreign key violations found after ${migrationId}.`);
      }
      db.prepare('INSERT INTO schema_migrations (migration_id) VALUES (?)').run(migrationId);
    })();
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

function applyUsernameMigration(): void {
  const migrationId = '20261209_add_usernames_sqlite';
  const applied = db.prepare('SELECT migration_id FROM schema_migrations WHERE migration_id = ?').get(migrationId);
  if (applied) return;

  const columns = db.pragma('table_info(users)') as Array<{ name: string }>;
  const hasUsername = columns.some((column) => column.name === 'username');
  const migrationPath = path.resolve(process.cwd(), 'server', 'migrations', `${migrationId}.sql`);
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');

  db.transaction(() => {
    if (!hasUsername) {
      db.exec(migrationSql);
    } else {
      db.exec(`
        UPDATE users
        SET username = CASE
          WHEN role = 'ADMIN' AND phone_number = '081234567890' THEN 'admin'
          WHEN role = 'PETUGAS' AND phone_number = '081234567891' THEN 'petugas'
          WHEN role = 'PELAPOR' AND phone_number = '081234567893' THEN 'pelapor'
          ELSE 'user_' || user_id
        END
        WHERE username IS NULL OR username = ''
      `);
    }

    const indexes = db.pragma('index_list(users)') as Array<{ name: string; unique: number }>;
    const usernameIsUnique = indexes.some((index) => {
      if (!index.unique) return false;
      const safeName = index.name.replace(/"/g, '""');
      const columnsForIndex = db.pragma(`index_info("${safeName}")`) as Array<{ name: string }>;
      return columnsForIndex.some((column) => column.name === 'username');
    });
    if (!usernameIsUnique) {
      db.exec('CREATE UNIQUE INDEX idx_users_username ON users (username)');
    }
    db.prepare('INSERT INTO schema_migrations (migration_id) VALUES (?)').run(migrationId);
  })();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derivedKey = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derivedKey.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derivedKey, storedKey);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone_number TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'PELAPOR' CHECK (role IN ('ADMIN', 'PETUGAS', 'PELAPOR')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS pju (
      pju_id INTEGER PRIMARY KEY AUTOINCREMENT,
      pju_code TEXT UNIQUE NOT NULL,
      address TEXT NOT NULL,
      road_name TEXT NOT NULL,
      condition_status TEXT NOT NULL DEFAULT 'BAIK' CHECK (condition_status IN ('BAIK', 'RUSAK', 'DALAM_PERBAIKAN')),
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      is_demo_sample INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS jenis_kerusakan (
      damage_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
      damage_name TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS laporan_kerusakan (
      report_id INTEGER PRIMARY KEY AUTOINCREMENT,
      pju_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      assigned_officer_id INTEGER,
      damage_type_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      evidence_photo_url TEXT,
      report_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'MENUNGGU' CHECK (status IN ('MENUNGGU', 'DIPROSES', 'SELESAI')),
      FOREIGN KEY (pju_id) REFERENCES pju(pju_id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_officer_id) REFERENCES users(user_id) ON DELETE SET NULL,
      FOREIGN KEY (damage_type_id) REFERENCES jenis_kerusakan(damage_type_id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS riwayat_perbaikan (
      repair_id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER UNIQUE NOT NULL,
      handled_by INTEGER NOT NULL,
      repair_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      repair_description TEXT NOT NULL,
      FOREIGN KEY (report_id) REFERENCES laporan_kerusakan(report_id) ON DELETE CASCADE,
      FOREIGN KEY (handled_by) REFERENCES users(user_id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_pju_code ON pju(pju_code);
    CREATE INDEX IF NOT EXISTS idx_pju_condition ON pju(condition_status);
    CREATE INDEX IF NOT EXISTS idx_laporan_status ON laporan_kerusakan(status);
    CREATE INDEX IF NOT EXISTS idx_laporan_user ON laporan_kerusakan(user_id);
    CREATE INDEX IF NOT EXISTS idx_laporan_officer ON laporan_kerusakan(assigned_officer_id);
    CREATE INDEX IF NOT EXISTS idx_laporan_pju ON laporan_kerusakan(pju_id);
    CREATE INDEX IF NOT EXISTS idx_riwayat_officer ON riwayat_perbaikan(handled_by);
  `);

  applyReportWithdrawalMigration();
  applyUsernameMigration();
  seedInitialData();
  syncAdminAndOfficers();
}

const EXTRA_OFFICERS: Array<[string, string, string]> = [
  ['Agus Setiawan', '081234567895', 'petugas_7895'],
  ['Dedi Kurniawan', '081234567896', 'petugas_7896'],
  ['Fajar Hidayat', '081234567897', 'petugas_7897'],
  ['Heri Saputra', '081234567898', 'petugas_7898'],
];

function syncAdminAndOfficers(): void {
  db.prepare(
    "UPDATE users SET full_name = 'Administrator UPT PJU' WHERE phone_number = '081234567890' AND role = 'ADMIN' AND full_name = 'Annisa Sakinah Putri'"
  ).run();

  const checkPhone = db.prepare('SELECT user_id FROM users WHERE phone_number = ?');
  const insertOfficer = db.prepare(
    "INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, 'PETUGAS')"
  );

  for (const [fullName, phone, username] of EXTRA_OFFICERS) {
    if (!checkPhone.get(phone)) {
      insertOfficer.run(username, fullName, phone, hashPassword('petugas123'));
    }
  }
}

function seedInitialData(): void {
  const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
  if (userCount > 0) return;

  const insertUser = db.prepare(
    'INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)'
  );
  const insertDamageType = db.prepare(
    'INSERT INTO jenis_kerusakan (damage_name, description) VALUES (?, ?)'
  );
  const insertPju = db.prepare(
    'INSERT INTO pju (pju_code, address, road_name, condition_status, latitude, longitude, is_demo_sample) VALUES (?, ?, ?, ?, ?, ?, 1)'
  );
  const insertReport = db.prepare(
    'INSERT INTO laporan_kerusakan (pju_id, user_id, assigned_officer_id, damage_type_id, description, evidence_photo_url, report_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertRepair = db.prepare(
    'INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_date, repair_description) VALUES (?, ?, ?, ?)'
  );

  const seedTx = db.transaction(() => {
    const adminId = insertUser.run('admin', 'Administrator UPT PJU', '081234567890', hashPassword('admin123'), 'ADMIN').lastInsertRowid as number;
    const officer1Id = insertUser.run('petugas', 'Budi Santoso', '081234567891', hashPassword('petugas123'), 'PETUGAS').lastInsertRowid as number;
    const officer2Id = insertUser.run('petugas_2', 'Rizki Pratama', '081234567892', hashPassword('petugas123'), 'PETUGAS').lastInsertRowid as number;
    for (const [fullName, phone, username] of EXTRA_OFFICERS) {
      insertUser.run(username, fullName, phone, hashPassword('petugas123'), 'PETUGAS');
    }
    const reporter1Id = insertUser.run('pelapor', 'Siti Rahmawati', '081234567893', hashPassword('pelapor123'), 'PELAPOR').lastInsertRowid as number;
    const reporter2Id = insertUser.run('pelapor_2', 'Hendra Wijaya', '081234567894', hashPassword('pelapor123'), 'PELAPOR').lastInsertRowid as number;

    const damageCategories: Array<[string, string]> = [
      ['Lampu Mati', 'Lampu PJU padam total pada malam hari meskipun arus jaringan aktif.'],
      ['Lampu Berkedip', 'Nyala lampu tidak stabil atau berkedip-kedip terus-menerus.'],
      ['Lampu Redup', 'Intensitas pencahayaan lampu menurun drastis atau kaca armatur buram.'],
      ['Tiang PJU Rusak', 'Tiang miring, berkarat parah, atau mengalami benturan fisik.'],
      ['Kabel Terputus', 'Kabel jaringan udara atau kabel dalam tiang terputus atau terkelupas.'],
      ['Kerusakan Komponen', 'Kerusakan pada driver LED, MCB, kontaktor, atau sensor cahaya (photocell).'],
      ['Gangguan Jaringan Listrik', 'Gangguan panel KWh meter atau pasokan listrik jaringan distribusi PJU.'],
      ['Kerusakan Lainnya', 'Keluhan atau kerusakan teknis lainnya pada unit lampu PJU.'],
    ];

    const damageIds: number[] = [];
    for (const [name, desc] of damageCategories) {
      damageIds.push(insertDamageType.run(name, desc).lastInsertRowid as number);
    }

    // Illustrative demonstration PJU points distributed around Kecamatan Sungailiat (-1.85, 106.12)
    const demoPjus: Array<[string, string, string, 'BAIK' | 'RUSAK' | 'DALAM_PERBAIKAN', number, number]> = [
      ['PJU-SGL-001', 'Depan Taman Sari Sungailiat (Data Contoh)', 'Jl. Jenderal Sudirman', 'BAIK', -1.8554, 106.1195],
      ['PJU-SGL-002', 'Simpang Empat Pasar Inpres (Data Contoh)', 'Jl. A. Yani', 'RUSAK', -1.8521, 106.1228],
      ['PJU-SGL-003', 'Kawasan Masjid Agung Sungailiat (Data Contoh)', 'Jl. Muhidin', 'BAIK', -1.8568, 106.1246],
      ['PJU-SGL-004', 'Akses Jalur Sri Pemandang (Data Contoh)', 'Jl. Sri Pemandang', 'DALAM_PERBAIKAN', -1.8482, 106.1289],
      ['PJU-SGL-005', 'Ruas Menuju Pantai Parai (Data Contoh)', 'Jl. Raya Parai', 'BAIK', -1.8395, 106.1362],
      ['PJU-SGL-006', 'Simpang Batin Tikal (Data Contoh)', 'Jl. Batin Tikal', 'RUSAK', -1.8592, 106.1154],
      ['PJU-SGL-007', 'Depan RSUD Depati Bahrin (Data Contoh)', 'Jl. Pemuda', 'BAIK', -1.8635, 106.1188],
      ['PJU-SGL-008', 'Kawasan Perkantoran Bukit Betung (Data Contoh)', 'Jl. Bukit Betung', 'BAIK', -1.8448, 106.1142],
      ['PJU-SGL-009', 'Persimpangan Jalan Nangnung (Data Contoh)', 'Jl. Nangnung', 'DALAM_PERBAIKAN', -1.8661, 106.1275],
      ['PJU-SGL-010', 'Kelurahan Kenanga Tengah (Data Contoh)', 'Jl. Kenanga', 'RUSAK', -1.8712, 106.1135],
      ['PJU-SGL-011', 'Area Kantor Kecamatan Sungailiat (Data Contoh)', 'Jl. Imam Bonjol', 'BAIK', -1.8539, 106.1172],
      ['PJU-SGL-012', 'Koridor Jalan Diponegoro (Data Contoh)', 'Jl. Diponegoro', 'BAIK', -1.8505, 106.1204],
    ];

    const pjuIds: number[] = [];
    for (const row of demoPjus) {
      pjuIds.push(insertPju.run(...row).lastInsertRowid as number);
    }

    // Historical & active sample reports spanning recent months
    const r1 = insertReport.run(
      pjuIds[0], reporter1Id, officer1Id, damageIds[0],
      'Lampu padam sejak kemarin malam akibat photocell basah setelah hujan lebat.',
      null, '2026-07-14 19:20:00', 'SELESAI'
    ).lastInsertRowid as number;
    insertRepair.run(r1, officer1Id, '2026-07-15 10:30:00', 'Penggantian unit photocell dan pengecekan terminal kabel tiang.');

    const r2 = insertReport.run(
      pjuIds[2], reporter2Id, officer2Id, damageIds[1],
      'Lampu berkedip cepat sehingga mengganggu jarak pandang pengendara malam.',
      null, '2026-08-09 20:10:00', 'SELESAI'
    ).lastInsertRowid as number;
    insertRepair.run(r2, officer2Id, '2026-08-10 14:15:00', 'Penggantian driver LED 90W dan pengencangan konektor box.');

    const r3 = insertReport.run(
      pjuIds[4], reporter1Id, officer1Id, damageIds[4],
      'Kabel sambungan ke armatur terlepas tertiup angin kencang pesisir.',
      null, '2026-09-18 21:05:00', 'SELESAI'
    ).lastInsertRowid as number;
    insertRepair.run(r3, officer1Id, '2026-09-19 09:45:00', 'Penyambungan ulang kabel NYY dan pemasangan isolasi tahan cuaca.');

    const r4 = insertReport.run(
      pjuIds[7], reporter2Id, officer2Id, damageIds[5],
      'MCB pada panel tiang sering turun ketika lampu mulai menyala pukul 18.00.',
      null, '2026-10-06 18:40:00', 'SELESAI'
    ).lastInsertRowid as number;
    insertRepair.run(r4, officer2Id, '2026-10-07 11:00:00', 'Penggantian MCB 10A dan pembersihan panel kontrol.');

    insertReport.run(
      pjuIds[3], reporter1Id, officer1Id, damageIds[2],
      'Cahaya lampu sangat redup, bagian penutup kaca tampak berembun dan kotor.',
      null, '2026-11-04 19:15:00', 'DIPROSES'
    );

    insertReport.run(
      pjuIds[8], reporter2Id, officer2Id, damageIds[5],
      'Kontaktor panel jalur Nangnung berdengung keras dan lampu tidak menyala penuh.',
      null, '2026-11-08 20:30:00', 'DIPROSES'
    );

    insertReport.run(
      pjuIds[1], reporter1Id, null, damageIds[0],
      'Titik lampu di Simpang Empat Pasar Inpres mati total, area persimpangan gelap.',
      null, '2026-11-12 19:50:00', 'MENUNGGU'
    );

    insertReport.run(
      pjuIds[5], reporter2Id, null, damageIds[3],
      'Bagian pangkal tiang PJU miring sekitar 10 derajat setelah terserempet truk.',
      null, '2026-11-15 08:25:00', 'MENUNGGU'
    );

    insertReport.run(
      pjuIds[9], reporter1Id, null, damageIds[6],
      'Satu baris lampu di segmen Jl. Kenanga padam bersamaan sejak pukul 18.30 WIB.',
      null, '2026-11-16 20:05:00', 'MENUNGGU'
    );

    // Ensure adminId variable is acknowledged
    void adminId;
  });

  seedTx();
}
