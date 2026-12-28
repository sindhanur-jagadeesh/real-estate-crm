import mongoose from 'mongoose';

/**
 * Transaction — a financial event (sale, lease fee, rent payment).
 * Records are also created automatically by the lead-acceptance workflow.
 */
const transactionSchema = new mongoose.Schema(
  {
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: [true, 'Lead is required']
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: [true, 'Property is required']
    },
    type: {
      type: String,
      enum: ['Sale', 'Lease', 'Rent Payment', 'Commission', 'Other'],
      required: [true, 'Transaction type is required']
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative']
    },
    date: { type: Date, default: Date.now },
    method: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'Cheque', 'UPI', 'Other'],
      default: 'Bank Transfer'
    },
    status: {
      type: String,
      enum: ['Pending', 'Completed', 'Cancelled'],
      default: 'Pending'
    },
    origin: {
      type: String,
      enum: ['manual', 'lead_acceptance'],
      default: 'manual'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

transactionSchema.index({ property: 1, status: 1, date: -1 });
// DB-level safeguard: at most one workflow-generated conversion transaction per lead,
// while still allowing multiple manual rent payments, commissions, or adjustments.
transactionSchema.index(
  { lead: 1, origin: 1 },
  { unique: true, partialFilterExpression: { origin: 'lead_acceptance' } }
);

export default mongoose.model('Transaction', transactionSchema);
