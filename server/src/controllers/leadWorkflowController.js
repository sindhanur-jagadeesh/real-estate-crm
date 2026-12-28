import mongoose from 'mongoose';
import Lead, { ACCEPTABLE_LEAD_STATUSES } from '../models/lead.js';
import Property from '../models/property.js';
import Lease from '../models/lease.js';
import Transaction from '../models/transaction.js';
import { emitChange } from '../socket.js';

/**
 * Accept a lead — workflow automation.
 *
 * Transitions the lead to ACCEPTED and auto-creates the dependent
 * Lease + Transaction documents (one of each). This removes the manual
 * double-entry step from the agent workflow.
 *
 * Guards:
 *  - lead id must be a valid ObjectId (400)
 *  - lead must exist (404)
 *  - lead must not already be accepted or converted (409)
 *  - lead must be in an acceptable status: New, Contacted, or Qualified (409)
 *  - the lead's propertyOfInterest must exist (400)
 *  - the property must not be Sold (400)
 */
function isTransactionUnsupported(err) {
  return (
    err?.code === 20 ||
    err?.codeName === 'IllegalOperation' ||
    /Transaction numbers are only allowed on a replica set/i.test(err?.message || '')
  );
}

function isWriteConflict(err) {
  return (
    err?.code === 112 ||
    err?.codeName === 'WriteConflict' ||
    (typeof err?.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError')) ||
    err?.errorLabels?.includes?.('TransientTransactionError')
  );
}

function isDuplicateKeyError(err) {
  return err?.code === 11000;
}

async function runAcceptWorkflow(leadId, userId, session = null) {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    return { status: 400, body: { success: false, message: 'Invalid lead id' } };
  }

  const opts = session ? { session } : {};
  const leadQuery = Lead.findById(leadId);
  const existingLead = session ? await leadQuery.session(session) : await leadQuery;

  if (!existingLead) {
    return { status: 404, body: { success: false, message: 'Lead not found' } };
  }

  if (existingLead.status === 'Accepted' || existingLead.convertedAt) {
    return {
      status: 409,
      body: {
        success: false,
        message: 'This lead is already accepted — lease and transaction already exist'
      }
    };
  }

  if (!ACCEPTABLE_LEAD_STATUSES.includes(existingLead.status)) {
    return {
      status: 409,
      body: {
        success: false,
        message: `Cannot accept a lead with status ${existingLead.status}`
      }
    };
  }

  if (!existingLead.propertyOfInterest) {
    return {
      status: 400,
      body: {
        success: false,
        message: 'Lead must have a property of interest before it can be accepted'
      }
    };
  }

  const existingLeaseQuery = Lease.exists({ lead: existingLead._id });
  const existingLease = session ? await existingLeaseQuery.session(session) : await existingLeaseQuery;
  if (existingLease) {
    return {
      status: 409,
      body: {
        success: false,
        message: 'This lead already has an associated lease and cannot be converted again'
      }
    };
  }

  const propQuery = Property.findById(existingLead.propertyOfInterest);
  const property = session ? await propQuery.session(session) : await propQuery;

  if (!property) {
    return {
      status: 400,
      body: { success: false, message: 'The property of interest no longer exists' }
    };
  }

  if (property.status === 'Sold') {
    return {
      status: 400,
      body: { success: false, message: 'Cannot accept — this property has already been sold' }
    };
  }

  const prevLeadStatus = existingLead.status;
  const prevPropertyStatus = property.status;
  const acceptedAt = new Date();

  // Atomically claim the lead before creating dependent records so concurrent requests cannot double-create.
  const lead = await Lead.findOneAndUpdate(
    { _id: leadId, status: { $in: ACCEPTABLE_LEAD_STATUSES }, convertedAt: null },
    { $set: { status: 'Accepted', convertedAt: acceptedAt } },
    { new: true, ...opts }
  );

  if (!lead) {
    return {
      status: 409,
      body: {
        success: false,
        message: 'This lead is already accepted — lease and transaction already exist'
      }
    };
  }

  // For Rent listings, price is treated as monthly rent; for Sale, derive an annualized monthly figure.
  const monthlyRent =
    property.purpose === 'Rent' ? Math.round(property.price) : Math.round(property.price / 12);
  const startDate = acceptedAt;
  const endDate = new Date(startDate);
  endDate.setFullYear(endDate.getFullYear() + 1);

  const createOpts = session ? { session } : undefined;
  const saveOpts = session ? { session } : undefined;

  let createdLease = null;
  let createdTransaction = null;

  try {
    const leaseDocs = await Lease.create(
      [
        {
          lead: lead._id,
          property: property._id,
          tenantName: lead.name,
          tenantPhone: lead.phone || '',
          startDate,
          endDate,
          monthlyRent,
          deposit: monthlyRent,
          status: 'Active',
          createdBy: userId || null
        }
      ],
      createOpts
    );
    createdLease = leaseDocs[0];

    const txDocs = await Transaction.create(
      [
        {
          lead: lead._id,
          property: property._id,
          type: 'Lease',
          origin: 'lead_acceptance',
          amount: monthlyRent,
          date: startDate,
          method: 'Bank Transfer',
          status: 'Pending',
          createdBy: userId || null
        }
      ],
      createOpts
    );
    createdTransaction = txDocs[0];

    if (property.status === 'Available') {
      property.status = 'Pending';
      await property.save(saveOpts);
    }

    return {
      status: 200,
      result: { lead, lease: createdLease, transaction: createdTransaction, property }
    };
  } catch (err) {
    // Manual rollback when running without a replica-set transaction session.
    if (!session) {
      await Promise.allSettled([
        createdTransaction ? Transaction.findByIdAndDelete(createdTransaction._id) : null,
        createdLease ? Lease.findByIdAndDelete(createdLease._id) : null,
        Lead.findByIdAndUpdate(lead._id, { status: prevLeadStatus, convertedAt: null }),
        property.status !== prevPropertyStatus
          ? Property.findByIdAndUpdate(property._id, { status: prevPropertyStatus })
          : null
      ]);
    }
    throw err;
  }
}

export async function acceptLead(req, res, next) {
  let outcome;
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    outcome = await runAcceptWorkflow(req.params.id, req.user?._id, session);
    if (outcome.status !== 200) {
      await session.abortTransaction();
      return res.status(outcome.status).json(outcome.body);
    }
    await session.commitTransaction();
  } catch (err) {
    try {
      await session.abortTransaction();
    } catch {
      // Ignore abort errors if the server doesn't support transactions.
    }
    if (isWriteConflict(err) || isDuplicateKeyError(err)) {
      return res.status(409).json({
        success: false,
        message: 'Concurrent acceptance conflict — lead is already being processed'
      });
    }
    if (!isTransactionUnsupported(err)) {
      return next(err);
    }
    // Fallback for standalone MongoDB instances without a replica set.
    try {
      outcome = await runAcceptWorkflow(req.params.id, req.user?._id, null);
      if (outcome.status !== 200) {
        return res.status(outcome.status).json(outcome.body);
      }
    } catch (fallbackErr) {
      if (isDuplicateKeyError(fallbackErr)) {
        return res.status(409).json({
          success: false,
          message: 'This lead has already been converted'
        });
      }
      return next(fallbackErr);
    }
  } finally {
    session.endSession();
  }

  const { lead, lease, transaction, property } = outcome.result;
  emitChange('lead', 'updated', lead);
  emitChange('lease', 'created', lease);
  emitChange('transaction', 'created', transaction);
  emitChange('property', 'updated', property);

  res.status(200).json({
    success: true,
    data: { lead, lease, transaction, property }
  });
}
