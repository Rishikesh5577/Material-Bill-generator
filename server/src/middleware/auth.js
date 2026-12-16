import jwt from 'jsonwebtoken';
import { BusinessSettings } from '../models/BusinessSettings.js';
import { STAFF_PAGES, User } from '../models/User.js';

export const AUTH_COOKIE_NAME = 'mb_auth_token';

const getJwtSecret = () => process.env.JWT_SECRET || 'material_billing_dev_secret_2026';

export function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), username: user.username, name: user.name, role: user.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    return cookies[AUTH_COOKIE_NAME];
  }
  if (typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

export function verifyTokenSafe(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

export async function resolveActiveUserFromToken(token) {
  const decoded = verifyTokenSafe(token);
  if (!decoded?.id) return null;
  const dbUser = await User.findOne({ _id: decoded.id, isActive: true }, '-passwordHash').lean();
  if (!dbUser) return null;
  return {
    id: dbUser._id.toString(),
    username: dbUser.username,
    name: dbUser.name,
    role: dbUser.role,
    allowedPages:
      dbUser.role === 'admin'
        ? [...STAFF_PAGES, 'access-control']
        : Array.isArray(dbUser.allowedPages)
        ? dbUser.allowedPages
        : [],
  };
}

/**
 * Checks JWT if BusinessSettings.requireAuth is enabled.
 * Always attaches live req.user when a valid Bearer/cookie/query token is present.
 */
export async function authMiddleware(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    req.user = await resolveActiveUserFromToken(token);

    const settings = await BusinessSettings.findOne({ key: 'default' }).lean();
    const requireAuth = Boolean(settings?.requireAuth);

    if (requireAuth && !req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    if (!req.user) {
      req.user = {
        name: 'Owner',
        role: 'admin',
        isLocalMode: true,
        allowedPages: [...STAFF_PAGES, 'access-control'],
      };
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin permission required' });
  }
  return next();
}
