import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import {
  clearSessionCookie,
  requireAuth,
  requireRole,
  setSessionCookie,
  type UserRole,
} from './auth.ts';
import { db, hashPassword, verifyPassword } from './db.ts';
import { generatePhpLaragonZip } from './phpExportGenerator.ts';

const uploadsDir = path.resolve(process.cwd(), 'uploads');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = `pju-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Format foto harus JPG, PNG, atau WEBP (maksimal 3 MB).'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeText(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function isDemoUsername(username: string, role: UserRole): boolean {
  return (
    (username === 'admin' && role === 'ADMIN') ||
    (username === 'petugas' && role === 'PETUGAS') ||
    (username === 'pelapor' && role === 'PELAPOR')
  );
}

export function registerApiRoutes(app: Express): void {
  // ===========================================================================
  // PUBLIC SUMMARY & GEOSPATIAL MAP (GeoJSON)
  // ===========================================================================
  app.get('/api/public/summary', (_req: Request, res: Response) => {
    const totalPju = (db.prepare('SELECT COUNT(*) as c FROM pju').get() as { c: number }).c;
    const pjuBaik = (
      db.prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'BAIK'").get() as { c: number }
    ).c;
    const pjuRusak = (
      db.prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'RUSAK'").get() as { c: number }
    ).c;
    const pjuPerbaikan = (
      db
        .prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'DALAM_PERBAIKAN'")
        .get() as { c: number }
    ).c;
    const laporanMenunggu = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'MENUNGGU'")
        .get() as { c: number }
    ).c;
    const laporanDiproses = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'DIPROSES'")
        .get() as { c: number }
    ).c;
    const laporanSelesai = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'SELESAI'")
        .get() as { c: number }
    ).c;

    res.json({
      success: true,
      data: {
        total_pju: totalPju,
        pju_baik: pjuBaik,
        pju_rusak: pjuRusak,
        pju_dalam_perbaikan: pjuPerbaikan,
        laporan_menunggu: laporanMenunggu,
        laporan_diproses: laporanDiproses,
        laporan_selesai: laporanSelesai,
        total_laporan: laporanMenunggu + laporanDiproses + laporanSelesai,
      },
    });
  });

  app.get('/api/public/reports', (req: Request, res: Response) => {
    const search = sanitizeText(req.query.search);
    const status = sanitizeText(req.query.status);

    let sql = `
      SELECT
        lr.report_id,
        lr.pju_id,
        lr.description,
        lr.report_date,
        lr.status,
        p.pju_code,
        p.road_name,
        p.address AS pju_address,
        p.condition_status AS pju_condition,
        jk.damage_name,
        o.full_name AS officer_name,
        rp.repair_date,
        rp.repair_description
      FROM laporan_kerusakan lr
      JOIN pju p ON p.pju_id = lr.pju_id
      JOIN jenis_kerusakan jk ON jk.damage_type_id = lr.damage_type_id
      LEFT JOIN users o ON o.user_id = lr.assigned_officer_id
      LEFT JOIN riwayat_perbaikan rp ON rp.report_id = lr.report_id
      WHERE lr.status NOT IN ('DITARIK', 'DITOLAK')
    `;
    const params: unknown[] = [];

    if (status && ['MENUNGGU', 'DIPROSES', 'SELESAI'].includes(status)) {
      sql += ' AND lr.status = ?';
      params.push(status);
    }
    if (search) {
      sql +=
        ' AND (CAST(lr.report_id AS TEXT) LIKE ? OR p.pju_code LIKE ? OR p.road_name LIKE ? OR jk.damage_name LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    sql += ' ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 30';
    const rows = db.prepare(sql).all(...params);
    res.json({ success: true, data: rows });
  });

  app.get('/api/pju/map', (req: Request, res: Response) => {
    const search = sanitizeText(req.query.search);
    const condition = sanitizeText(req.query.condition);

    let sql = `
      SELECT
        p.pju_id,
        p.pju_code,
        p.address,
        p.road_name,
        p.condition_status,
        p.latitude,
        p.longitude,
        p.is_demo_sample,
        p.created_at,
        (
          SELECT lr.description || ' (' || lr.status || ')'
          FROM laporan_kerusakan lr
          WHERE lr.pju_id = p.pju_id AND lr.status <> 'DITARIK'
          ORDER BY lr.report_date DESC, lr.report_id DESC
          LIMIT 1
        ) AS latest_report,
        (
          SELECT lr.report_date
          FROM laporan_kerusakan lr
          WHERE lr.pju_id = p.pju_id AND lr.status <> 'DITARIK'
          ORDER BY lr.report_date DESC, lr.report_id DESC
          LIMIT 1
        ) AS latest_report_date
      FROM pju p
      WHERE 1=1
    `;
    const params: unknown[] = [];

    if (search) {
      sql += ' AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR p.address LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (condition && ['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'].includes(condition)) {
      sql += ' AND p.condition_status = ?';
      params.push(condition);
    }
    sql += ' ORDER BY p.pju_code ASC';

    const rows = db.prepare(sql).all(...params) as Array<{
      pju_id: number;
      pju_code: string;
      address: string;
      road_name: string;
      condition_status: string;
      latitude: number;
      longitude: number;
      is_demo_sample: number;
      created_at: string;
      latest_report: string | null;
      latest_report_date: string | null;
    }>;

    res.json({
      type: 'FeatureCollection',
      features: rows.map((row) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [row.longitude, row.latitude],
        },
        properties: {
          pju_id: row.pju_id,
          pju_code: row.pju_code,
          address: row.address,
          road_name: row.road_name,
          condition_status: row.condition_status,
          latitude: row.latitude,
          longitude: row.longitude,
          is_demo_sample: Boolean(row.is_demo_sample),
          created_at: row.created_at,
          latest_report: row.latest_report,
          latest_report_date: row.latest_report_date,
        },
      })),
    });
  });

  // ===========================================================================
  // AUTHENTICATION
  // ===========================================================================
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const fullName = sanitizeText(req.body?.full_name);
    const username = sanitizeText(req.body?.username).toLowerCase();
    const phoneNumber = sanitizeText(req.body?.phone_number);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const passwordConfirmation =
      typeof req.body?.password_confirmation === 'string' ? req.body.password_confirmation : '';

    if (fullName.length < 3) {
      res.status(422).json({ success: false, message: 'Nama lengkap minimal 3 karakter.' });
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      res.status(422).json({
        success: false,
        message: 'Username harus 3-30 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.',
      });
      return;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(phoneNumber)) {
      res.status(422).json({ success: false, message: 'Format nomor telepon tidak valid (8-15 digit).' });
      return;
    }
    if (password.length < 6) {
      res.status(422).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (password !== passwordConfirmation) {
      res.status(422).json({ success: false, message: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }

    const existing = db
      .prepare('SELECT user_id FROM users WHERE phone_number = ?')
      .get(phoneNumber);
    if (existing) {
      res.status(409).json({ success: false, message: 'Nomor telepon sudah terdaftar.' });
      return;
    }
    if (db.prepare('SELECT user_id FROM users WHERE username = ?').get(username)) {
      res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
      return;
    }

    const result = db
      .prepare('INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)')
      .run(username, fullName, phoneNumber, hashPassword(password), 'PELAPOR');

    const userId = Number(result.lastInsertRowid);
    const token = setSessionCookie(req, res, userId);

    const createdUser = db
      .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
      .get(userId);

    res.status(201).json({ success: true, user: createdUser, token });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = sanitizeText(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(422).json({ success: false, message: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE username = ?')
      .get(username) as
      | {
          user_id: number;
          username: string;
          full_name: string;
          phone_number: string;
          password: string;
          role: UserRole;
          created_at: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password)) {
      res.status(401).json({ success: false, message: 'Username atau kata sandi salah.' });
      return;
    }

    const token = setSessionCookie(req, res, user.user_id);
    res.json({
      success: true,
      token,
      user: {
        user_id: user.user_id,
        username: user.username,
        full_name: user.full_name,
        phone_number: user.phone_number,
        role: user.role,
        created_at: user.created_at,
      },
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ success: true, message: 'Berhasil keluar dari sistem.' });
  });

  app.get('/api/auth/profile', requireAuth, (req: Request, res: Response) => {
    res.json({ success: true, user: req.user });
  });

  app.put('/api/auth/profile', requireAuth, (req: Request, res: Response) => {
    const fullName = sanitizeText(req.body?.full_name);
    const phoneNumber = sanitizeText(req.body?.phone_number);
    const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';

    if (fullName.length < 3 || !/^[0-9+\-\s]{8,15}$/.test(phoneNumber)) {
      res.status(422).json({ success: false, message: 'Nama atau nomor telepon tidak valid.' });
      return;
    }

    const dup = db
      .prepare('SELECT user_id FROM users WHERE phone_number = ? AND user_id != ?')
      .get(phoneNumber, req.user!.user_id);
    if (dup) {
      res.status(409).json({ success: false, message: 'Nomor telepon sudah digunakan akun lain.' });
      return;
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        res.status(422).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }
      db.prepare('UPDATE users SET full_name = ?, phone_number = ?, password = ? WHERE user_id = ?').run(
        fullName,
        phoneNumber,
        hashPassword(newPassword),
        req.user!.user_id
      );
    } else {
      db.prepare('UPDATE users SET full_name = ?, phone_number = ? WHERE user_id = ?').run(
        fullName,
        phoneNumber,
        req.user!.user_id
      );
    }

    const updated = db
      .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
      .get(req.user!.user_id);

    res.json({ success: true, user: updated });
  });

  // ===========================================================================
  // USERS MANAGEMENT (ADMIN ONLY)
  // ===========================================================================
  app.get('/api/users', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const roleFilter = sanitizeText(req.query.role);
    const search = sanitizeText(req.query.search);

    let sql = 'SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE 1=1';
    const params: unknown[] = [];

    if (roleFilter && ['ADMIN', 'PETUGAS', 'PELAPOR'].includes(roleFilter)) {
      sql += ' AND role = ?';
      params.push(roleFilter);
    }
    if (search) {
      sql += ' AND (username LIKE ? OR full_name LIKE ? OR phone_number LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY created_at DESC, user_id DESC';

    const users = db.prepare(sql).all(...params);
    res.json({ success: true, data: users });
  });

  app.get('/api/users/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const user = db
      .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
      .get(Number(req.params.id));
    if (!user) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    res.json({ success: true, data: user });
  });

  app.post('/api/users', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const fullName = sanitizeText(req.body?.full_name);
    const username = sanitizeText(req.body?.username).toLowerCase();
    const phoneNumber = sanitizeText(req.body?.phone_number);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = sanitizeText(req.body?.role) as UserRole;

    if (fullName.length < 3 || !/^[0-9+\-\s]{8,15}$/.test(phoneNumber)) {
      res.status(422).json({ success: false, message: 'Nama lengkap atau nomor telepon tidak valid.' });
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      res.status(422).json({ success: false, message: 'Format username tidak valid.' });
      return;
    }
    if (password.length < 6) {
      res.status(422).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (!['ADMIN', 'PETUGAS', 'PELAPOR'].includes(role)) {
      res.status(422).json({ success: false, message: 'Peran pengguna tidak valid.' });
      return;
    }

    const exists = db.prepare('SELECT user_id FROM users WHERE phone_number = ?').get(phoneNumber);
    if (exists) {
      res.status(409).json({ success: false, message: 'Nomor telepon sudah terdaftar.' });
      return;
    }
    if (db.prepare('SELECT user_id FROM users WHERE username = ?').get(username)) {
      res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
      return;
    }

    const result = db
      .prepare('INSERT INTO users (username, full_name, phone_number, password, role) VALUES (?, ?, ?, ?, ?)')
      .run(username, fullName, phoneNumber, hashPassword(password), role);

    const created = db
      .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
      .get(Number(result.lastInsertRowid));

    res.status(201).json({ success: true, data: created });
  });

  app.put('/api/users/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const targetId = Number(req.params.id);
    const existing = db.prepare('SELECT user_id, username, role FROM users WHERE user_id = ?').get(targetId) as
      | { user_id: number; username: string; role: UserRole }
      | undefined;
    if (!existing) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }

    const fullName = sanitizeText(req.body?.full_name);
    const username = sanitizeText(req.body?.username).toLowerCase();
    const phoneNumber = sanitizeText(req.body?.phone_number);
    const role = sanitizeText(req.body?.role) as UserRole;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 3 || !/^[0-9+\-\s]{8,15}$/.test(phoneNumber)) {
      res.status(422).json({ success: false, message: 'Nama lengkap atau nomor telepon tidak valid.' });
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      res.status(422).json({ success: false, message: 'Format username tidak valid.' });
      return;
    }
    if (!['ADMIN', 'PETUGAS', 'PELAPOR'].includes(role)) {
      res.status(422).json({ success: false, message: 'Peran pengguna tidak valid.' });
      return;
    }

    const dup = db
      .prepare('SELECT user_id FROM users WHERE phone_number = ? AND user_id != ?')
      .get(phoneNumber, targetId);
    if (dup) {
      res.status(409).json({ success: false, message: 'Nomor telepon sudah dipakai akun lain.' });
      return;
    }
    const duplicateUsername = db
      .prepare('SELECT user_id FROM users WHERE username = ? AND user_id != ?')
      .get(username, targetId);
    if (duplicateUsername) {
      res.status(409).json({ success: false, message: 'Username sudah digunakan akun lain.' });
      return;
    }
    if (
      isDemoUsername(existing.username, existing.role) &&
      (username !== existing.username || role !== existing.role)
    ) {
      res.status(422).json({ success: false, message: 'Username dan peran akun demo tidak dapat diubah.' });
      return;
    }

    if (password) {
      if (password.length < 6) {
        res.status(422).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
        return;
      }
      db.prepare('UPDATE users SET username = ?, full_name = ?, phone_number = ?, role = ?, password = ? WHERE user_id = ?').run(
        username,
        fullName,
        phoneNumber,
        role,
        hashPassword(password),
        targetId
      );
    } else {
      db.prepare('UPDATE users SET username = ?, full_name = ?, phone_number = ?, role = ? WHERE user_id = ?').run(
        username,
        fullName,
        phoneNumber,
        role,
        targetId
      );
    }

    const updated = db
      .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
      .get(targetId);

    res.json({ success: true, data: updated });
  });

  app.delete('/api/users/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const targetId = Number(req.params.id);
    if (targetId === req.user!.user_id) {
      res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif.' });
      return;
    }
    try {
      const info = db.prepare('DELETE FROM users WHERE user_id = ?').run(targetId);
      if (info.changes === 0) {
        res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
        return;
      }
      res.json({ success: true, message: 'Pengguna berhasil dihapus.' });
    } catch {
      res.status(409).json({
        success: false,
        message: 'Pengguna tidak dapat dihapus karena masih memiliki catatan riwayat perbaikan.',
      });
    }
  });

  // ===========================================================================
  // PJU MANAGEMENT
  // ===========================================================================
  app.get('/api/pju', requireAuth, (req: Request, res: Response) => {
    const search = sanitizeText(req.query.search);
    const road = sanitizeText(req.query.road_name);
    const condition = sanitizeText(req.query.condition_status);

    let sql = 'SELECT * FROM pju WHERE 1=1';
    const params: unknown[] = [];

    if (search) {
      sql += ' AND (pju_code LIKE ? OR road_name LIKE ? OR address LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (road) {
      sql += ' AND road_name = ?';
      params.push(road);
    }
    if (condition && ['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'].includes(condition)) {
      sql += ' AND condition_status = ?';
      params.push(condition);
    }
    sql += ' ORDER BY pju_code ASC';

    const rows = db.prepare(sql).all(...params);
    res.json({ success: true, data: rows });
  });

  app.get('/api/pju/:id', requireAuth, (req: Request, res: Response) => {
    const row = db.prepare('SELECT * FROM pju WHERE pju_id = ?').get(Number(req.params.id));
    if (!row) {
      res.status(404).json({ success: false, message: 'Data PJU tidak ditemukan.' });
      return;
    }
    res.json({ success: true, data: row });
  });

  app.post('/api/pju', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const pjuCode = sanitizeText(req.body?.pju_code).toUpperCase();
    const roadName = sanitizeText(req.body?.road_name);
    const address = sanitizeText(req.body?.address);
    const condition = sanitizeText(req.body?.condition_status) || 'BAIK';
    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);

    if (!pjuCode || !roadName || !address) {
      res.status(422).json({ success: false, message: 'Kode PJU, nama jalan, dan alamat wajib diisi.' });
      return;
    }
    if (!['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'].includes(condition)) {
      res.status(422).json({ success: false, message: 'Status kondisi PJU tidak valid.' });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(422).json({ success: false, message: 'Koordinat lintang dan bujur tidak valid.' });
      return;
    }

    const dup = db.prepare('SELECT pju_id FROM pju WHERE pju_code = ?').get(pjuCode);
    if (dup) {
      res.status(409).json({ success: false, message: `Kode PJU ${pjuCode} sudah terdaftar.` });
      return;
    }

    const result = db
      .prepare(
        'INSERT INTO pju (pju_code, address, road_name, condition_status, latitude, longitude, is_demo_sample) VALUES (?, ?, ?, ?, ?, ?, 0)'
      )
      .run(pjuCode, address, roadName, condition, lat, lng);

    const created = db.prepare('SELECT * FROM pju WHERE pju_id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ success: true, data: created });
  });

  app.put('/api/pju/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT pju_id FROM pju WHERE pju_id = ?').get(id);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Data PJU tidak ditemukan.' });
      return;
    }

    const pjuCode = sanitizeText(req.body?.pju_code).toUpperCase();
    const roadName = sanitizeText(req.body?.road_name);
    const address = sanitizeText(req.body?.address);
    const condition = sanitizeText(req.body?.condition_status);
    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);

    if (!pjuCode || !roadName || !address) {
      res.status(422).json({ success: false, message: 'Kode PJU, nama jalan, dan alamat wajib diisi.' });
      return;
    }
    if (!['BAIK', 'RUSAK', 'DALAM_PERBAIKAN'].includes(condition)) {
      res.status(422).json({ success: false, message: 'Status kondisi PJU tidak valid.' });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(422).json({ success: false, message: 'Koordinat lintang dan bujur tidak valid.' });
      return;
    }

    const dup = db.prepare('SELECT pju_id FROM pju WHERE pju_code = ? AND pju_id != ?').get(pjuCode, id);
    if (dup) {
      res.status(409).json({ success: false, message: `Kode PJU ${pjuCode} sudah digunakan.` });
      return;
    }

    db.prepare(
      'UPDATE pju SET pju_code = ?, address = ?, road_name = ?, condition_status = ?, latitude = ?, longitude = ? WHERE pju_id = ?'
    ).run(pjuCode, address, roadName, condition, lat, lng, id);

    const updated = db.prepare('SELECT * FROM pju WHERE pju_id = ?').get(id);
    res.json({ success: true, data: updated });
  });

  app.delete('/api/pju/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM pju WHERE pju_id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ success: false, message: 'Data PJU tidak ditemukan.' });
      return;
    }
    res.json({ success: true, message: 'Data PJU berhasil dihapus.' });
  });

  // ===========================================================================
  // DAMAGE CATEGORIES (jenis_kerusakan)
  // ===========================================================================
  app.get('/api/damage-types', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM jenis_kerusakan ORDER BY damage_type_id ASC').all();
    res.json({ success: true, data: rows });
  });

  app.post('/api/damage-types', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const name = sanitizeText(req.body?.damage_name);
    const description = sanitizeText(req.body?.description);

    if (name.length < 3) {
      res.status(422).json({ success: false, message: 'Nama kategori kerusakan minimal 3 karakter.' });
      return;
    }

    const result = db
      .prepare('INSERT INTO jenis_kerusakan (damage_name, description) VALUES (?, ?)')
      .run(name, description);

    const created = db
      .prepare('SELECT * FROM jenis_kerusakan WHERE damage_type_id = ?')
      .get(Number(result.lastInsertRowid));
    res.status(201).json({ success: true, data: created });
  });

  app.put('/api/damage-types/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const name = sanitizeText(req.body?.damage_name);
    const description = sanitizeText(req.body?.description);

    if (name.length < 3) {
      res.status(422).json({ success: false, message: 'Nama kategori kerusakan minimal 3 karakter.' });
      return;
    }

    const info = db
      .prepare('UPDATE jenis_kerusakan SET damage_name = ?, description = ? WHERE damage_type_id = ?')
      .run(name, description, id);

    if (info.changes === 0) {
      res.status(404).json({ success: false, message: 'Kategori kerusakan tidak ditemukan.' });
      return;
    }
    const updated = db.prepare('SELECT * FROM jenis_kerusakan WHERE damage_type_id = ?').get(id);
    res.json({ success: true, data: updated });
  });

  app.delete('/api/damage-types/:id', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    try {
      const info = db.prepare('DELETE FROM jenis_kerusakan WHERE damage_type_id = ?').run(id);
      if (info.changes === 0) {
        res.status(404).json({ success: false, message: 'Kategori kerusakan tidak ditemukan.' });
        return;
      }
      res.json({ success: true, message: 'Kategori kerusakan berhasil dihapus.' });
    } catch {
      res.status(409).json({
        success: false,
        message: 'Kategori tidak dapat dihapus karena sedang digunakan pada laporan kerusakan.',
      });
    }
  });

  // ===========================================================================
  // DAMAGE REPORTS (laporan_kerusakan)
  // ===========================================================================
  const reportBaseSelect = `
    SELECT
      lr.report_id,
      lr.pju_id,
      lr.user_id,
      lr.assigned_officer_id,
      lr.damage_type_id,
      lr.description,
      lr.evidence_photo_url,
      lr.report_date,
      lr.status,
      lr.withdrawal_reason,
      lr.withdrawn_at,
      lr.withdrawn_by,
      lr.withdrawn_by_name,
      p.pju_code,
      p.road_name,
      p.address AS pju_address,
      p.condition_status AS pju_condition,
      p.latitude,
      p.longitude,
      u.full_name AS reporter_name,
      u.phone_number AS reporter_phone,
      o.full_name AS officer_name,
      o.phone_number AS officer_phone,
      jk.damage_name,
      rp.repair_id,
      rp.repair_date,
      rp.repair_description
    FROM laporan_kerusakan lr
    JOIN pju p ON p.pju_id = lr.pju_id
    JOIN users u ON u.user_id = lr.user_id
    LEFT JOIN users o ON o.user_id = lr.assigned_officer_id
    JOIN jenis_kerusakan jk ON jk.damage_type_id = lr.damage_type_id
    LEFT JOIN riwayat_perbaikan rp ON rp.report_id = lr.report_id
  `;

  app.get('/api/reports/my-reports', requireAuth, requireRole('PELAPOR'), (req: Request, res: Response) => {
    const rows = db
      .prepare(`${reportBaseSelect} WHERE lr.user_id = ? ORDER BY lr.report_date DESC, lr.report_id DESC`)
      .all(req.user!.user_id);
    res.json({ success: true, data: rows });
  });

  app.get('/api/reports', requireAuth, requireRole('ADMIN', 'PETUGAS'), (req: Request, res: Response) => {
    const search = sanitizeText(req.query.search);
    const status = sanitizeText(req.query.status);
    const damageTypeId = Number(req.query.damage_type_id || 0);
    const dateFilter = sanitizeText(req.query.date);

    let sql = `${reportBaseSelect} WHERE 1=1`;
    const params: unknown[] = [];

    // Petugas can also access withdrawn reports as read-only archive records.
    if (req.user!.role === 'PETUGAS') {
      sql += " AND (lr.assigned_officer_id = ? OR lr.status = 'DITARIK')";
      params.push(req.user!.user_id);
    }

    if (search) {
      sql += ` AND (
        p.pju_code LIKE ? OR p.road_name LIKE ? OR u.full_name LIKE ?
        OR lr.description LIKE ? OR lr.withdrawal_reason LIKE ? OR lr.withdrawn_by_name LIKE ?
      )`;
      const like = `%${search}%`;
      params.push(like, like, like, like, like, like);
    }
    if (status && ['MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK', 'DITARIK'].includes(status)) {
      sql += ' AND lr.status = ?';
      params.push(status);
    }
    if (damageTypeId > 0) {
      sql += ' AND lr.damage_type_id = ?';
      params.push(damageTypeId);
    }
    if (dateFilter) {
      sql += ' AND date(lr.report_date) = date(?)';
      params.push(dateFilter);
    }

    sql += ' ORDER BY lr.report_date DESC, lr.report_id DESC';
    const rows = db.prepare(sql).all(...params);
    res.json({ success: true, data: rows });
  });

  app.get('/api/reports/:id', requireAuth, (req: Request, res: Response) => {
    const reportId = Number(req.params.id);
    const row = db.prepare(`${reportBaseSelect} WHERE lr.report_id = ?`).get(reportId) as
      | { user_id: number; assigned_officer_id: number | null; status: string }
      | undefined;

    if (!row) {
      res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
      return;
    }

    if (
      req.user!.role === 'PELAPOR' &&
      row.user_id !== req.user!.user_id
    ) {
      res.status(403).json({ success: false, message: 'Anda tidak berhak melihat laporan pengguna lain.' });
      return;
    }
    if (
      req.user!.role === 'PETUGAS' &&
      row.assigned_officer_id !== req.user!.user_id &&
      row.status !== 'DITARIK'
    ) {
      res.status(403).json({ success: false, message: 'Laporan ini tidak ditugaskan kepada Anda.' });
      return;
    }

    res.json({ success: true, data: row });
  });

  app.post('/api/reports', requireAuth, requireRole('PELAPOR'), (req: Request, res: Response) => {
    upload.single('evidence_photo')(req, res, (err) => {
      if (err) {
        res.status(400).json({ success: false, message: err.message });
        return;
      }

      const pjuId = Number(req.body?.pju_id);
      const damageTypeId = Number(req.body?.damage_type_id);
      const description = sanitizeText(req.body?.description);

      if (!pjuId || !damageTypeId || description.length < 10) {
        res.status(422).json({
          success: false,
          message: 'Pilih titik PJU, kategori kerusakan, dan isi deskripsi minimal 10 karakter.',
        });
        return;
      }

      const pjuExists = db.prepare('SELECT pju_id, condition_status FROM pju WHERE pju_id = ?').get(pjuId) as
        | { pju_id: number; condition_status: string }
        | undefined;
      if (!pjuExists) {
        res.status(404).json({ success: false, message: 'Titik PJU tidak ditemukan.' });
        return;
      }

      const typeExists = db
        .prepare('SELECT damage_type_id FROM jenis_kerusakan WHERE damage_type_id = ?')
        .get(damageTypeId);
      if (!typeExists) {
        res.status(404).json({ success: false, message: 'Kategori kerusakan tidak ditemukan.' });
        return;
      }

      const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

      const createTx = db.transaction(() => {
        const result = db
          .prepare(
            "INSERT INTO laporan_kerusakan (pju_id, user_id, damage_type_id, description, evidence_photo_url, status) VALUES (?, ?, ?, ?, ?, 'MENUNGGU')"
          )
          .run(pjuId, req.user!.user_id, damageTypeId, description, photoUrl);

        if (pjuExists.condition_status === 'BAIK') {
          db.prepare("UPDATE pju SET condition_status = 'RUSAK' WHERE pju_id = ?").run(pjuId);
        }

        return Number(result.lastInsertRowid);
      });

      const reportId = createTx();
      const created = db.prepare(`${reportBaseSelect} WHERE lr.report_id = ?`).get(reportId);
      res.status(201).json({
        success: true,
        message: 'Laporan kerusakan berhasil dikirim dengan status MENUNGGU.',
        data: created,
      });
    });
  });

  app.post('/api/reports/:id/withdraw', requireAuth, requireRole('PELAPOR'), (req: Request, res: Response) => {
    const reportId = Number(req.params.id);
    const reason = sanitizeText(req.body?.withdrawal_reason);

    if (!Number.isSafeInteger(reportId) || reportId < 1) {
      res.status(422).json({ success: false, message: 'ID laporan tidak valid.' });
      return;
    }
    if (!reason) {
      res.status(422).json({ success: false, message: 'Alasan penarikan wajib diisi.' });
      return;
    }

    const report = db
      .prepare('SELECT report_id, user_id, status FROM laporan_kerusakan WHERE report_id = ?')
      .get(reportId) as { report_id: number; user_id: number; status: string } | undefined;
    if (!report) {
      res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
      return;
    }
    if (report.user_id !== req.user!.user_id) {
      res.status(403).json({ success: false, message: 'Anda hanya dapat menarik laporan milik sendiri.' });
      return;
    }
    if (report.status !== 'MENUNGGU') {
      res.status(409).json({
        success: false,
        message: 'Hanya laporan berstatus MENUNGGU yang dapat ditarik.',
      });
      return;
    }

    const result = db
      .prepare(
        `UPDATE laporan_kerusakan
         SET status = 'DITARIK', withdrawal_reason = ?, withdrawn_at = CURRENT_TIMESTAMP,
             withdrawn_by = ?, withdrawn_by_name = ?
         WHERE report_id = ? AND user_id = ? AND status = 'MENUNGGU'`
      )
      .run(reason, req.user!.user_id, req.user!.full_name, reportId, req.user!.user_id);
    if (result.changes !== 1) {
      res.status(409).json({
        success: false,
        message: 'Status laporan telah berubah. Muat ulang riwayat dan coba kembali.',
      });
      return;
    }

    const updated = db.prepare(`${reportBaseSelect} WHERE lr.report_id = ?`).get(reportId);
    res.json({
      success: true,
      message: 'Laporan berhasil ditarik.',
      data: updated,
    });
  });

  app.put('/api/reports/:id/assign', requireAuth, requireRole('ADMIN'), (req: Request, res: Response) => {
    const reportId = Number(req.params.id);
    const officerId = Number(req.body?.officer_id);

    const report = db.prepare('SELECT report_id, pju_id, status FROM laporan_kerusakan WHERE report_id = ?').get(reportId) as
      | { report_id: number; pju_id: number; status: string }
      | undefined;
    if (!report) {
      res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
      return;
    }

    if (report.status !== 'MENUNGGU') {
      res.status(400).json({ success: false, message: 'Hanya laporan berstatus MENUNGGU yang dapat ditugaskan.' });
      return;
    }

    const officer = db
      .prepare("SELECT user_id, full_name FROM users WHERE user_id = ? AND role = 'PETUGAS'")
      .get(officerId) as { user_id: number; full_name: string } | undefined;
    if (!officer) {
      res.status(422).json({ success: false, message: 'Petugas lapangan yang dipilih tidak valid.' });
      return;
    }

    const assignTx = db.transaction(() => {
      db.prepare("UPDATE laporan_kerusakan SET assigned_officer_id = ?, status = 'DIPROSES' WHERE report_id = ?").run(
        officerId,
        reportId
      );
      db.prepare("UPDATE pju SET condition_status = 'DALAM_PERBAIKAN' WHERE pju_id = ?").run(report.pju_id);
    });
    assignTx();

    const updated = db.prepare(`${reportBaseSelect} WHERE lr.report_id = ?`).get(reportId);
    res.json({
      success: true,
      message: `Laporan ditugaskan kepada ${officer.full_name} dan berstatus DIPROSES.`,
      data: updated,
    });
  });

  app.put('/api/reports/:id/status', requireAuth, requireRole('ADMIN', 'PETUGAS'), (req: Request, res: Response) => {
    const reportId = Number(req.params.id);
    const nextStatus = sanitizeText(req.body?.status);
    const repairDescription = sanitizeText(req.body?.repair_description);
    const officerIdInput = Number(req.body?.officer_id || 0);
    const markPjuBaik = req.body?.mark_pju_baik !== false;

    if (!['MENUNGGU', 'DIPROSES', 'SELESAI'].includes(nextStatus)) {
      res.status(422).json({ success: false, message: 'Status laporan tidak valid.' });
      return;
    }

    const report = db
      .prepare('SELECT report_id, pju_id, assigned_officer_id, status FROM laporan_kerusakan WHERE report_id = ?')
      .get(reportId) as
      | { report_id: number; pju_id: number; assigned_officer_id: number | null; status: string }
      | undefined;

    if (!report) {
      res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
      return;
    }

    if (req.user!.role === 'PETUGAS' && report.assigned_officer_id !== req.user!.user_id) {
      res.status(403).json({ success: false, message: 'Anda hanya dapat memperbarui laporan yang ditugaskan kepada Anda.' });
      return;
    }

    if (report.status === 'SELESAI') {
      res.status(400).json({
        success: false,
        message: 'Laporan yang sudah berstatus SELESAI tidak dapat diubah kembali untuk menjaga integritas riwayat.',
      });
      return;
    }
    if (report.status === 'DITARIK' || report.status === 'DITOLAK') {
      res.status(400).json({ success: false, message: 'Laporan yang ditarik atau ditolak tidak dapat diproses.' });
      return;
    }

    if (nextStatus === 'DIPROSES') {
      const officerId = req.user!.role === 'PETUGAS' ? req.user!.user_id : officerIdInput || report.assigned_officer_id;
      if (!officerId) {
        res.status(422).json({
          success: false,
          message: 'Penugasan petugas lapangan wajib dipilih saat mengubah status ke DIPROSES.',
        });
        return;
      }

      const officerValid = db
        .prepare("SELECT user_id FROM users WHERE user_id = ? AND role = 'PETUGAS'")
        .get(officerId);
      if (!officerValid) {
        res.status(422).json({ success: false, message: 'Petugas lapangan tidak valid.' });
        return;
      }

      const tx = db.transaction(() => {
        db.prepare("UPDATE laporan_kerusakan SET status = 'DIPROSES', assigned_officer_id = ? WHERE report_id = ?").run(
          officerId,
          reportId
        );
        db.prepare("UPDATE pju SET condition_status = 'DALAM_PERBAIKAN' WHERE pju_id = ?").run(report.pju_id);
      });
      tx();
    } else if (nextStatus === 'SELESAI') {
      if (repairDescription.length < 10) {
        res.status(422).json({
          success: false,
          message: 'Deskripsi tindakan perbaikan minimal 10 karakter wajib diisi saat menyelesaikan laporan.',
        });
        return;
      }

      const duplicate = db.prepare('SELECT repair_id FROM riwayat_perbaikan WHERE report_id = ?').get(reportId);
      if (duplicate) {
        res.status(409).json({
          success: false,
          message: 'Catatan perbaikan untuk laporan ini sudah tersimpan sebelumnya.',
        });
        return;
      }

      const handledBy =
        req.user!.role === 'PETUGAS'
          ? req.user!.user_id
          : report.assigned_officer_id || officerIdInput || req.user!.user_id;

      const completeTx = db.transaction(() => {
        db.prepare(
          'INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_description) VALUES (?, ?, ?)'
        ).run(reportId, handledBy, repairDescription);

        db.prepare(
          "UPDATE laporan_kerusakan SET status = 'SELESAI', assigned_officer_id = COALESCE(assigned_officer_id, ?) WHERE report_id = ?"
        ).run(handledBy, reportId);

        if (markPjuBaik) {
          db.prepare("UPDATE pju SET condition_status = 'BAIK' WHERE pju_id = ?").run(report.pju_id);
        }
      });
      completeTx();
    } else {
      // Revert to MENUNGGU
      const tx = db.transaction(() => {
        db.prepare("UPDATE laporan_kerusakan SET status = 'MENUNGGU' WHERE report_id = ?").run(reportId);
        db.prepare("UPDATE pju SET condition_status = 'RUSAK' WHERE pju_id = ?").run(report.pju_id);
      });
      tx();
    }

    const updated = db.prepare(`${reportBaseSelect} WHERE lr.report_id = ?`).get(reportId);
    res.json({ success: true, message: `Status laporan diperbarui menjadi ${nextStatus}.`, data: updated });
  });

  // ===========================================================================
  // REPAIR HISTORY (riwayat_perbaikan)
  // ===========================================================================
  const repairBaseSelect = `
    SELECT
      rp.repair_id,
      rp.report_id,
      rp.handled_by,
      rp.repair_date,
      rp.repair_description,
      lr.pju_id,
      lr.report_date,
      lr.description AS damage_description,
      p.pju_code,
      p.road_name,
      p.address AS pju_address,
      p.condition_status AS pju_condition,
      p.latitude,
      p.longitude,
      jk.damage_name,
      o.full_name AS officer_name,
      o.phone_number AS officer_phone,
      rep.full_name AS reporter_name
    FROM riwayat_perbaikan rp
    JOIN laporan_kerusakan lr ON lr.report_id = rp.report_id
    JOIN pju p ON p.pju_id = lr.pju_id
    JOIN jenis_kerusakan jk ON jk.damage_type_id = lr.damage_type_id
    JOIN users o ON o.user_id = rp.handled_by
    JOIN users rep ON rep.user_id = lr.user_id
  `;

  app.get('/api/repairs', requireAuth, requireRole('ADMIN', 'PETUGAS'), (req: Request, res: Response) => {
    const search = sanitizeText(req.query.search);
    const dateFilter = sanitizeText(req.query.date);
    const officerId = Number(req.query.officer_id || 0);

    let sql = `${repairBaseSelect} WHERE 1=1`;
    const params: unknown[] = [];

    if (req.user!.role === 'PETUGAS') {
      sql += ' AND rp.handled_by = ?';
      params.push(req.user!.user_id);
    } else if (officerId > 0) {
      sql += ' AND rp.handled_by = ?';
      params.push(officerId);
    }

    if (search) {
      sql += ' AND (p.pju_code LIKE ? OR p.road_name LIKE ? OR o.full_name LIKE ? OR rp.repair_description LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (dateFilter) {
      sql += ' AND date(rp.repair_date) = date(?)';
      params.push(dateFilter);
    }

    sql += ' ORDER BY rp.repair_date DESC, rp.repair_id DESC';
    const rows = db.prepare(sql).all(...params);
    res.json({ success: true, data: rows });
  });

  app.get('/api/repairs/:id', requireAuth, requireRole('ADMIN', 'PETUGAS'), (req: Request, res: Response) => {
    const row = db
      .prepare(`${repairBaseSelect} WHERE rp.repair_id = ?`)
      .get(Number(req.params.id)) as { handled_by: number } | undefined;

    if (!row) {
      res.status(404).json({ success: false, message: 'Riwayat perbaikan tidak ditemukan.' });
      return;
    }
    if (req.user!.role === 'PETUGAS' && row.handled_by !== req.user!.user_id) {
      res.status(403).json({ success: false, message: 'Anda tidak berhak mengakses catatan petugas lain.' });
      return;
    }
    res.json({ success: true, data: row });
  });

  app.post('/api/repairs', requireAuth, requireRole('ADMIN', 'PETUGAS'), (req: Request, res: Response) => {
    const reportIdInput = Number(req.body?.report_id || 0);
    const pjuIdInput = Number(req.body?.pju_id || 0);
    const damageTypeIdInput = Number(req.body?.damage_type_id || 0);
    const damageDescriptionInput = sanitizeText(req.body?.damage_description);
    const handledByInput = Number(req.body?.handled_by || 0);
    const repairDescription = sanitizeText(req.body?.repair_description);
    const markPjuBaik = req.body?.mark_pju_baik !== false;

    if (repairDescription.length < 10) {
      res.status(422).json({
        success: false,
        message: 'Deskripsi tindakan perbaikan minimal 10 karakter wajib diisi.',
      });
      return;
    }

    // Mode 1: Record repair against an existing damage report
    if (reportIdInput > 0) {
      const report = db
        .prepare('SELECT report_id, pju_id, assigned_officer_id, status FROM laporan_kerusakan WHERE report_id = ?')
        .get(reportIdInput) as
        | { report_id: number; pju_id: number; assigned_officer_id: number | null; status: string }
        | undefined;

      if (!report) {
        res.status(404).json({ success: false, message: 'Laporan tidak ditemukan.' });
        return;
      }
      if (report.status === 'DITARIK' || report.status === 'DITOLAK') {
        res.status(400).json({ success: false, message: 'Laporan yang ditarik atau ditolak tidak dapat diperbaiki.' });
        return;
      }
      if (req.user!.role === 'PETUGAS' && report.assigned_officer_id !== req.user!.user_id) {
        res.status(403).json({ success: false, message: 'Laporan ini bukan penugasan Anda.' });
        return;
      }

      const existing = db.prepare('SELECT repair_id FROM riwayat_perbaikan WHERE report_id = ?').get(reportIdInput);
      if (existing) {
        res.status(409).json({ success: false, message: 'Riwayat perbaikan untuk laporan ini sudah tercatat.' });
        return;
      }

      let handlerId = req.user!.user_id;
      if (req.user!.role === 'ADMIN') {
        if (handledByInput > 0) {
          const validHandler = db
            .prepare("SELECT user_id FROM users WHERE user_id = ? AND role IN ('PETUGAS', 'ADMIN')")
            .get(handledByInput) as { user_id: number } | undefined;
          if (!validHandler) {
            res.status(422).json({ success: false, message: 'Petugas pelaksana yang dipilih tidak valid.' });
            return;
          }
          handlerId = validHandler.user_id;
        } else if (report.assigned_officer_id) {
          handlerId = report.assigned_officer_id;
        }
      }

      const completeTx = db.transaction(() => {
        const info = db
          .prepare('INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_description) VALUES (?, ?, ?)')
          .run(reportIdInput, handlerId, repairDescription);

        db.prepare(
          "UPDATE laporan_kerusakan SET status = 'SELESAI', assigned_officer_id = COALESCE(assigned_officer_id, ?) WHERE report_id = ?"
        ).run(handlerId, reportIdInput);

        if (markPjuBaik) {
          db.prepare("UPDATE pju SET condition_status = 'BAIK' WHERE pju_id = ?").run(report.pju_id);
        }

        return Number(info.lastInsertRowid);
      });

      const repairId = completeTx();
      const created = db.prepare(`${repairBaseSelect} WHERE rp.repair_id = ?`).get(repairId);
      res.status(201).json({ success: true, message: 'Perbaikan berhasil dicatat dan diselesaikan.', data: created });
      return;
    }

    // Mode 2 (ADMIN only): Direct maintenance/repair activity on a PJU point
    if (req.user!.role !== 'ADMIN') {
      res.status(422).json({ success: false, message: 'ID laporan wajib dipilih.' });
      return;
    }

    if (!pjuIdInput || !damageTypeIdInput) {
      res.status(422).json({
        success: false,
        message: 'Pilih titik PJU dan kategori penanganan/kerusakan terlebih dahulu.',
      });
      return;
    }

    const pjuExists = db.prepare('SELECT pju_id FROM pju WHERE pju_id = ?').get(pjuIdInput);
    if (!pjuExists) {
      res.status(404).json({ success: false, message: 'Titik PJU tidak ditemukan.' });
      return;
    }
    const typeExists = db
      .prepare('SELECT damage_type_id, damage_name FROM jenis_kerusakan WHERE damage_type_id = ?')
      .get(damageTypeIdInput) as { damage_type_id: number; damage_name: string } | undefined;
    if (!typeExists) {
      res.status(404).json({ success: false, message: 'Kategori kerusakan tidak ditemukan.' });
      return;
    }

    let handlerId = req.user!.user_id;
    if (handledByInput > 0) {
      const validHandler = db
        .prepare("SELECT user_id FROM users WHERE user_id = ? AND role IN ('PETUGAS', 'ADMIN')")
        .get(handledByInput) as { user_id: number } | undefined;
      if (!validHandler) {
        res.status(422).json({ success: false, message: 'Petugas pelaksana yang dipilih tidak valid.' });
        return;
      }
      handlerId = validHandler.user_id;
    }

    const issueSummary =
      damageDescriptionInput.length >= 5
        ? damageDescriptionInput
        : `Temuan pemeliharaan lapangan: ${typeExists.damage_name}`;

    const directRepairTx = db.transaction(() => {
      const repInfo = db
        .prepare(
          "INSERT INTO laporan_kerusakan (pju_id, user_id, assigned_officer_id, damage_type_id, description, status) VALUES (?, ?, ?, ?, ?, 'SELESAI')"
        )
        .run(pjuIdInput, req.user!.user_id, handlerId, damageTypeIdInput, issueSummary);

      const newReportId = Number(repInfo.lastInsertRowid);
      const repairInfo = db
        .prepare('INSERT INTO riwayat_perbaikan (report_id, handled_by, repair_description) VALUES (?, ?, ?)')
        .run(newReportId, handlerId, repairDescription);

      if (markPjuBaik) {
        db.prepare("UPDATE pju SET condition_status = 'BAIK' WHERE pju_id = ?").run(pjuIdInput);
      }

      return Number(repairInfo.lastInsertRowid);
    });

    const repairId = directRepairTx();
    const created = db.prepare(`${repairBaseSelect} WHERE rp.repair_id = ?`).get(repairId);
    res.status(201).json({
      success: true,
      message: 'Aktivitas perbaikan baru berhasil dicatat ke riwayat perbaikan.',
      data: created,
    });
  });

  // ===========================================================================
  // DASHBOARD METRICS & STATISTICS
  // ===========================================================================
  app.get('/api/dashboard/admin', requireAuth, requireRole('ADMIN'), (_req: Request, res: Response) => {
    const totalPju = (db.prepare('SELECT COUNT(*) as c FROM pju').get() as { c: number }).c;
    const pjuBaik = (
      db.prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'BAIK'").get() as { c: number }
    ).c;
    const pjuRusak = (
      db.prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'RUSAK'").get() as { c: number }
    ).c;
    const pjuPerbaikan = (
      db
        .prepare("SELECT COUNT(*) as c FROM pju WHERE condition_status = 'DALAM_PERBAIKAN'")
        .get() as { c: number }
    ).c;

    const laporanMenunggu = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'MENUNGGU'")
        .get() as { c: number }
    ).c;
    const laporanDiproses = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'DIPROSES'")
        .get() as { c: number }
    ).c;
    const laporanSelesai = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE status = 'SELESAI'")
        .get() as { c: number }
    ).c;

    const damageByCategory = db
      .prepare(
        `SELECT jk.damage_name, COUNT(lr.report_id) AS total
         FROM jenis_kerusakan jk
         LEFT JOIN laporan_kerusakan lr ON lr.damage_type_id = jk.damage_type_id
         GROUP BY jk.damage_type_id, jk.damage_name
         ORDER BY total DESC, jk.damage_type_id ASC`
      )
      .all();

    const monthlyReports = db
      .prepare(
        `SELECT strftime('%Y-%m', report_date) AS month, COUNT(*) AS total
         FROM laporan_kerusakan
         GROUP BY strftime('%Y-%m', report_date)
         ORDER BY month ASC`
      )
      .all();

    const latestReports = db
      .prepare(`${reportBaseSelect} ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 6`)
      .all();

    res.json({
      success: true,
      data: {
        metrics: {
          total_pju: totalPju,
          pju_baik: pjuBaik,
          pju_rusak: pjuRusak,
          pju_dalam_perbaikan: pjuPerbaikan,
          laporan_menunggu: laporanMenunggu,
          laporan_diproses: laporanDiproses,
          laporan_selesai: laporanSelesai,
        },
        charts: {
          damage_by_category: damageByCategory,
          pju_by_condition: [
            { label: 'BAIK', total: pjuBaik },
            { label: 'RUSAK', total: pjuRusak },
            { label: 'DALAM_PERBAIKAN', total: pjuPerbaikan },
          ],
          monthly_reports: monthlyReports,
        },
        latest_reports: latestReports,
      },
    });
  });

  app.get('/api/dashboard/officer', requireAuth, requireRole('PETUGAS'), (req: Request, res: Response) => {
    const uid = req.user!.user_id;
    const totalAssigned = (
      db.prepare('SELECT COUNT(*) as c FROM laporan_kerusakan WHERE assigned_officer_id = ?').get(uid) as {
        c: number;
      }
    ).c;
    const menunggu = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM laporan_kerusakan WHERE assigned_officer_id = ? AND status = 'MENUNGGU'"
        )
        .get(uid) as { c: number }
    ).c;
    const diproses = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM laporan_kerusakan WHERE assigned_officer_id = ? AND status = 'DIPROSES'"
        )
        .get(uid) as { c: number }
    ).c;
    const selesai = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM laporan_kerusakan WHERE assigned_officer_id = ? AND status = 'SELESAI'"
        )
        .get(uid) as { c: number }
    ).c;

    const assignedReports = db
      .prepare(
        `${reportBaseSelect} WHERE lr.assigned_officer_id = ? OR lr.status = 'DITARIK'
         ORDER BY lr.report_date DESC, lr.report_id DESC`
      )
      .all(uid);

    const recentRepairs = db
      .prepare(`${repairBaseSelect} WHERE rp.handled_by = ? ORDER BY rp.repair_date DESC LIMIT 5`)
      .all(uid);

    res.json({
      success: true,
      data: {
        metrics: {
          total_assigned: totalAssigned,
          menunggu,
          diproses,
          selesai,
        },
        assigned_reports: assignedReports,
        recent_repairs: recentRepairs,
      },
    });
  });

  app.get('/api/dashboard/reporter', requireAuth, requireRole('PELAPOR'), (req: Request, res: Response) => {
    const uid = req.user!.user_id;
    const total = (
      db.prepare('SELECT COUNT(*) as c FROM laporan_kerusakan WHERE user_id = ?').get(uid) as { c: number }
    ).c;
    const menunggu = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE user_id = ? AND status = 'MENUNGGU'")
        .get(uid) as { c: number }
    ).c;
    const diproses = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE user_id = ? AND status = 'DIPROSES'")
        .get(uid) as { c: number }
    ).c;
    const selesai = (
      db
        .prepare("SELECT COUNT(*) as c FROM laporan_kerusakan WHERE user_id = ? AND status = 'SELESAI'")
        .get(uid) as { c: number }
    ).c;

    const myReports = db
      .prepare(`${reportBaseSelect} WHERE lr.user_id = ? ORDER BY lr.report_date DESC, lr.report_id DESC LIMIT 6`)
      .all(uid);

    res.json({
      success: true,
      data: {
        metrics: { total, menunggu, diproses, selesai },
        recent_reports: myReports,
      },
    });
  });

  app.get('/api/dashboard/statistics', requireAuth, requireRole('ADMIN'), (_req: Request, res: Response) => {
    const byRoad = db
      .prepare(
        `SELECT
           p.road_name,
           COUNT(DISTINCT p.pju_id) AS total_pju,
           SUM(CASE WHEN p.condition_status = 'BAIK' THEN 1 ELSE 0 END) AS pju_baik,
           SUM(CASE WHEN p.condition_status = 'RUSAK' THEN 1 ELSE 0 END) AS pju_rusak,
           SUM(CASE WHEN p.condition_status = 'DALAM_PERBAIKAN' THEN 1 ELSE 0 END) AS pju_perbaikan,
           COUNT(DISTINCT lr.report_id) AS total_reports
         FROM pju p
         LEFT JOIN laporan_kerusakan lr ON lr.pju_id = p.pju_id
         GROUP BY p.road_name
         ORDER BY total_reports DESC, total_pju DESC`
      )
      .all();

    const byOfficer = db
      .prepare(
        `SELECT
           u.user_id,
           u.full_name,
           u.phone_number,
           COUNT(DISTINCT lr.report_id) AS assigned_count,
           COUNT(DISTINCT rp.repair_id) AS completed_repairs
         FROM users u
         LEFT JOIN laporan_kerusakan lr ON lr.assigned_officer_id = u.user_id
         LEFT JOIN riwayat_perbaikan rp ON rp.handled_by = u.user_id
         WHERE u.role = 'PETUGAS'
         GROUP BY u.user_id, u.full_name, u.phone_number
         ORDER BY completed_repairs DESC`
      )
      .all();

    res.json({ success: true, data: { by_road: byRoad, by_officer: byOfficer } });
  });

  // ===========================================================================
  // PHP 8.1+ / MYSQL 8.0 LARAGON ARCHIVE EXPORT
  // ===========================================================================
  app.get('/api/export/php-laragon', requireAuth, requireRole('ADMIN'), async (_req: Request, res: Response) => {
    try {
      const zipBuffer = await generatePhpLaragonZip();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="pju-sungailiat-php-laragon.zip"');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ success: false, message: 'Gagal membuat arsip kode PHP/MySQL.' });
    }
  });
}
