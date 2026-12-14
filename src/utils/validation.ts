import { z } from 'zod';

/**
 * Zod validation schemas (Phase 1 foundation).
 * Kept decoupled from UI components for reuse across forms and future API boundaries.
 */

export const brandIdSchema = z.enum(['tbh', 'bawaal', 'crave-it']);

export const outletStatusSchema = z.enum(['open', 'paused', 'maintenance']);

export const outletConfigSchema = z.object({
  name: z.string().min(3, 'Outlet name must be at least 3 characters'),
  brandId: brandIdSchema,
  area: z.string().min(2, 'Area is required'),
  city: z.string().min(2, 'City is required'),
  avgPrepMinutes: z.number().int().min(5).max(120),
  status: outletStatusSchema,
});

export type OutletConfigInput = z.infer<typeof outletConfigSchema>;
