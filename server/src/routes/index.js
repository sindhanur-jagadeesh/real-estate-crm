import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.js';
import propertyRoutes from './properties.js';
import leadRoutes from './leads.js';
import leaseRoutes from './leases.js';
import transactionRoutes from './transactions.js';
import analyticsRoutes from './analytics.js';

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

// Resource routes (RBAC-protected CRUD)
router.use('/properties', propertyRoutes);
router.use('/leads', leadRoutes);
router.use('/leases', leaseRoutes);
router.use('/transactions', transactionRoutes);

// Analytics routes (weekly KPI aggregation)
router.use('/analytics', analyticsRoutes);

export default router;
