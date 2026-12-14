import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Inbox,
  Info,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { BrandBadge } from '@/components/common/BrandBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useTheme } from '@/hooks/useTheme';
import { BRAND_LIST } from '@/lib/brands';
import {
  BRAND_IDENTITY_TOKENS,
  RADIUS_SCALE,
  SPACING_SYSTEM,
  TYPOGRAPHY_SCALE,
} from '@/styles/tokens';
import { toast } from '@/stores/toastStore';

const SURFACE_TOKENS = [
  { name: 'Canvas', cssVar: '--bg-canvas', className: 'bg-background' },
  { name: 'Surface / Card', cssVar: '--bg-surface', className: 'bg-card' },
  { name: 'Subtle Surface', cssVar: '--bg-subtle', className: 'bg-subtle' },
  { name: 'Elevated Surface', cssVar: '--bg-elevated', className: 'bg-elevated' },
  { name: 'Primary Control', cssVar: '--primary', className: 'bg-primary' },
  { name: 'Destructive', cssVar: '--destructive', className: 'bg-destructive' },
];

export function DesignSystemPage() {
  const { theme } = useTheme();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [statePreview, setStatePreview] = useState<'table' | 'loading' | 'empty'>('table');
  const [buttonLoading, setButtonLoading] = useState(false);

  const handleLoadingDemo = () => {
    setButtonLoading(true);
    window.setTimeout(() => {
      setButtonLoading(false);
      toast.success('Action Complete', 'Button loading state resolved cleanly.');
    }, 900);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Enterprise Design System"
        description="Tokens, typography scale, spacing primitives, brand accents, and interactive UI components."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              Theme: {theme}
            </Badge>
            <ThemeToggle />
          </div>
        }
      />

      {/* 1. Surface & Brand Tokens */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Semantic Surface Tokens</CardTitle>
            <CardDescription>
              Neutral SaaS surfaces calibrated for crisp white Light mode (default) and deep charcoal Dark mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SURFACE_TOKENS.map((token) => (
              <div
                key={token.cssVar}
                className="rounded-lg border border-border p-2.5"
              >
                <div
                  className={`h-10 w-full rounded-md border border-border ${token.className}`}
                />
                <p className="mt-2 text-xs font-medium text-foreground">
                  {token.name}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {token.cssVar}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Brand Identity Accents</CardTitle>
            <CardDescription>
              Reserved strictly for brand recognition (badges, dots, charts) without overpowering neutral admin chrome.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {BRAND_LIST.map((brand) => {
              const token = BRAND_IDENTITY_TOKENS[brand.id];
              return (
                <div
                  key={brand.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-subtle/40 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-black/10 dark:border-white/10"
                      style={{ backgroundColor: token.accentHex }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{brand.name}</span>
                        <BrandBadge brandId={brand.id} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {token.family} palette • {brand.cuisineFocus}
                      </p>
                    </div>
                  </div>
                  <code className="rounded bg-card px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {token.accentHex}
                  </code>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* 2. Typography & Spacing */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Typography Scale</CardTitle>
            <CardDescription>
              Inter UI sans-serif paired with JetBrains Mono for IDs and numeric alignment.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1 border-b border-border pb-3">
              <p className="type-display">Display — Multi-Brand Ops</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {TYPOGRAPHY_SCALE.display.size} / {TYPOGRAPHY_SCALE.display.lineHeight} • weight {TYPOGRAPHY_SCALE.display.weight}
              </p>
            </div>
            <div className="space-y-1 border-b border-border pb-3">
              <p className="type-h1">Heading 1 — Kitchen Telemetry</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {TYPOGRAPHY_SCALE.h1.size} / {TYPOGRAPHY_SCALE.h1.lineHeight} • weight {TYPOGRAPHY_SCALE.h1.weight}
              </p>
            </div>
            <div className="space-y-1 border-b border-border pb-3">
              <p className="type-h2">Heading 2 — Outlet Directory</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {TYPOGRAPHY_SCALE.h2.size} / {TYPOGRAPHY_SCALE.h2.lineHeight} • weight {TYPOGRAPHY_SCALE.h2.weight}
              </p>
            </div>
            <div className="space-y-1 border-b border-border pb-3">
              <p className="type-body">
                Body — Clean readable copy for operational notes and SLA descriptions.
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {TYPOGRAPHY_SCALE.body.size} / {TYPOGRAPHY_SCALE.body.lineHeight}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-overline text-muted-foreground">
                OVERLINE SECTION LABEL
              </span>
              <span className="type-caption text-muted-foreground">
                Caption metadata • tabular-nums 12,480
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Spacing & Radius System</CardTitle>
            <CardDescription>
              4px base grid tokens for predictable layouts, cards, and form controls.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              {Object.entries(SPACING_SYSTEM).map(([key, remVal]) => (
                <div key={key} className="flex items-center gap-3 text-xs">
                  <span className="w-10 font-mono font-medium text-foreground">
                    {key}
                  </span>
                  <div className="flex-1">
                    <div
                      className="h-2.5 rounded-sm bg-primary/80"
                      style={{ width: remVal }}
                    />
                  </div>
                  <span className="font-mono text-muted-foreground">{remVal}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Radius Tokens
              </p>
              <div className="flex flex-wrap gap-3">
                {Object.entries(RADIUS_SCALE).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-2">
                    <div
                      className="h-8 w-8 border border-border bg-subtle"
                      style={{ borderRadius: val }}
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                      {key} ({val})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 3. Buttons & Badges */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Button Variants & Sizes</CardTitle>
            <CardDescription>
              Consistent focus rings, tactile neutral surfaces, and built-in loading indicator.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="default">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="subtle">Subtle</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button size="xs" variant="outline">
                Extra Small
              </Button>
              <Button size="sm" variant="outline">
                Small
              </Button>
              <Button size="default" variant="outline">
                Default
              </Button>
              <Button size="lg" variant="outline">
                Large
              </Button>
              <Button
                size="sm"
                loading={buttonLoading}
                onClick={handleLoadingDemo}
              >
                {buttonLoading ? 'Saving...' : 'Test Loading'}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status Badges & Brand Pills</CardTitle>
            <CardDescription>
              Semantic status pills with optional dot indicator and brand-scoped tags.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="info" dot>
                Syncing
              </Badge>
              <Badge variant="success" dot>
                Open
              </Badge>
              <Badge variant="warning" dot>
                Paused
              </Badge>
              <Badge variant="destructive" dot>
                Delayed
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <BrandBadge brandId="tbh" />
              <BrandBadge brandId="bawaal" />
              <BrandBadge brandId="crave-it" />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 4. Form Inputs & Overlays */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Form Inputs, Select & Validation</CardTitle>
            <CardDescription>
              Accessible FormField wrappers with hint text, leading icons, and error states.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Search Input" htmlFor="ds-search" required>
                <Input
                  id="ds-search"
                  placeholder="Filter dishes or SKUs..."
                  leadingIcon={<Search className="h-3.5 w-3.5" />}
                />
              </FormField>

              <FormField label="Brand Scope Select" htmlFor="ds-select">
                <Select id="ds-select" defaultValue="tbh">
                  <option value="tbh">TBH — The Biryani Heritage</option>
                  <option value="bawaal">The Bawaal Food</option>
                  <option value="crave-it">Crave It</option>
                </Select>
              </FormField>
            </div>

            <FormField
              label="Error Input State"
              htmlFor="ds-error"
              error="Prep SLA must be between 10 and 60 minutes."
            >
              <Input id="ds-error" defaultValue="95" error />
            </FormField>

            <FormField
              label="Operational Remarks"
              htmlFor="ds-textarea"
              hint="Supports multi-line admin audit remarks."
            >
              <Textarea
                id="ds-textarea"
                rows={2}
                placeholder="Enter kitchen ops note..."
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dialogs, Dropdowns & Toasts</CardTitle>
            <CardDescription>
              Interactive overlays and non-blocking toast notifications via Zustand.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(true)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Sample Dialog
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium shadow-sm transition-colors hover:bg-subtle">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                  Dropdown Menu
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="left">
                  <DropdownMenuLabel>Quick Actions</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => toast.info('Menu Action', 'Triggered item inspection.')}
                  >
                    Inspect Config
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toast.success('Menu Action', 'Configuration validated.')}
                  >
                    Validate Schema
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    onClick={() => toast.error('Destructive Trigger', 'Demo destructive menu click.')}
                  >
                    Revoke Token
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Toast Triggers
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast.success('Outlet Verified', 'Hazratganj hub SLA check passed.')
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Success
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast.info('Sync Scheduled', 'Mock preview queued for next cycle.')
                  }
                >
                  <Info className="h-3.5 w-3.5 text-sky-500" />
                  Info
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast.warning('Kitchen Load High', 'Crave It Gomti Nagar above 20 orders.')
                  }
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  Warning
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast.error('Mock Error Alert', 'Simulated validation failure toast.')
                  }
                >
                  <Bell className="h-3.5 w-3.5 text-destructive" />
                  Error
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 5. Table, Loading & Empty States */}
      <Card>
        <CardHeader className="gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Data Table, Loading & Empty States</CardTitle>
            <CardDescription>
              Switch states below to inspect skeleton loaders, spinner indicators, and empty-state patterns.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="xs"
              variant={statePreview === 'table' ? 'default' : 'outline'}
              onClick={() => setStatePreview('table')}
            >
              Populated Table
            </Button>
            <Button
              size="xs"
              variant={statePreview === 'loading' ? 'default' : 'outline'}
              onClick={() => setStatePreview('loading')}
            >
              Loading Skeleton
            </Button>
            <Button
              size="xs"
              variant={statePreview === 'empty' ? 'default' : 'outline'}
              onClick={() => setStatePreview('empty')}
            >
              Empty State
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {statePreview === 'table' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rule / Module</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Version</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">9th-Order-Free Loyalty</TableCell>
                  <TableCell>
                    <BrandBadge brandId="tbh" />
                  </TableCell>
                  <TableCell>
                    <Badge variant="success" dot>
                      Active Rule
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">v2.1</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Peak Prep Surge Guard</TableCell>
                  <TableCell>
                    <BrandBadge brandId="bawaal" />
                  </TableCell>
                  <TableCell>
                    <Badge variant="warning" dot>
                      Staged
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">v1.4</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}

          {statePreview === 'loading' && (
            <div className="space-y-4 p-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <Spinner size="sm" label="Fetching operational records..." />
                <Skeleton className="h-5 w-24" />
              </div>
              <TableSkeleton rows={3} columns={4} />
            </div>
          )}

          {statePreview === 'empty' && (
            <div className="p-6">
              <EmptyState
                icon={Inbox}
                badgeText="Zero Records"
                title="No pending escalations"
                description="All outlets across TBH, The Bawaal Food, and Crave It are operating within target SLA bounds."
                actionLabel="Return to Table Preview"
                onAction={() => setStatePreview('table')}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sample Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>Design System Dialog Pattern</DialogTitle>
            <DialogDescription>
              Accessible modal overlay with backdrop dismiss, Escape key handling, and clean SaaS contrast.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 rounded-lg border border-border bg-subtle p-3 text-xs text-muted-foreground">
            Use dialogs for focused inspections or confirmations. Keep action buttons aligned on the right on desktop and stacked on mobile.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setDialogOpen(false);
                toast.success('Dialog Confirmed', 'Sample confirmation triggered.');
              }}
            >
              Confirm Action
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
