import mongoose from 'mongoose';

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
      enum: ['New', 'Contacted', 'Qualified', 'Accepted', 'Rejected', 'Closed'],
      default: 'New'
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
