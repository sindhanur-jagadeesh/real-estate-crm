import { Router } from 'express';
import Transaction from '../models/transaction.js';
import createCrudController from '../controllers/resourceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/User.js';

const router = Router();

const controller = createCrudController(Transaction, {
  searchFields: [],
  filterFields: ['status', 'type', 'property'],
  defaultSort: { date: -1 },
  eventName: 'transaction'
});

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole(...MANAGE_ROLES), controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

export default router;
