import { Router } from 'express';
import Lead from '../models/lead.js';
import createCrudController from '../controllers/resourceController.js';
import { acceptLead } from '../controllers/leadWorkflowController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/User.js';

const router = Router();

const controller = createCrudController(Lead, {
  searchFields: ['name', 'email', 'phone'],
  filterFields: ['status', 'source', 'assignedTo'],
  defaultSort: { createdAt: -1 },
  eventName: 'lead'
});

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole(...MANAGE_ROLES), controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

// Workflow automation: accept a lead -> auto-create Lease + Transaction.
router.post('/:id/accept', requireRole(...MANAGE_ROLES), acceptLead);

export default router;
