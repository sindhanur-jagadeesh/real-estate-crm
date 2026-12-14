import mongoose from 'mongoose';
import Lead from '../models/lead.js';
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
 *  - lead must exist (404)
 *  - lead must not already be accepted (409 — idempotent)
 *  - the lead's propertyOfInterest must exist (400)
 *  - the property must be available to lease (400)
 */
export async function acceptLead(req, res, next) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const lead = await Lead.findById(req.params.id).session(session);

    if (!lead) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (lead.status === 'Accepted') {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        success: false,
        message: 'This lead is already accepted — lease and transaction already exist'
      });
    }

    if (!lead.propertyOfInterest) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'Lead must have a property of interest before it can be accepted'
      });
    }

    const property = await Property.findById(lead.propertyOfInterest).session(session);

    if (!property) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'The property of interest no longer exists'
      });
    }

    // Only lease-able (not sold) properties can be accepted via workflow.
    if (property.status === 'Sold') {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        success: false,
        message: 'Cannot accept — this property has already been sold'
      });
    }

    // Auto-create the dependent Lease.
    const yearlyRent = property.price; // using listing price as annual rent
    const monthlyRent = Math.round(yearlyRent / 12);
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setFullYear(endDate.getFullYear() + 1);

    const lease = await Lease.create(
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
          createdBy: req.user?._id || null
        }
      ],
      { session }
    );

    // Auto-create the dependent Transaction (lease fee).
    const transaction = await Transaction.create(
      [
        {
          lead: lead._id,
          property: property._id,
          type: 'Lease',
          amount: monthlyRent,
          date: startDate,
          method: 'Bank Transfer',
          status: 'Pending',
          createdBy: req.user?._id || null
        }
      ],
      { session }
    );

    // Mark the lead accepted.
    lead.status = 'Accepted';
    await lead.save({ session });

    // Mark the property as pending/leased so it's not double-listed.
    if (property.status === 'Available') {
      property.status = 'Pending';
      await property.save({ session });
    }

    await session.commitTransaction();
    session.endSession();

    // Broadcast the realtime changes.
    emitChange('lead', 'updated', lead);
    emitChange('lease', 'created', lease[0]);
    emitChange('transaction', 'created', transaction[0]);
    emitChange('property', 'updated', property);

    res.status(200).json({
      success: true,
      data: {
        lead,
        lease: lease[0],
        transaction: transaction[0],
        property
      }
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    next(err);
  }
}
