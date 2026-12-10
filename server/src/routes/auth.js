import { Router } from 'express';
import User, { ROLES, ROLE_LIST } from '../models/User.js';
import {
  signToken,
  verifyToken,
  COOKIE_NAME,
  cookieOptions
} from '../utils/jwt.js';
import { requireAuth, requireRole, roleSwitcher } from '../middleware/auth.js';

const router = Router();

/** POST /api/auth/register — create a new account (default role: agent). */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    const user = await User.create({ name, email, password });
    const token = signToken({ sub: user._id.toString(), role: user.role });

    res.cookie(COOKIE_NAME, token, cookieOptions());
    res.status(201).json({ success: true, user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

/** POST /api/auth/login — sign in, set the JWT cookie. */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken({ sub: user._id.toString(), role: user.role });
    res.cookie(COOKIE_NAME, token, cookieOptions());

    res.json({ success: true, user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

/** GET /api/auth/me — current authenticated user. */
router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.user.toSafeJSON() });
});

/** POST /api/auth/logout — clear the auth cookie. */
router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  res.json({ success: true, message: 'Logged out' });
});

/**
 * POST /api/auth/switch-role — DEV utility.
 * Re-issues the JWT with a different role so the front-end can preview
 * each role's view. Restricted to admin in production.
 */
router.post('/switch-role', requireAuth, roleSwitcher, async (req, res, next) => {
  try {
    const { role } = req.body;

    if (!ROLE_LIST.includes(role)) {
      return res.status(400).json({ success: false, message: `Role must be one of: ${ROLE_LIST.join(', ')}` });
    }

    if (process.env.NODE_ENV === 'production' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Role switching disabled for non-admins' });
    }

    const token = signToken({ sub: req.user._id.toString(), role });
    res.cookie(COOKIE_NAME, token, cookieOptions());

    res.json({ success: true, role, message: `Role switched to ${role}` });
  } catch (err) {
    next(err);
  }
});

/** GET /api/auth/users — admin-only sample RBAC route (list users). */
router.get('/users', requireAuth, requireRole(ROLES.ADMIN, ROLES.MANAGER), async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, users: users.map((u) => u.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

export default router;
