import { Router } from 'express';
import mongoose from 'mongoose';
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

/** Prevent direct CRUD create/update from bypassing the transactional accept workflow. */
function preventAcceptedStatusOnCreate(req, res, next) {
  if (req.body?.status === 'Accepted') {
    return res.status(400).json({
      success: false,
      message: 'Use POST /api/leads/:id/accept to mark a lead as Accepted'
    });
  }
  next();
}

async function preventAcceptedStatusOnUpdate(req, res, next) {
  if (req.body?.status !== 'Accepted') return next();
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return next();
    const existing = await Lead.findById(req.params.id).select('status');
    if (existing && existing.status !== 'Accepted') {
      return res.status(400).json({
        success: false,
        message: 'Use POST /api/leads/:id/accept to mark a lead as Accepted'
      });
    }
    next();
  } catch (err) {
    next(err);
  }
}

const MANAGE_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole(...MANAGE_ROLES), preventAcceptedStatusOnCreate, controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), preventAcceptedStatusOnUpdate, controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

// Workflow automation: accept a lead -> auto-create Lease + Transaction.
router.post('/:id/accept', requireRole(...MANAGE_ROLES), acceptLead);

export default router;
