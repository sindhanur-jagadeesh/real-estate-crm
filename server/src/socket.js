import { Server } from 'socket.io';

let io = null;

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

  io.on('connection', (socket) => {
    console.log(`[socket] client connected: ${socket.id}`);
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
