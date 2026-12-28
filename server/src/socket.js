import { Server } from 'socket.io';
import { verifyToken, COOKIE_NAME } from './utils/jwt.js';

let io = null;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const key = pair.slice(0, idx).trim();
    const val = decodeURIComponent(pair.slice(idx + 1).trim());
    cookies[key] = val;
  });
  return cookies;
}

/**
 * initSocket — attach a Socket.IO server to the HTTP server.
 * Must be called once at boot (from server.js).
 */
export function initSocket(httpServer) {
  if (io) return io;

  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true
    }
  });

  // Authenticate every socket connection using the JWT cookie or handshake token.
  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies[COOKIE_NAME] || socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Unauthorized'));
      }
      socket.user = verifyToken(token);
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[socket] client connected: ${socket.id} (${socket.user?.role || 'unknown'})`);
    socket.on('disconnect', () => {
      console.log(`[socket] client disconnected: ${socket.id}`);
    });
  });

  return io;
}

/**
 * getIO — access the Socket.IO instance from anywhere in the app.
 * Returns null before initSocket() has been called (e.g. in tests).
 */
export function getIO() {
  return io;
}

/**
 * emitChange — broadcast a realtime event to all connected clients.
 * Event names follow the convention: {resource}.{action}
 * e.g. property.created, lead.updated, transaction.deleted
 */
export function emitChange(resource, action, payload) {
  if (!io || !resource) return;
  io.emit(`${resource}.${action}`, payload);
}
