import { useQuery } from '@tanstack/react-query';
import { BarChart3, IndianRupee, Percent, Repeat } from 'lucide-react';
import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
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
import {
  formatDiscountSummary,
  OFFER_STATUS_META,
} from '@/services/offers/offerRules';
import type { GlobalOffer } from '@/types/offers';

interface OfferPerformanceDialogProps {
  offer: GlobalOffer | null;
  onClose: () => void;
}

export function OfferPerformanceDialog({
  offer,
  onClose,
}: OfferPerformanceDialogProps) {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const isLiveBackend = isCentralApiConfigured() && !isMock;

  const { data: liveReport } = useQuery({
    queryKey: ['admin', 'offer-redemptions', offer?.id],
    enabled: Boolean(offer?.id) && isLiveBackend,
    queryFn: () =>
      apiClient.get<{
        redemptions: Array<{
          id: string;
          order_id: string;
          discount_paise: number;
          redeemed_at: string;
        }>;
      }>(`/api/v1/offers/${encodeURIComponent(offer!.id)}/redemptions`),
  });

  const liveCount = liveReport ? liveReport.redemptions.length : offer?.performance.redemptions ?? 0;
  const liveDiscountRupees = liveReport
    ? Math.round(
        liveReport.redemptions.reduce((sum, r) => sum + Number(r.discount_paise || 0), 0) / 100
      )
    : offer?.performance.totalDiscountGiven ?? 0;

  return (
    <Dialog open={offer !== null} onOpenChange={(open) => !open && onClose()}>
      {offer && (
        <DialogContent className="max-w-xl" onClose={onClose}>
          <DialogHeader>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono">
                {offer.internalCode}
              </Badge>
              <Badge variant={OFFER_STATUS_META[offer.status].variant} dot>
                {OFFER_STATUS_META[offer.status].label}
              </Badge>
            </div>
            <DialogTitle>{offer.name}</DialogTitle>
            <DialogDescription>
              Mock performance overview • {formatDiscountSummary(offer.discountConfig)}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-subtle/50 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Repeat className="h-3.5 w-3.5" />
                {isLiveBackend ? 'Verified Redemptions' : 'Mock Redemptions'}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {liveCount.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-subtle/50 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <IndianRupee className="h-3.5 w-3.5" />
                Attributed Revenue
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                ₹{offer.performance.attributedRevenue.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-subtle/50 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <BarChart3 className="h-3.5 w-3.5" />
                {isLiveBackend ? 'Total Discount Granted' : 'Mock Discount Cost'}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                ₹{liveDiscountRupees.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-subtle/50 p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Percent className="h-3.5 w-3.5" />
                Conversion Rate
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {offer.performance.conversionRate}%
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2 rounded-xl border border-border bg-subtle/30 p-3.5 text-xs">
            <p className="font-semibold text-foreground">Targeted Brands</p>
            <div className="flex flex-wrap gap-1.5">
              {offer.brandTargeting.brandIds.map((brandId) => (
                <BrandBadge key={brandId} brandId={brandId} />
              ))}
            </div>
            <p className="pt-1 text-muted-foreground">
              Note: Metrics shown are static mock placeholders. Server-side offer
              attribution and discount calculation will replace this preview.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
