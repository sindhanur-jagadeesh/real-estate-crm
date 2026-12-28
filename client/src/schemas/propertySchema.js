import { z } from 'zod';

/**
 * Zod schemas for the 5-step property listing wizard.
 *
 * The step schemas validate the FLAT form state (what the user types),
 * so each step can be validated independently. The final submit converts
 * the flat form into the nested API payload.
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
  price: z
    .string()
    .trim()
    .min(1, 'Price is required')
    .regex(/^\d+(\.\d+)?$/, 'Price must be a number'),
  status: z.enum(['Available', 'Pending', 'Sold', 'Leased'])
});

// Step 3 — Location
export const locationSchema = z.object({
  street: z.string().trim().max(200, 'Street cannot exceed 200 characters'),
  city: z.string().trim().min(2, 'City is required').max(100, 'City cannot exceed 100 characters'),
  state: z.string().trim().max(100, 'State cannot exceed 100 characters'),
  zip: z.string().trim().max(10, 'PIN code cannot exceed 10 characters')
});

// Step 4 — Details
export const detailsSchema = z.object({
  beds: z.string().trim().regex(/^\d*$/, 'Must be a whole number'),
  baths: z.string().trim().regex(/^\d*$/, 'Must be a whole number'),
  area: z.string().trim().regex(/^(\d+(\.\d+)?)?$/, 'Must be a number'),
  amenities: z.string().trim().max(500, 'Amenities too long')
});

// Full flat form schema (used at final submit)
export const propertyFormSchema = basicsSchema
  .merge(pricingSchema)
  .merge(locationSchema)
  .merge(detailsSchema);

// One schema per step, in order.
export const STEP_SCHEMAS = [basicsSchema, pricingSchema, locationSchema, detailsSchema];
