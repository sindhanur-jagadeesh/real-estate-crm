import User, { ROLE_LIST } from '../models/User.js';
import { verifyToken, COOKIE_NAME } from '../utils/jwt.js';

/**
 * Returns true only when the development role-switcher is explicitly opted in
 * and the runtime is in development mode.
 */
export function isRoleSwitcherEnabled() {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ENABLE_ROLE_SWITCHER === 'true'
  );
}

/**
 * requireAuth — authenticates a request.
 * Reads the JWT from the httpOnly cookie (or Authorization: Bearer header),
 * verifies it, loads the user from the DB and attaches it to `req.user`.
 *
 * The database user role is always authoritative. A JWT `role` claim may only
 * override it when the development role-switcher is explicitly enabled.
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

    // Only allow JWT role-claim overrides when explicitly enabled in development.
    if (isRoleSwitcherEnabled() && decoded.role && ROLE_LIST.includes(decoded.role)) {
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
 * Disabled unless NODE_ENV=development AND ENABLE_ROLE_SWITCHER=true.
 */
export function roleSwitcher(req, res, next) {
  if (!isRoleSwitcherEnabled()) {
    return res.status(403).json({
      success: false,
      message: 'Role switching is only available when explicitly enabled in development'
    });
  }
  next();
}
