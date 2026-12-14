import * as React from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { validateWizardStep } from '@/features/offers/offerSchemas';
import { BRAND_LIST } from '@/lib/brands';
import { cn } from '@/lib/cn';
import { MOCK_CATALOG_ITEMS } from '@/services/inventory/mockCatalogAvailability';
import {
  DAYS_OF_WEEK,
  DISCOUNT_KIND_LABELS,
  formatBrandTargetingSummary,
  formatDiscountSummary,
  isOfferDateExpired,
  OFFER_STATUS_META,
  OFFER_TYPE_LABELS,
  reconcileTargetingForBrands,
} from '@/services/offers/offerRules';
import { MOCK_WORKSPACE_OUTLETS } from '@/services/workspace/mockWorkspaceData';
import type { BrandId } from '@/types/brand';
import type {
  DayOfWeek,
  DiscountKind,
  GlobalOffer,
  GlobalOfferDraft,
  OfferStatus,
  OfferType,
} from '@/types/offers';

const WIZARD_STEPS = [
  { id: 1, label: 'Basic Info' },
  { id: 2, label: 'Brands' },
  { id: 3, label: 'Outlets' },
  { id: 4, label: 'Products' },
  { id: 5, label: 'Discount' },
  { id: 6, label: 'Validity' },
  { id: 7, label: 'Review' },
] as const;

function createEmptyOfferDraft(): GlobalOfferDraft {
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  return {
    name: '',
    description: '',
    internalCode: '',
    offerType: 'promo_code',
    status: 'active',
    brandTargeting: {
      mode: 'all',
      brandIds: ['tbh', 'bawaal', 'crave-it'],
    },
    outletTargeting: {
      mode: 'all_of_selected_brands',
      outletIds: [],
      excludedOutletIds: [],
    },
    productTargeting: {
      mode: 'all',
      categories: [],
      dishIds: [],
    },
    discountConfig: {
      kind: 'percentage',
      percentageValue: 15,
      flatAmount: 75,
      productDiscountAmount: 50,
      bogoBuyQty: 1,
      bogoGetQty: 1,
      minOrderValue: 299,
      maxDiscountCap: 150,
      allowStacking: false,
      stackingGroup: '',
    },
    validity: {
      startDate: today,
      endDate: nextMonth,
      startTime: '11:00',
      endTime: '23:00',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    },
  };
}

function offerToDraft(offer: GlobalOffer): GlobalOfferDraft {
  return {
    name: offer.name,
    description: offer.description,
    internalCode: offer.internalCode,
    offerType: offer.offerType,
    status: offer.status === 'expired' || offer.status === 'archived' ? 'draft' : offer.status,
    brandTargeting: {
      mode: offer.brandTargeting.mode,
      brandIds: [...offer.brandTargeting.brandIds],
    },
    outletTargeting: {
      mode: offer.outletTargeting.mode,
      outletIds: [...offer.outletTargeting.outletIds],
      excludedOutletIds: [...offer.outletTargeting.excludedOutletIds],
    },
    productTargeting: {
      mode: offer.productTargeting.mode,
      categories: [...offer.productTargeting.categories],
      dishIds: [...offer.productTargeting.dishIds],
    },
    discountConfig: { ...offer.discountConfig },
    validity: {
      ...offer.validity,
      daysOfWeek: [...offer.validity.daysOfWeek],
    },
  };
}

export interface WizardOutletOption {
  id: string;
  code: string;
  name: string;
  brandId: BrandId;
  city?: string | null;
}

export interface WizardCategoryOption {
  id: string;
  name: string;
  brandId: BrandId;
}

export interface WizardProductOption {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  price: number;
  brandId: BrandId;
}

interface OfferWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialOffer?: GlobalOffer | null;
  onComplete: (draft: GlobalOfferDraft, action: 'draft' | 'save') => void;
  isLiveBackend?: boolean;
  liveOutlets?: WizardOutletOption[];
  liveCategories?: WizardCategoryOption[];
  liveProducts?: WizardProductOption[];
}

export function OfferWizardDialog({
  open,
  onOpenChange,
  mode,
  initialOffer,
  onComplete,
  isLiveBackend = false,
  liveOutlets = [],
  liveCategories = [],
  liveProducts = [],
}: OfferWizardDialogProps) {
  const [step, setStep] = React.useState(1);
  const [draft, setDraft] = React.useState<GlobalOfferDraft>(createEmptyOfferDraft);
  const [stepError, setStepError] = React.useState<string | null>(null);
  const [showPreviewCard, setShowPreviewCard] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setStep(1);
    setStepError(null);
    setShowPreviewCard(false);
    setDraft(initialOffer ? offerToDraft(initialOffer) : createEmptyOfferDraft());
  }, [open, initialOffer]);

  const allOutlets: WizardOutletOption[] = React.useMemo(
    () =>
      isLiveBackend
        ? liveOutlets
        : MOCK_WORKSPACE_OUTLETS.map((o) => ({
            id: o.id,
            code: o.id,
            name: o.name,
            brandId: o.brandId,
            city: o.city,
          })),
    [isLiveBackend, liveOutlets]
  );

  const allProducts: WizardProductOption[] = React.useMemo(
    () =>
      isLiveBackend
        ? liveProducts
        : MOCK_CATALOG_ITEMS.flatMap((item) =>
            item.supportedBrands.map((brandId) => ({
              id: item.id,
              name: item.name,
              categoryId: item.category,
              categoryName: item.category,
              price: item.price,
              brandId,
            }))
          ),
    [isLiveBackend, liveProducts]
  );

  const allCategories: WizardCategoryOption[] = React.useMemo(
    () =>
      isLiveBackend
        ? liveCategories
        : Array.from(
            new Map(
              allProducts.map((item) => [
                `${item.brandId}:${item.categoryId}`,
                {
                  id: item.categoryId,
                  name: item.categoryName,
                  brandId: item.brandId,
                },
              ])
            ).values()
          ),
    [isLiveBackend, liveCategories, allProducts]
  );

  const scopedOutlets = React.useMemo(
    () =>
      allOutlets.filter((o) =>
        draft.brandTargeting.brandIds.includes(o.brandId)
      ),
    [allOutlets, draft.brandTargeting.brandIds]
  );

  const scopedItems = React.useMemo(
    () =>
      allProducts.filter((item) =>
        draft.brandTargeting.brandIds.includes(item.brandId)
      ),
    [allProducts, draft.brandTargeting.brandIds]
  );

  const scopedCategories = React.useMemo(
    () =>
      allCategories.filter((cat) =>
        draft.brandTargeting.brandIds.includes(cat.brandId)
      ),
    [allCategories, draft.brandTargeting.brandIds]
  );

  const updateSelectedBrands = (nextBrandIds: BrandId[]) => {
    const validOutletIds = new Set(
      allOutlets
        .filter((o) => nextBrandIds.includes(o.brandId))
        .map((o) => o.id)
    );
    const validDishIds = new Set(
      allProducts
        .filter((i) => nextBrandIds.includes(i.brandId))
        .map((i) => i.id)
    );
    const validCategoryIds = new Set(
      allCategories
        .filter((c) => nextBrandIds.includes(c.brandId))
        .map((c) => c.id)
    );

    const reconciled = reconcileTargetingForBrands(
      nextBrandIds,
      draft.outletTargeting.outletIds,
      draft.outletTargeting.excludedOutletIds,
      draft.productTargeting.dishIds,
      draft.productTargeting.categories,
      { validOutletIds, validDishIds, validCategoryIds }
    );

    setDraft((prev) => ({
      ...prev,
      brandTargeting: {
        mode: nextBrandIds.length === BRAND_LIST.length ? 'all' : 'specific',
        brandIds: nextBrandIds,
      },
      outletTargeting: {
        ...prev.outletTargeting,
        outletIds: reconciled.outletIds,
        excludedOutletIds: reconciled.excludedOutletIds,
      },
      productTargeting: {
        ...prev.productTargeting,
        categories: reconciled.categories,
        dishIds: reconciled.dishIds,
      },
    }));
  };

  const toggleBrand = (brandId: BrandId) => {
    const exists = draft.brandTargeting.brandIds.includes(brandId);
    const next = exists
      ? draft.brandTargeting.brandIds.filter((b) => b !== brandId)
      : [...draft.brandTargeting.brandIds, brandId];
    updateSelectedBrands(next);
  };

  const toggleStringItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((i) => i !== value) : [...list, value];

  const toggleDay = (day: DayOfWeek) => {
    setDraft((prev) => {
      const exists = prev.validity.daysOfWeek.includes(day);
      const nextDays = exists
        ? prev.validity.daysOfWeek.filter((d) => d !== day)
        : [...prev.validity.daysOfWeek, day];
      return {
        ...prev,
        validity: { ...prev.validity, daysOfWeek: nextDays },
      };
    });
  };

  const handleNext = () => {
    const validation = validateWizardStep(step, draft);
    if (!validation.valid) {
      setStepError(validation.error ?? 'Check inputs before continuing.');
      return;
    }
    setStepError(null);
    setStep((prev) => Math.min(7, prev + 1));
  };

  const handleJumpStep = (targetStep: number) => {
    if (targetStep <= step) {
      setStepError(null);
      setStep(targetStep);
      return;
    }
    const validation = validateWizardStep(step, draft);
    if (!validation.valid) {
      setStepError(validation.error ?? 'Complete current step first.');
      return;
    }
    setStepError(null);
    setStep(targetStep);
  };

  const handleSubmit = (action: 'draft' | 'save') => {
    // Ensure steps 1..6 validate before saving unless saving draft early with basic info
    const checkSteps = action === 'draft' ? [1, 2] : [1, 2, 3, 4, 5, 6];
    for (const s of checkSteps) {
      const res = validateWizardStep(s, draft);
      if (!res.valid) {
        setStep(s);
        setStepError(res.error ?? 'Please resolve validation errors.');
        return;
      }
    }

    const finalDraft: GlobalOfferDraft = {
      ...draft,
      status: action === 'draft' ? 'draft' : draft.status,
    };
    onComplete(finalDraft, action);
    onOpenChange(false);
  };

  const dateExpired = isOfferDateExpired(draft.validity.endDate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-3xl"
        onClose={() => onOpenChange(false)}
      >
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2">
            <Badge variant="outline">
              {mode === 'edit' ? 'Edit Global Offer' : 'New Global Offer'}
            </Badge>
            <Badge variant="info" dot>
              Step {step} of 7
            </Badge>
          </div>
          <DialogTitle>
            {mode === 'edit'
              ? `Edit: ${initialOffer?.name ?? 'Offer'}`
              : 'Global Offer Creation Wizard'}
          </DialogTitle>
          <DialogDescription>
            Configure brand, outlet, product, discount, and validity rules across TBH, The Bawaal Food, and Crave It.
          </DialogDescription>
        </DialogHeader>

        {/* Stepper Bar */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-border pb-4">
          {WIZARD_STEPS.map((item) => {
            const isCurrent = item.id === step;
            const isDone = item.id < step;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJumpStep(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                  isCurrent &&
                    'border-primary bg-primary text-primary-foreground',
                  isDone &&
                    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                  !isCurrent &&
                    !isDone &&
                    'border-border bg-subtle/50 text-muted-foreground hover:text-foreground'
                )}
              >
                {isDone ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <span className="font-mono text-[10px]">{item.id}</span>
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {stepError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{stepError}</span>
          </div>
        )}

        {/* Step Content */}
        <div className="mt-4 space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <FormField label="Offer Name" htmlFor="wiz-offer-name" required>
                <Input
                  id="wiz-offer-name"
                  value={draft.name}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g., Weekend Multi-Brand Feast 20% Off"
                />
              </FormField>

              <FormField
                label="Offer Description"
                htmlFor="wiz-offer-desc"
                required
              >
                <Textarea
                  id="wiz-offer-desc"
                  rows={2}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Internal campaign summary and intended customer benefit..."
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Internal Offer Code"
                  htmlFor="wiz-offer-code"
                  hint="Uppercase letters, digits, _ or -"
                  required
                >
                  <Input
                    id="wiz-offer-code"
                    value={draft.internalCode}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        internalCode: e.target.value
                          .toUpperCase()
                          .replace(/\s+/g, '_'),
                      }))
                    }
                    placeholder="e.g., FEAST_20"
                    className="font-mono"
                  />
                </FormField>

                <FormField label="Offer Type" htmlFor="wiz-offer-type" required>
                  <Select
                    id="wiz-offer-type"
                    value={draft.offerType}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        offerType: e.target.value as OfferType,
                      }))
                    }
                  >
                    {(Object.keys(OFFER_TYPE_LABELS) as OfferType[]).map(
                      (typeKey) => (
                        <option key={typeKey} value={typeKey}>
                          {OFFER_TYPE_LABELS[typeKey]}
                        </option>
                      )
                    )}
                  </Select>
                </FormField>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant={
                    draft.brandTargeting.brandIds.length === 3
                      ? 'default'
                      : 'outline'
                  }
                  onClick={() =>
                    updateSelectedBrands(['tbh', 'bawaal', 'crave-it'])
                  }
                >
                  All Three Brands
                </Button>
                {BRAND_LIST.map((b) => (
                  <Button
                    key={b.id}
                    type="button"
                    size="xs"
                    variant={
                      draft.brandTargeting.brandIds.length === 1 &&
                      draft.brandTargeting.brandIds[0] === b.id
                        ? 'default'
                        : 'outline'
                    }
                    onClick={() => updateSelectedBrands([b.id])}
                  >
                    {b.shortName} Only
                  </Button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {BRAND_LIST.map((brand) => {
                  const checked = draft.brandTargeting.brandIds.includes(
                    brand.id
                  );
                  return (
                    <button
                      key={brand.id}
                      type="button"
                      onClick={() => toggleBrand(brand.id)}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors',
                        checked
                          ? 'border-primary bg-subtle/70 ring-1 ring-primary'
                          : 'border-border bg-card hover:bg-subtle/40'
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <BrandBadge brandId={brand.id} />
                        <input
                          type="checkbox"
                          readOnly
                          checked={checked}
                          className="h-4 w-4 accent-primary"
                        />
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {brand.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {brand.cuisineFocus}
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground">
                Rule Guard: Downstream outlet and product lists automatically scope
                to the selected brands so another brand is never affected unintentionally.
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      outletTargeting: {
                        ...p.outletTargeting,
                        mode: 'all_of_selected_brands',
                      },
                    }))
                  }
                  className={cn(
                    'rounded-xl border p-3.5 text-left text-xs transition-colors',
                    draft.outletTargeting.mode === 'all_of_selected_brands'
                      ? 'border-primary bg-subtle/70 ring-1 ring-primary'
                      : 'border-border hover:bg-subtle/40'
                  )}
                >
                  <p className="font-semibold text-foreground">
                    All outlets of selected brands
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Applies to all {scopedOutlets.length} outlet(s) unless explicitly excluded below.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      outletTargeting: {
                        ...p.outletTargeting,
                        mode: 'selected',
                      },
                    }))
                  }
                  className={cn(
                    'rounded-xl border p-3.5 text-left text-xs transition-colors',
                    draft.outletTargeting.mode === 'selected'
                      ? 'border-primary bg-subtle/70 ring-1 ring-primary'
                      : 'border-border hover:bg-subtle/40'
                  )}
                >
                  <p className="font-semibold text-foreground">
                    Selected outlets only
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Explicitly pick one or multiple outlets within selected brands.
                  </p>
                </button>
              </div>

              {draft.outletTargeting.mode === 'selected' ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Include Outlets ({draft.outletTargeting.outletIds.length} selected)
                  </p>
                  <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {scopedOutlets.map((outlet) => {
                      const checked = draft.outletTargeting.outletIds.includes(
                        outlet.id
                      );
                      return (
                        <label
                          key={outlet.id}
                          className={cn(
                            'flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-2.5 text-xs',
                            checked
                              ? 'border-primary bg-subtle/60'
                              : 'border-border hover:bg-subtle/30'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {outlet.name}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {outlet.code}
                              {outlet.city ? ` • ${outlet.city}` : ''}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDraft((p) => ({
                                ...p,
                                outletTargeting: {
                                  ...p.outletTargeting,
                                  outletIds: toggleStringItem(
                                    p.outletTargeting.outletIds,
                                    outlet.id
                                  ),
                                },
                              }))
                            }
                            className="h-4 w-4 accent-primary"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    Outlet-Specific Exclusions (Optional —{' '}
                    {draft.outletTargeting.excludedOutletIds.length} excluded)
                  </p>
                  <div className="grid max-h-52 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {scopedOutlets.map((outlet) => {
                      const excluded =
                        draft.outletTargeting.excludedOutletIds.includes(
                          outlet.id
                        );
                      return (
                        <label
                          key={outlet.id}
                          className={cn(
                            'flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-2.5 text-xs',
                            excluded
                              ? 'border-destructive/50 bg-destructive/5'
                              : 'border-border hover:bg-subtle/30'
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {outlet.name}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {outlet.code}
                              {outlet.city ? ` • ${outlet.city}` : ''}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={excluded}
                            onChange={() =>
                              setDraft((p) => ({
                                ...p,
                                outletTargeting: {
                                  ...p.outletTargeting,
                                  excludedOutletIds: toggleStringItem(
                                    p.outletTargeting.excludedOutletIds,
                                    outlet.id
                                  ),
                                },
                              }))
                            }
                            className="h-4 w-4 accent-destructive"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  { id: 'all', label: 'All Products', sub: 'Full eligible menu' },
                  {
                    id: 'categories',
                    label: 'Selected Categories',
                    sub: `${scopedCategories.length} categories available`,
                  },
                  {
                    id: 'dishes',
                    label: 'Selected Dishes',
                    sub: `${scopedItems.length} dishes available`,
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        productTargeting: {
                          ...p.productTargeting,
                          mode: opt.id as GlobalOfferDraft['productTargeting']['mode'],
                        },
                      }))
                    }
                    className={cn(
                      'rounded-xl border p-3 text-left text-xs transition-colors',
                      draft.productTargeting.mode === opt.id
                        ? 'border-primary bg-subtle/70 ring-1 ring-primary'
                        : 'border-border hover:bg-subtle/40'
                    )}
                  >
                    <p className="font-semibold text-foreground">{opt.label}</p>
                    <p className="mt-0.5 text-muted-foreground">{opt.sub}</p>
                  </button>
                ))}
              </div>

              {draft.productTargeting.mode === 'categories' && (
                <div className="flex flex-wrap gap-2">
                  {scopedCategories.map((cat) => {
                    const selected =
                      draft.productTargeting.categories.includes(cat.id);
                    const brandLabel =
                      BRAND_LIST.find((b) => b.id === cat.brandId)?.shortName ??
                      cat.brandId;
                    return (
                      <Button
                        key={`${cat.brandId}-${cat.id}`}
                        type="button"
                        size="sm"
                        variant={selected ? 'default' : 'outline'}
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            productTargeting: {
                              ...p.productTargeting,
                              categories: toggleStringItem(
                                p.productTargeting.categories,
                                cat.id
                              ),
                            },
                          }))
                        }
                      >
                        {cat.name} ({brandLabel})
                      </Button>
                    );
                  })}
                </div>
              )}

              {draft.productTargeting.mode === 'dishes' && (
                <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {scopedItems.map((dish) => {
                    const checked = draft.productTargeting.dishIds.includes(
                      dish.id
                    );
                    const brandLabel =
                      BRAND_LIST.find((b) => b.id === dish.brandId)?.shortName ??
                      dish.brandId;
                    return (
                      <label
                        key={`${dish.brandId}-${dish.id}`}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-2.5 text-xs',
                          checked
                            ? 'border-primary bg-subtle/60'
                            : 'border-border hover:bg-subtle/30'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {dish.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {brandLabel} • {dish.categoryName} • ₹{dish.price}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDraft((p) => ({
                              ...p,
                              productTargeting: {
                                ...p.productTargeting,
                                dishIds: toggleStringItem(
                                  p.productTargeting.dishIds,
                                  dish.id
                                ),
                              },
                            }))
                          }
                          className="h-4 w-4 accent-primary"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Discount Type" htmlFor="wiz-disc-kind">
                  <Select
                    id="wiz-disc-kind"
                    value={draft.discountConfig.kind}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        discountConfig: {
                          ...p.discountConfig,
                          kind: e.target.value as DiscountKind,
                        },
                      }))
                    }
                  >
                    {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {DISCOUNT_KIND_LABELS[k]}
                        </option>
                      )
                    )}
                  </Select>
                </FormField>

                {draft.discountConfig.kind === 'percentage' && (
                  <FormField
                    label="Percentage Off (%)"
                    htmlFor="wiz-disc-pct"
                    required
                  >
                    <Input
                      id="wiz-disc-pct"
                      type="number"
                      min={1}
                      max={90}
                      value={draft.discountConfig.percentageValue ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          discountConfig: {
                            ...p.discountConfig,
                            percentageValue: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </FormField>
                )}

                {draft.discountConfig.kind === 'flat' && (
                  <FormField
                    label="Flat Discount Amount (₹)"
                    htmlFor="wiz-disc-flat"
                    required
                  >
                    <Input
                      id="wiz-disc-flat"
                      type="number"
                      min={1}
                      value={draft.discountConfig.flatAmount ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          discountConfig: {
                            ...p.discountConfig,
                            flatAmount: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </FormField>
                )}

                {draft.discountConfig.kind === 'product_specific' && (
                  <FormField
                    label="Per-Item Discount (₹)"
                    htmlFor="wiz-disc-prod"
                    required
                  >
                    <Input
                      id="wiz-disc-prod"
                      type="number"
                      min={1}
                      value={draft.discountConfig.productDiscountAmount ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          discountConfig: {
                            ...p.discountConfig,
                            productDiscountAmount: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </FormField>
                )}

                {draft.discountConfig.kind === 'bogo' && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField label="Buy Qty" htmlFor="wiz-bogo-buy">
                      <Input
                        id="wiz-bogo-buy"
                        type="number"
                        min={1}
                        value={draft.discountConfig.bogoBuyQty ?? 1}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            discountConfig: {
                              ...p.discountConfig,
                              bogoBuyQty: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </FormField>
                    <FormField label="Get Free Qty" htmlFor="wiz-bogo-get">
                      <Input
                        id="wiz-bogo-get"
                        type="number"
                        min={1}
                        value={draft.discountConfig.bogoGetQty ?? 1}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            discountConfig: {
                              ...p.discountConfig,
                              bogoGetQty: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </FormField>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Minimum Order Value (₹)"
                  htmlFor="wiz-min-order"
                >
                  <Input
                    id="wiz-min-order"
                    type="number"
                    min={0}
                    value={draft.discountConfig.minOrderValue}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        discountConfig: {
                          ...p.discountConfig,
                          minOrderValue: Number(e.target.value),
                        },
                      }))
                    }
                  />
                </FormField>

                <FormField
                  label="Maximum Discount Cap (₹)"
                  htmlFor="wiz-max-cap"
                  hint="Optional upper ceiling per order"
                >
                  <Input
                    id="wiz-max-cap"
                    type="number"
                    min={0}
                    value={draft.discountConfig.maxDiscountCap ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        discountConfig: {
                          ...p.discountConfig,
                          maxDiscountCap: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        },
                      }))
                    }
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Total Redemption Limit"
                  htmlFor="wiz-max-total-uses"
                  hint="Leave empty for unlimited global uses"
                >
                  <Input
                    id="wiz-max-total-uses"
                    type="number"
                    min={1}
                    value={draft.discountConfig.maxTotalRedemptions ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        discountConfig: {
                          ...p.discountConfig,
                          maxTotalRedemptions: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        },
                      }))
                    }
                    placeholder="e.g., 500"
                  />
                </FormField>

                <FormField
                  label="Per-Customer Limit"
                  htmlFor="wiz-max-user-uses"
                  hint="Max redemptions per patron"
                >
                  <Input
                    id="wiz-max-user-uses"
                    type="number"
                    min={1}
                    value={draft.discountConfig.maxRedemptionsPerUser ?? ''}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        discountConfig: {
                          ...p.discountConfig,
                          maxRedemptionsPerUser: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        },
                      }))
                    }
                    placeholder="e.g., 1"
                  />
                </FormField>
              </div>

              <div className="rounded-xl border border-border bg-subtle/40 p-3.5 text-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={draft.discountConfig.allowStacking}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          discountConfig: {
                            ...p.discountConfig,
                            allowStacking: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Allow Discount Stacking with other promos</span>
                  </label>

                  {draft.discountConfig.allowStacking && (
                    <div className="w-full sm:w-48">
                      <Input
                        value={draft.discountConfig.stackingGroup ?? ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            discountConfig: {
                              ...p.discountConfig,
                              stackingGroup: e.target.value.toUpperCase(),
                            },
                          }))
                        }
                        placeholder="Stacking group (e.g. PROMO)"
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                  )}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Actual eligibility and discount calculations will be validated server-side later.
                </p>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Start Date" htmlFor="wiz-start-date" required>
                  <Input
                    id="wiz-start-date"
                    type="date"
                    value={draft.validity.startDate}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        validity: { ...p.validity, startDate: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="End Date" htmlFor="wiz-end-date" required>
                  <Input
                    id="wiz-end-date"
                    type="date"
                    value={draft.validity.endDate}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        validity: { ...p.validity, endDate: e.target.value },
                      }))
                    }
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Start Time" htmlFor="wiz-start-time" required>
                  <Input
                    id="wiz-start-time"
                    type="time"
                    value={draft.validity.startTime}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        validity: { ...p.validity, startTime: e.target.value },
                      }))
                    }
                  />
                </FormField>
                <FormField label="End Time" htmlFor="wiz-end-time" required>
                  <Input
                    id="wiz-end-time"
                    type="time"
                    value={draft.validity.endTime}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        validity: { ...p.validity, endTime: e.target.value },
                      }))
                    }
                  />
                </FormField>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-foreground">
                  Days of the Week
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((d) => {
                    const active = draft.validity.daysOfWeek.includes(d.id);
                    return (
                      <Button
                        key={d.id}
                        type="button"
                        size="xs"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => toggleDay(d.id)}
                      >
                        {d.short}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <FormField label="Initial Offer Status" htmlFor="wiz-status">
                <Select
                  id="wiz-status"
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      status: e.target.value as OfferStatus,
                    }))
                  }
                >
                  <option value="active">Active</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="paused">Paused</option>
                  <option value="draft">Draft</option>
                </Select>
              </FormField>

              {dateExpired && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Note: The selected End Date is in the past. Per business rules,
                  expired offers are marked <strong>Expired</strong> and will not
                  be treated as valid.
                </div>
              )}
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-subtle/40 p-3.5 text-xs">
                  <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                    Targeting Summary
                  </p>
                  <p className="mt-2 font-medium text-foreground">
                    {formatBrandTargetingSummary(draft.brandTargeting)}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Outlets:{' '}
                    {draft.outletTargeting.mode === 'all_of_selected_brands'
                      ? `All (${scopedOutlets.length}), ${draft.outletTargeting.excludedOutletIds.length} excluded`
                      : `${draft.outletTargeting.outletIds.length} specific outlet(s)`}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Products:{' '}
                    {draft.productTargeting.mode === 'all'
                      ? 'All eligible items'
                      : draft.productTargeting.mode === 'categories'
                      ? `${draft.productTargeting.categories.length} category(s)`
                      : `${draft.productTargeting.dishIds.length} dish(es)`}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-subtle/40 p-3.5 text-xs">
                  <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                    Discount Summary
                  </p>
                  <p className="mt-2 font-semibold text-foreground">
                    {formatDiscountSummary(draft.discountConfig)}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Min Order: ₹{draft.discountConfig.minOrderValue}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Stacking:{' '}
                    {draft.discountConfig.allowStacking
                      ? `Allowed (${draft.discountConfig.stackingGroup || 'Default'})`
                      : 'Not Stackable'}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-subtle/40 p-3.5 text-xs">
                  <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                    Validity Summary
                  </p>
                  <p className="mt-2 font-mono font-medium text-foreground">
                    {draft.validity.startDate} → {draft.validity.endDate}
                  </p>
                  <p className="mt-1 font-mono text-muted-foreground">
                    {draft.validity.startTime} – {draft.validity.endTime}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge
                      variant={
                        dateExpired
                          ? 'destructive'
                          : OFFER_STATUS_META[draft.status].variant
                      }
                      dot
                    >
                      {dateExpired
                        ? 'Expired'
                        : OFFER_STATUS_META[draft.status].label}
                    </Badge>
                  </div>
                </div>
              </div>

              {showPreviewCard && (
                <div className="rounded-xl border border-primary/30 bg-card p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">
                        {draft.name || 'Untitled Offer'}
                      </span>
                    </div>
                    <Badge variant="outline" className="font-mono">
                      {draft.internalCode || 'CODE'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {draft.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {draft.brandTargeting.brandIds.map((b) => (
                      <BrandBadge key={b} brandId={b} />
                    ))}
                    <Badge variant="secondary">
                      {formatDiscountSummary(draft.discountConfig)}
                    </Badge>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="mt-6 flex-wrap justify-between border-t border-border pt-4 sm:justify-between">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setStepError(null);
                  setStep((p) => Math.max(1, p - 1));
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleSubmit('draft')}
            >
              <Save className="h-3.5 w-3.5" />
              Save as Draft
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {step === 7 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPreviewCard((p) => !p)}
              >
                <Eye className="h-3.5 w-3.5" />
                {showPreviewCard ? 'Hide Preview' : 'Preview'}
              </Button>
            )}

            {step < 7 ? (
              <Button type="button" size="sm" onClick={handleNext}>
                Next Step
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSubmit('save')}
              >
                {mode === 'edit' ? 'Update Offer' : 'Create Global Offer'}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
