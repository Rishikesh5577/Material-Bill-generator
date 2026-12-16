import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAdmin, signToken } from '../middleware/auth.js';

const router = express.Router();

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
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const token = signToken(user);
    return res.json({
      token,
      user: { id: user._id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', (req, res) => {
  return res.json({ user: req.user });
});

router.get('/users', requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find({}, '-passwordHash').sort({ createdAt: 1 }).lean();
    return res.json(users);
  } catch (err) {
    return next(err);
  }
});

router.post('/users', requireAdmin, async (req, res, next) => {
  try {
    const { name, username, password, role } = req.body;
    if (!name || !username || !password) {
      return res.status(400).json({ error: 'Name, username, and password are required' });
    }
    const normalized = String(username).trim().toLowerCase();
    const existing = await User.findOne({ username: normalized });
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: String(name).trim(),
      username: normalized,
      passwordHash,
      role: role === 'admin' ? 'admin' : 'staff',
    });
    return res.status(201).json({
      _id: created._id,
      name: created.name,
      username: created.username,
      role: created.role,
      isActive: created.isActive,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
