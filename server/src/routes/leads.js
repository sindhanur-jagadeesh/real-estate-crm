import { Router } from 'express';
import mongoose from 'mongoose';
import Lead, { ALLOWED_LEAD_TRANSITIONS, LEAD_STATUSES } from '../models/lead.js';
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

/** Prevent direct CRUD create from bypassing the transactional accept workflow or spoofing conversion. */
function guardLeadCreate(req, res, next) {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'convertedAt')) {
    delete req.body.convertedAt;
  }
  if (req.body?.status === 'Accepted') {
    return res.status(400).json({
      success: false,
      message: 'Use POST /api/leads/:id/accept to mark a lead as Accepted'
    });
  }
  next();
}

/** Enforce explicit lead lifecycle transitions and prevent clearing convertedAt. */
async function guardLeadUpdate(req, res, next) {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'convertedAt')) {
    delete req.body.convertedAt;
  }
  const nextStatus = req.body?.status;
  if (nextStatus === undefined) return next();

  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return next();
    const existing = await Lead.findById(req.params.id).select('status convertedAt');
    if (!existing) return next();

    if (nextStatus === 'Accepted' && existing.status !== 'Accepted') {
      return res.status(400).json({
        success: false,
        message: 'Use POST /api/leads/:id/accept to mark a lead as Accepted'
      });
    }

    if (!LEAD_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid lead status: ${nextStatus}`
      });
    }

    const allowed = ALLOWED_LEAD_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(409).json({
        success: false,
        message: `Invalid lead status transition: ${existing.status} -> ${nextStatus}`
      });
    }

    // Even if status somehow differed from Accepted, never allow reverting a converted lead to pre-conversion states.
    if (existing.convertedAt && !['Accepted', 'Closed'].includes(nextStatus)) {
      return res.status(409).json({
        success: false,
        message: 'Converted leads cannot be moved back to a pre-conversion status'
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
router.post('/', requireRole(...MANAGE_ROLES), guardLeadCreate, controller.create);
router.put('/:id', requireRole(...MANAGE_ROLES), guardLeadUpdate, controller.update);
router.delete('/:id', requireRole(...MANAGE_ROLES), controller.remove);

// Workflow automation: accept a lead -> auto-create Lease + Transaction.
router.post('/:id/accept', requireRole(...MANAGE_ROLES), acceptLead);

export default router;
