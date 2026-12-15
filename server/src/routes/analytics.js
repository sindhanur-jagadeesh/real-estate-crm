import { Router } from 'express';
import { getKpis } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

/** GET /api/analytics/kpis — weekly KPI dashboard payload. */
router.get('/kpis', getKpis);

export default router;
