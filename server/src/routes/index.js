import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.js';

const router = Router();

/**
 * Health check — reports process uptime, timestamp and database state.
 * Used by the dashboard and by deployment probes.
 */
router.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: 'ok',
    service: 'real-estate-crm-api',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    db: dbConnected ? 'connected' : 'disconnected'
  });
});

// Auth routes (register, login, me, logout, role switch)
router.use('/auth', authRoutes);

export default router;
