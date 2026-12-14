import { Router } from 'express';
import Property from '../models/property.js';
import createCrudController from '../controllers/resourceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/User.js';

const router = Router();

const controller = createCrudController(Property, {
  searchFields: ['title', 'description'],
  filterFields: ['status', 'type', 'purpose', 'city'],
  defaultSort: { createdAt: -1 },
  // Always record the authenticated agent as the listing agent.
  injectCreate: (req) => ({ listedBy: req.user._id }),
  eventName: 'property'
});

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole(...MANAGE_ROLES), controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

export default router;
