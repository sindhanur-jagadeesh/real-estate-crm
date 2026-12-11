import mongoose from 'mongoose';

/**
 * Property — a real estate listing.
 * Status drives the listing workflow (Available -> Pending -> Sold/Leased).
 */
const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    type: {
      type: String,
      enum: ['Apartment', 'Villa', 'Office', 'Land', 'Other'],
      default: 'Apartment'
    },
    purpose: {
      type: String,
      enum: ['Sale', 'Rent'],
      default: 'Sale'
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative']
    },
    status: {
      type: String,
      enum: ['Available', 'Pending', 'Sold', 'Leased'],
      default: 'Available'
    },
    address: {
      street: { type: String, trim: true },
      city: { type: String, required: [true, 'City is required'], trim: true },
      state: { type: String, trim: true },
      zip: { type: String, trim: true }
    },
    beds: { type: Number, default: 0, min: [0, 'Beds cannot be negative'] },
    baths: { type: Number, default: 0, min: [0, 'Baths cannot be negative'] },
    area: { type: Number, min: [0, 'Area cannot be negative'] }, // sqft
    amenities: { type: [String], default: [] },
    images: { type: [String], default: [] },
    listedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Listing agent is required']
    }
  },
  { timestamps: true }
);

propertySchema.index({ title: 'text', description: 'text', 'address.city': 1 });

export default mongoose.model('Property', propertySchema);
