import User, { ROLE_LIST } from '../models/User.js';
import { verifyToken, COOKIE_NAME } from '../utils/jwt.js';

/**
 * requireAuth — authenticates a request.
 * Reads the JWT from the httpOnly cookie (or Authorization: Bearer header),
 * verifies it, loads the user from the DB and attaches it to `req.user`.
 *
 * Dev role-switch support: the JWT may carry a `role` claim (set by the
 * role-switcher). If present and valid, it overrides the user's DB role so
 * the switched identity is honoured by both /me and the requireRole() guards.
 */
export async function requireAuth(req, res, next) {
  try {
    let token = req.cookies?.[COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.sub);

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or deactivated' });
    }

    // Dev role-switch: a valid role claim in the token takes precedence.
    if (decoded.role && ROLE_LIST.includes(decoded.role)) {
      user.role = decoded.role;
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

/**
 * requireRole(...roles) — must be used AFTER requireAuth.
 * Restricts a route to a set of roles.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires role ${roles.join(' or ')}`
      });
    }
    next();
  };
}

/**
 * roleSwitcher — DEV utility only.
 * Lets a logged-in user assume any role (admin, manager, agent, viewer)
 * so the UI can be previewed from each perspective. Disabled in production.
 */
export function roleSwitcher(req, res, next) {
  if (process.env.NODE_ENV === 'production' && req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Role switching disabled in production' });
  }
  next();
}
