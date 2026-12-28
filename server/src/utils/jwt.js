import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'token';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-secret-change-me';
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '7d';
}

/** Sign a JWT for a user (subject = user id). */
export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() });
}

/** Verify a JWT. Throws on invalid/expired. */
export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/** Cookie options for the auth token (httpOnly for security). */
export function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd, // HTTPS only in production
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
}
