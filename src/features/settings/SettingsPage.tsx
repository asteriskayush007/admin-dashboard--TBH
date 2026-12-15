import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Settings } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useOutletSettingsMutation } from '@/hooks/useAdminMutations';
import { useAuditLogsQuery } from '@/hooks/useAdminQueries';
import { apiClient, isCentralApiConfigured } from '@/lib/apiClient';
import { outletSettingsFormSchema } from '@/schemas/adminSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useOutletContextStore } from '@/stores/outletContextStore';

interface BackendOutletRow {
  id: string;
  brand_id: string;
  code: string;
  name: string;
  operational_status: 'open' | 'paused' | 'maintenance' | 'closed';
  supports_takeaway: boolean;
  supports_delivery: boolean;
  base_delivery_fee_paise: number;
  free_delivery_above_paise: number | null;
  delivery_radius_km: number;
}

export function SettingsPage() {
  const isMock = useAuthStore((s) => s.session?.isMockPreview ?? true);
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);

  const [operationalStatus, setOperationalStatus] = useState<'open' | 'paused' | 'maintenance' | 'closed'>('open');
  const [supportsTakeaway, setSupportsTakeaway] = useState(true);
  const [supportsDelivery, setSupportsDelivery] = useState(true);
  const [baseDeliveryFeeRupees, setBaseDeliveryFeeRupees] = useState('35');
  const [freeDeliveryAboveRupees, setFreeDeliveryAboveRupees] = useState('499');
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState('6');
  const [formError, setFormError] = useState<string | null>(null);

  const isLiveServer = isCentralApiConfigured() && !isMock;

  const { data: brandOutlets = [] } = useQuery({
    queryKey: ['admin', 'outlet-settings-source', selectedBrandId],
    enabled: Boolean(selectedBrandId) && isLiveServer,
    queryFn: () =>
      apiClient.get<BackendOutletRow[]>(
        `/api/v1/outlets?brandSlug=${encodeURIComponent(selectedBrandId!)}`
      ),
  });

  useEffect(() => {
    const active = brandOutlets.find((o) => o.id === selectedOutletId);
    if (!active) return;
    setOperationalStatus(active.operational_status ?? 'open');
    setSupportsTakeaway(Boolean(active.supports_takeaway));
    setSupportsDelivery(Boolean(active.supports_delivery));
    setBaseDeliveryFeeRupees(String(Math.round((active.base_delivery_fee_paise ?? 3500) / 100)));
    setFreeDeliveryAboveRupees(
      active.free_delivery_above_paise != null
        ? String(Math.round(active.free_delivery_above_paise / 100))
        : ''
    );
    setDeliveryRadiusKm(String(active.delivery_radius_km ?? 6));
  }, [brandOutlets, selectedOutletId]);

  const saveSettings = useOutletSettingsMutation(selectedOutletId);
  const { data: auditLogs = [] } = useAuditLogsQuery(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = outletSettingsFormSchema.safeParse({
      operationalStatus,
      supportsTakeaway,
      supportsDelivery,
      baseDeliveryFeeRupees,
      freeDeliveryAboveRupees: freeDeliveryAboveRupees.trim() || undefined,
      deliveryRadiusKm,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid outlet settings.');
      return;
    }
    setFormError(null);
    await saveSettings.mutateAsync({
      operationalStatus: parsed.data.operationalStatus,
      supportsTakeaway: parsed.data.supportsTakeaway,
      supportsDelivery: parsed.data.supportsDelivery,
      baseDeliveryFeePaise: Math.round(parsed.data.baseDeliveryFeeRupees * 100),
      freeDeliveryAbovePaise:
        parsed.data.freeDeliveryAboveRupees !== undefined &&
        parsed.data.freeDeliveryAboveRupees !== ''
          ? Math.round(Number(parsed.data.freeDeliveryAboveRupees) * 100)
          : null,
      deliveryRadiusKm: parsed.data.deliveryRadiusKm,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outlet Settings"
        description={`Operational controls, delivery radius, fees, and admin audit trail for ${selectedOutletName ?? 'active outlet'}.`}
        actions={selectedBrandId ? <BrandBadge brandId={selectedBrandId} /> : undefined}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-muted-foreground" />
            <CardTitle>Fulfillment & Delivery Configuration</CardTitle>
          </div>
          <CardDescription>Server-enforced delivery fees & ordering availability for this outlet.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="Operational Status" htmlFor="set-status">
                <Select
                  id="set-status"
                  value={operationalStatus}
                  onChange={(e) => setOperationalStatus(e.target.value as typeof operationalStatus)}
                >
                  <option value="open">Open</option>
                  <option value="paused">Paused</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="closed">Closed</option>
                </Select>
              </FormField>
              <FormField label="Base Delivery Fee (₹)" htmlFor="set-fee">
                <Input
                  id="set-fee"
                  type="number"
                  min={0}
                  value={baseDeliveryFeeRupees}
                  onChange={(e) => setBaseDeliveryFeeRupees(e.target.value)}
                />
              </FormField>
              <FormField label="Free Delivery Above (₹)" htmlFor="set-free">
                <Input
                  id="set-free"
                  type="number"
                  min={0}
                  value={freeDeliveryAboveRupees}
                  onChange={(e) => setFreeDeliveryAboveRupees(e.target.value)}
                />
              </FormField>
              <FormField label="Service Radius (km)" htmlFor="set-rad">
                <Input
                  id="set-rad"
                  type="number"
                  step="0.5"
                  value={deliveryRadiusKm}
                  onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={supportsTakeaway}
                  onChange={(e) => setSupportsTakeaway(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Allow Takeaway Pickup
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={supportsDelivery}
                  onChange={(e) => setSupportsDelivery(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Allow Local Delivery
              </label>
            </div>

            {formError && <p className="text-xs text-destructive">{formError}</p>}

            <Button type="submit" disabled={isMock || !selectedOutletId} loading={saveSettings.isPending}>
              Save Outlet Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Admin Audit Trail</CardTitle>
          <CardDescription>Immutable security & operational changes recorded server-side.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-xs text-muted-foreground">No audit entries returned yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Actor Role</TableHead>
                  <TableHead className="text-right">Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.slice(0, 25).map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {log.target_table}:{log.target_id}
                    </TableCell>
                    <TableCell className="text-xs">{log.actor_role_snapshot || 'system'}</TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleString('en-IN')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
