import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

export type UserRole = 'ADMIN' | 'PETUGAS' | 'PELAPOR';

export interface AuthUser {
  user_id: number;
  username: string;
  full_name: string;
  phone_number: string;
  role: UserRole;
  created_at: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`sip-pju-sungailiat-${process.cwd()}`).digest('hex');

export const SESSION_COOKIE_NAME = 'sip_pju_session';

export function signSessionToken(userId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: number;
      iat?: number;
    };
    if (!decoded.uid || typeof decoded.uid !== 'number') return null;
    // 7 days validity
    if (decoded.iat && Date.now() - decoded.iat > 7 * 24 * 60 * 60 * 1000) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}

export function setSessionCookie(req: Request, res: Response, userId: number): string {
  const token = signSessionToken(userId);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  const token = bearerToken || (typeof cookieToken === 'string' ? cookieToken : null);

  if (!token) {
    res.status(401).json({ success: false, message: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  const userId = verifySessionToken(token);
  if (!userId) {
    clearSessionCookie(req, res);
    res.status(401).json({ success: false, message: 'Sesi tidak valid atau telah kedaluwarsa.' });
    return;
  }

  const user = db
    .prepare('SELECT user_id, username, full_name, phone_number, role, created_at FROM users WHERE user_id = ?')
    .get(userId) as AuthUser | undefined;

  if (!user) {
    clearSessionCookie(req, res);
    res.status(401).json({ success: false, message: 'Akun pengguna tidak ditemukan.' });
    return;
  }

  req.user = user;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Autentikasi diperlukan.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak. Anda tidak memiliki izin untuk fitur ini.',
      });
      return;
    }
    next();
  };
}
