import { z } from 'zod';
import type { GlobalOfferDraft } from '@/types/offers';

export const step1BasicSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Offer name must be at least 3 characters.')
    .max(80, 'Keep offer name under 80 characters.'),
  description: z
    .string()
    .trim()
    .min(6, 'Provide a concise internal description.')
    .max(240, 'Keep description under 240 characters.'),
  internalCode: z
    .string()
    .trim()
    .min(3, 'Internal code is required (min 3 chars).')
    .regex(
      /^[A-Z0-9_-]+$/,
      'Use uppercase letters, numbers, hyphens, or underscores only.'
    ),
});

export function validateWizardStep(
  step: number,
  draft: GlobalOfferDraft
): { valid: boolean; error?: string } {
  if (step === 1) {
    const parsed = step1BasicSchema.safeParse({
      name: draft.name,
      description: draft.description,
      internalCode: draft.internalCode,
    });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return { valid: false, error: firstIssue?.message ?? 'Invalid basic details.' };
    }
    return { valid: true };
  }

  if (step === 2) {
    if (draft.brandTargeting.brandIds.length === 0) {
      return { valid: false, error: 'Select at least one brand to target.' };
    }
    return { valid: true };
  }

  if (step === 3) {
    if (
      draft.outletTargeting.mode === 'selected' &&
      draft.outletTargeting.outletIds.length === 0
    ) {
      return {
        valid: false,
        error: 'Select at least one outlet or switch to "All outlets of selected brands".',
      };
    }
    return { valid: true };
  }

  if (step === 4) {
    if (
      draft.productTargeting.mode === 'categories' &&
      draft.productTargeting.categories.length === 0
    ) {
      return { valid: false, error: 'Select at least one category.' };
    }
    if (
      draft.productTargeting.mode === 'dishes' &&
      draft.productTargeting.dishIds.length === 0
    ) {
      return { valid: false, error: 'Select at least one dish.' };
    }
    return { valid: true };
  }

  if (step === 5) {
    const cfg = draft.discountConfig;
    if (cfg.kind === 'percentage') {
      if (!cfg.percentageValue || cfg.percentageValue <= 0 || cfg.percentageValue > 90) {
        return {
          valid: false,
          error: 'Percentage discount must be between 1% and 90%.',
        };
      }
    }
    if (cfg.kind === 'flat' && (!cfg.flatAmount || cfg.flatAmount <= 0)) {
      return { valid: false, error: 'Flat discount amount must exceed ₹0.' };
    }
    if (
      cfg.kind === 'product_specific' &&
      (!cfg.productDiscountAmount || cfg.productDiscountAmount <= 0)
    ) {
      return {
        valid: false,
        error: 'Product-specific discount amount must exceed ₹0.',
      };
    }
    if (
      cfg.kind === 'bogo' &&
      ((cfg.bogoBuyQty ?? 0) < 1 || (cfg.bogoGetQty ?? 0) < 1)
    ) {
      return { valid: false, error: 'BOGO buy/get quantities must be at least 1.' };
    }
    if (cfg.minOrderValue < 0) {
      return { valid: false, error: 'Minimum order value cannot be negative.' };
    }
    return { valid: true };
  }

  if (step === 6) {
    const { startDate, endDate, startTime, endTime, daysOfWeek } = draft.validity;
    if (!startDate || !endDate) {
      return { valid: false, error: 'Start and end dates are required.' };
    }
    if (endDate < startDate) {
      return { valid: false, error: 'End date must be on or after start date.' };
    }
    if (!startTime || !endTime || endTime <= startTime) {
      return { valid: false, error: 'End time must be after start time.' };
    }
    if (daysOfWeek.length === 0) {
      return { valid: false, error: 'Select at least one active day of the week.' };
    }
    return { valid: true };
  }

  return { valid: true };
}
