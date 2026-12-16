import express from 'express';
import bcrypt from 'bcryptjs';
import { STAFF_PAGES, User } from '../models/User.js';
import { BusinessSettings } from '../models/BusinessSettings.js';
import {
  AUTH_COOKIE_NAME,
  authMiddleware,
  extractTokenFromRequest,
  getCookieOptions,
  requireAdmin,
  resolveActiveUserFromToken,
  signToken,
} from '../middleware/auth.js';

const router = express.Router();

function sanitizeAllowedPages(pages, role) {
  if (role === 'admin') return [...STAFF_PAGES, 'access-control'];
  if (!Array.isArray(pages)) return [];
  return [...new Set(pages.filter((p) => STAFF_PAGES.includes(p)))];
}

function formatUserResponse(userDoc) {
  return {
    id: userDoc._id.toString(),
    _id: userDoc._id,
    name: userDoc.name,
    username: userDoc.username,
    role: userDoc.role,
    allowedPages: sanitizeAllowedPages(userDoc.allowedPages, userDoc.role),
    isActive: userDoc.isActive,
  };
}

// Public auth status check (used on app load & login screen)
router.get('/status', async (req, res, next) => {
  try {
    const [settings, userCount] = await Promise.all([
      BusinessSettings.findOne({ key: 'default' }).lean(),
      User.countDocuments({ isActive: true }),
    ]);

    const token = extractTokenFromRequest(req);
    const verifiedUser = await resolveActiveUserFromToken(token);
    const requireAuth = Boolean(settings?.requireAuth);

    return res.json({
      requireAuth,
      needsSetup: userCount === 0,
      authenticated: Boolean(verifiedUser),
      user:
        verifiedUser ||
        (!requireAuth
          ? {
              name: 'Owner',
              role: 'admin',
              isLocalMode: true,
              allowedPages: [...STAFF_PAGES, 'access-control'],
            }
          : null),
      businessName: settings?.businessName || 'MeasureBill',
    });
  } catch (err) {
    return next(err);
  }
});

// Public initial admin setup (only allowed when 0 users exist)
router.post('/setup', async (req, res, next) => {
  try {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) {
      return res.status(403).json({ error: 'Initial setup is already completed. Please sign in.' });
    }

    const { name, username, password } = req.body;
    if (!name || !username || !password) {
      return res.status(400).json({ error: 'Name, username, and password are required' });
    }
    if (String(password).length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await User.create({
      name: String(name).trim(),
      username: String(username).trim().toLowerCase(),
      passwordHash,
      role: 'admin',
      allowedPages: [...STAFF_PAGES],
      isActive: true,
    });

    await BusinessSettings.updateOne(
      { key: 'default' },
      { $set: { requireAuth: true } },
      { upsert: true }
    );

    const token = signToken(created);
    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({
      token,
      user: formatUserResponse(created),
    });
  } catch (err) {
    return next(err);
  }
});

// Public login
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    const user = await User.findOne({ username: String(username).trim().toLowerCase(), isActive: true });
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const token = signToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
    return res.json({
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    return next(err);
  }
});

// Public logout (clears auth cookie)
router.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  return res.json({ ok: true });
});

// Protected routes below
router.get('/me', authMiddleware, (req, res) => {
  return res.json({ user: req.user });
});

router.get('/users', authMiddleware, requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find({}, '-passwordHash').sort({ createdAt: 1 }).lean();
    return res.json(users.map(formatUserResponse));
  } catch (err) {
    return next(err);
  }
});

router.post('/users', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const { name, username, password, role, allowedPages } = req.body;
    if (!name || !username || !password) {
      return res.status(400).json({ error: 'Name, username, and password are required' });
    }
    if (String(password).length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    const normalized = String(username).trim().toLowerCase();
    const existing = await User.findOne({ username: normalized });
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    const nextRole = role === 'admin' ? 'admin' : 'staff';
    const nextAllowed =
      nextRole === 'admin'
        ? [...STAFF_PAGES]
        : sanitizeAllowedPages(allowedPages, 'staff');

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await User.create({
      name: String(name).trim(),
      username: normalized,
      passwordHash,
      role: nextRole,
      allowedPages: nextAllowed,
    });
    return res.status(201).json(formatUserResponse(created));
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isSelf = req.user?.id && String(req.user.id) === String(target._id);
    if (isSelf && req.body.isActive === false) {
      return res.status(400).json({ error: 'You cannot deactivate your own active account' });
    }
    if (isSelf && req.body.role === 'staff') {
      return res.status(400).json({ error: 'You cannot demote your own active admin account' });
    }

    if (req.body.name !== undefined && String(req.body.name).trim()) {
      target.name = String(req.body.name).trim();
    }
    if (req.body.role !== undefined) {
      target.role = req.body.role === 'admin' ? 'admin' : 'staff';
    }
    if (req.body.allowedPages !== undefined) {
      target.allowedPages =
        target.role === 'admin'
          ? [...STAFF_PAGES]
          : sanitizeAllowedPages(req.body.allowedPages, 'staff');
    }
    if (req.body.isActive !== undefined) {
      target.isActive = Boolean(req.body.isActive);
    }
    if (req.body.password && String(req.body.password).trim()) {
      if (String(req.body.password).length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters' });
      }
      target.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }

    await target.save();
    return res.json(formatUserResponse(target));
  } catch (err) {
    return next(err);
  }
});

router.delete('/users/:id', authMiddleware, requireAdmin, async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (req.user?.id && String(req.user.id) === String(target._id)) {
      return res.status(400).json({ error: 'You cannot delete your own active account' });
    }
    await target.deleteOne();
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
