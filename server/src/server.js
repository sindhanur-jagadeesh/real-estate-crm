import http from 'http';
import dotenv from 'dotenv';
import app from './app.js';
import { connectDB } from './config/db.js';
import { initSocket } from './socket.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();

  // Create the HTTP server and attach Socket.IO for realtime sync.
  const server = http.createServer(app);
  initSocket(server);

  server.listen(PORT, () => {
    console.log(`[server] Real Estate CRM API running at http://localhost:${PORT}`);
    console.log('[server] Socket.IO realtime enabled');
  });
}

start();
