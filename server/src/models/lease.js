import mongoose from 'mongoose';

/**
 * Lease — a rental agreement between a landlord/property and a tenant.
 * Created manually or auto-created by the lead-acceptance workflow.
 */
const leaseSchema = new mongoose.Schema(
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
    tenantName: {
      type: String,
      required: [true, 'Tenant name is required'],
      trim: true
    },
    tenantPhone: { type: String, trim: true },
    startDate: { type: Date, required: [true, 'Start date is required'] },
    endDate: { type: Date, required: [true, 'End date is required'] },
    monthlyRent: {
      type: Number,
      required: [true, 'Monthly rent is required'],
      min: [0, 'Rent cannot be negative']
    },
    deposit: { type: Number, default: 0, min: [0, 'Deposit cannot be negative'] },
    status: {
      type: String,
      enum: ['Active', 'Expired', 'Terminated'],
      default: 'Active'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

leaseSchema.index({ property: 1, status: 1 });
// DB-level safeguard: each lead can generate at most one lease record.
leaseSchema.index({ lead: 1 }, { unique: true });

export default mongoose.model('Lease', leaseSchema);
