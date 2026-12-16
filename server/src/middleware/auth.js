import jwt from 'jsonwebtoken';
import { BusinessSettings } from '../models/BusinessSettings.js';

const getJwtSecret = () => process.env.JWT_SECRET || 'material_billing_dev_secret_2026';

export function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), username: user.username, name: user.name, role: user.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

/**
 * Checks JWT if BusinessSettings.requireAuth is enabled.
 * Always attaches req.user when a valid Bearer token is present.
 */
export async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (token) {
      try {
        req.user = jwt.verify(token, getJwtSecret());
      } catch {
        req.user = null;
      }
    }

    const settings = await BusinessSettings.findOne({ key: 'default' }).lean();
    const requireAuth = Boolean(settings?.requireAuth);

    if (requireAuth && !req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    if (!req.user) {
      req.user = { name: 'Owner', role: 'admin', isLocalMode: true };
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
