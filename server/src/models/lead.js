import mongoose from 'mongoose';

export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Accepted', 'Rejected', 'Closed'];

// Only active pre-conversion leads may be accepted through POST /api/leads/:id/accept.
export const ACCEPTABLE_LEAD_STATUSES = ['New', 'Contacted', 'Qualified'];

// Explicit lead lifecycle transitions. Once Accepted, a lead can only stay Accepted or close —
// it can never revert to a pre-conversion status and be re-accepted. Closed is terminal.
export const ALLOWED_LEAD_TRANSITIONS = Object.freeze({
  New: ['New', 'Contacted', 'Qualified', 'Rejected', 'Closed'],
  Contacted: ['Contacted', 'Qualified', 'Rejected', 'Closed'],
  Qualified: ['Qualified', 'Contacted', 'Rejected', 'Closed'],
  Accepted: ['Accepted', 'Closed'],
  Rejected: ['Rejected', 'Contacted', 'Closed'],
  Closed: ['Closed']
});

/**
 * Lead — a prospective client.
 * Status drives the workflow: when a lead is ACCEPTED, the workflow
 * automation (Day 5) auto-creates a Lease + Transaction.
 */
const leadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    phone: {
      type: String,
      trim: true
    },
    source: {
      type: String,
      enum: ['Website', 'Referral', 'Walk-in', 'Social Media', 'Other'],
      default: 'Other'
    },
    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: 'New'
    },
    convertedAt: {
      type: Date,
      default: null
    },
    propertyOfInterest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null
    },
    notes: { type: String, trim: true, maxlength: [2000, 'Notes cannot exceed 2000 characters'] },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

leadSchema.index({ name: 'text', email: 1, status: 1 });

export default mongoose.model('Lead', leadSchema);
