import { z } from 'zod';

/**
 * Shared Zod schemas for the 5-step property listing wizard.
 * Each step validates only the fields it owns; the full schema is used
 * at final submit.
 */

// Step 1 — Basics
export const basicsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Title must be at least 5 characters')
    .max(120, 'Title cannot exceed 120 characters'),
  description: z.string().trim().max(2000, 'Description cannot exceed 2000 characters'),
  type: z.enum(['Apartment', 'Villa', 'Office', 'Land', 'Other']),
  purpose: z.enum(['Sale', 'Rent'])
});

// Step 2 — Pricing & status
export const pricingSchema = z.object({
  price: z.coerce
    .number({ message: 'Price is required' })
    .min(0, 'Price cannot be negative'),
  status: z.enum(['Available', 'Pending', 'Sold', 'Leased'])
});

// Step 3 — Location
export const locationSchema = z.object({
  street: z.string().trim().max(200, 'Street cannot exceed 200 characters').optional(),
  city: z.string().trim().min(2, 'City is required').max(100, 'City cannot exceed 100 characters'),
  state: z.string().trim().max(100, 'State cannot exceed 100 characters').optional(),
  zip: z.string().trim().max(10, 'PIN code cannot exceed 10 characters').optional()
});

// Step 4 — Details
export const detailsSchema = z.object({
  beds: z.coerce.number().min(0, 'Beds cannot be negative').optional(),
  baths: z.coerce.number().min(0, 'Baths cannot be negative').optional(),
  area: z.coerce.number().min(0, 'Area cannot be negative').optional(),
  amenities: z.array(z.string()).default([])
});

// Full property schema (used on final submit)
export const propertySchema = basicsSchema
  .merge(pricingSchema)
  .merge(locationSchema)
  .merge(detailsSchema);

// Convenience: which fields belong to which step
export const STEP_FIELDS = [
  ['title', 'description', 'type', 'purpose'],
  ['price', 'status'],
  ['street', 'city', 'state', 'zip'],
  ['beds', 'baths', 'area', 'amenities']
];

export const STEP_SCHEMAS = [basicsSchema, pricingSchema, locationSchema, detailsSchema];
