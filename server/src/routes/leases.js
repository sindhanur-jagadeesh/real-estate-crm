import { Router } from 'express';
import Lease from '../models/lease.js';
import createCrudController from '../controllers/resourceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/User.js';

const router = Router();

const controller = createCrudController(Lease, {
  searchFields: ['tenantName', 'tenantPhone'],
  filterFields: ['status', 'property'],
  defaultSort: { createdAt: -1 },
  eventName: 'lease'
});

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole(...MANAGE_ROLES), controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

export default router;
