import type { LucideIcon } from 'lucide-react';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import {
  useBackendConnectionStatus,
  useBackendModuleSnapshot,
} from '@/hooks/useAdminBackend';
import { useOutletContextStore } from '@/stores/outletContextStore';

interface ModuleFoundationViewProps {
  title: string;
  description: string;
  icon: LucideIcon;
}

export function ModuleFoundationView({
  title,
  description,
  icon,
}: ModuleFoundationViewProps) {
  const selectedBrandId = useOutletContextStore((s) => s.selectedBrandId);
  const selectedBrandName = useOutletContextStore((s) => s.selectedBrandName);
  const selectedOutletId = useOutletContextStore((s) => s.selectedOutletId);
  const selectedOutletName = useOutletContextStore((s) => s.selectedOutletName);

  const { isConnected, modeLabel } = useBackendConnectionStatus();
  const { data, isLoading, isError } = useBackendModuleSnapshot(title);

  const scopeLabel = selectedOutletName
    ? `${selectedBrandName ?? ''} • ${selectedOutletName} (${selectedOutletId ?? ''})`
    : selectedBrandName
    ? `${selectedBrandName} Workspace`
    : 'No workspace selected';

  const recordCount = Array.isArray(data)
    ? data.length
    : data && typeof data === 'object'
    ? Object.keys(data).length
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={`${description} — ${scopeLabel}`}
        actions={
          <div className="flex items-center gap-2">
            {selectedBrandId && <BrandBadge brandId={selectedBrandId} />}
            <Badge variant={isConnected ? 'success' : 'outline'} dot>
              {modeLabel}
            </Badge>
          </div>
        }
      />

      {isConnected && isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <Spinner size="md" label={`Loading ${title} from Supabase...`} />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={icon}
          badgeText={isConnected ? 'Supabase Repository Wired' : 'Backend Adapter Ready'}
          title={`${title} Workspace Ready`}
          description={
            isConnected && !isError && recordCount !== null
              ? `Connected to PostgreSQL RLS backend (${recordCount} record group(s) fetched for active scope).`
              : 'Connected to centralized Supabase repository hooks. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to stream live PostgreSQL rows.'
          }
        />
      )}
    </div>
  );
}
