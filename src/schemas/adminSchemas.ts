import { z } from 'zod';

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(120),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only'),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Image URL must start with http:// or https://')
    .optional(),
  isActive: z.boolean().default(true),
});

export const variantFormSchema = z.object({
  portionKey: z.enum(['half', 'full', 'single']),
  label: z.string().trim().min(1, 'Variant label is required').max(60),
  priceRupees: z.coerce.number().min(0, 'Price cannot be negative').max(100000),
  originalPriceRupees: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  isDefault: z.boolean().default(false),
});

export const productFormSchema = z.object({
  categoryId: z.string().min(1, 'Select a category'),
  sku: z.string().trim().min(2, 'SKU must be at least 2 characters').max(60),
  name: z.string().trim().min(2, 'Product name is required').max(160),
  description: z.string().trim().max(1000).default(''),
  isVeg: z.boolean().default(true),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Image URL must start with http:// or https://')
    .optional(),
  prepTimeMins: z.coerce.number().int().min(1).max(180).default(20),
  isBestseller: z.boolean().default(false),
  isChefSpecial: z.boolean().default(false),
  isSpicy: z.boolean().default(false),
  variants: z.array(variantFormSchema).min(1, 'Add at least one price variant'),
});

export const addonGroupFormSchema = z.object({
  name: z.string().trim().min(2, 'Group name required').max(100),
  minSelect: z.coerce.number().int().min(0).max(10).default(0),
  maxSelect: z.coerce.number().int().min(1).max(20).default(3),
  isRequired: z.boolean().default(false),
});

export const addonFormSchema = z.object({
  addonGroupId: z.string().min(1, 'Choose an add-on group'),
  name: z.string().trim().min(1, 'Add-on name is required').max(100),
  priceRupees: z.coerce.number().min(0, 'Price must be >= 0').max(10000),
  isVeg: z.boolean().default(true),
});

export const inventoryItemFormSchema = z.object({
  sku: z.string().trim().min(2, 'SKU is required').max(60),
  name: z.string().trim().min(2, 'Ingredient name is required').max(160),
  unit: z.string().trim().min(1, 'Unit is required').max(24).default('kg'),
  currentQty: z.coerce.number().min(0, 'Quantity cannot be negative'),
  reorderThreshold: z.coerce.number().min(0, 'Threshold cannot be negative').default(5),
});

export const staffFormSchema = z.object({
  outletId: z.string().min(1, 'Select an outlet'),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().max(20).optional().default(''),
  designation: z.string().trim().min(2, 'Role/designation is required').max(80),
  shiftLabel: z.string().trim().min(1, 'Shift label is required').max(60).default('Morning Shift'),
  isActive: z.boolean().default(true),
});

export const outletSettingsFormSchema = z.object({
  operationalStatus: z.enum(['open', 'paused', 'maintenance', 'closed']),
  supportsTakeaway: z.boolean(),
  supportsDelivery: z.boolean(),
  baseDeliveryFeeRupees: z.coerce.number().min(0).max(500),
  freeDeliveryAboveRupees: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  deliveryRadiusKm: z.coerce.number().positive().max(50),
});
