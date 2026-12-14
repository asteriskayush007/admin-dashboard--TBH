import { useNavigate } from 'react-router-dom';
import {
  Clock,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { BrandBadge } from '@/components/common/BrandBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ROLE_METADATA, ROLE_PERMISSIONS } from '@/lib/permissions';
import { authService } from '@/services/auth';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { AdminRole } from '@/types/auth';

export function AuthAccessPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const setPreviewRole = useAuthStore((s) => s.setPreviewRole);
  const expireSession = useAuthStore((s) => s.expireSession);
  const logout = useAuthStore((s) => s.logout);

  const handleRoleSwitch = (role: AdminRole) => {
    setPreviewRole(role);
    toast.info(
      'UI Preview Role Updated',
      `Navigation and PermissionRoute guards now reflect ${ROLE_METADATA[role].label}.`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Authentication & Access Control"
        description="Permission-aware route foundation, mock session metadata, and auth state previews."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => expireSession()}
          >
            <Clock className="h-3.5 w-3.5" />
            Test Session Expired
          </Button>
        }
      />

      {/* Active Session + Security Boundary Notice */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>
                {authService.isMock ? 'Active Mock Session' : 'Server-Verified Operator Session'}
              </CardTitle>
              <Badge variant="success" dot>
                {authService.isMock ? 'Authenticated Preview' : 'Supabase JWT Verified'}
              </Badge>
            </div>
            <CardDescription>
              Adapter: <span className="font-mono">{authService.providerName}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-2 rounded-xl border border-border bg-subtle/50 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Operator Email</span>
                <span className="font-mono font-medium text-foreground">
                  {session?.user.email ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Active Role</span>
                <Badge variant="outline">
                  {session ? ROLE_METADATA[session.user.role].label : 'None'}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Remember Session</span>
                <span className="font-medium text-foreground">
                  {session?.rememberSession
                    ? 'localStorage (metadata only)'
                    : 'sessionStorage (metadata only)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-muted-foreground">Brand Scopes</span>
                <div className="flex flex-wrap gap-1.5">
                  {session?.user.brandScopes.map((brandId) => (
                    <BrandBadge key={brandId} brandId={brandId} />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => navigate('/unauthorized')}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Unauthorized Screen
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => navigate('/forgot-password')}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Forgot Password UI
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security Architecture Rules</CardTitle>
            <CardDescription>
              Guardrails enforced before backend / Supabase Auth integration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            <div className="flex items-start gap-2.5 rounded-lg border border-border p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <p className="font-medium text-foreground">
                  Zero Password Persistence
                </p>
                <p className="mt-0.5">
                  Passwords never leave form state and are never persisted to
                  localStorage or sessionStorage.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-border p-3">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
              <div>
                <p className="font-medium text-foreground">
                  Frontend Checks Are UI-Only
                </p>
                <p className="mt-0.5">
                  PermissionRoute and Sidebar filtering provide UX gating only;
                  authoritative RBAC and RLS policies must live in the backend.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Role Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>RBAC Role Foundation</CardTitle>
          <CardDescription>
            Preview how roles map to UI permissions and brand scopes across the control plane.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Default Brands</TableHead>
                <TableHead>Granted Permissions</TableHead>
                <TableHead className="text-right">Preview</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Object.keys(ROLE_METADATA) as AdminRole[]).map((roleKey) => {
                const meta = ROLE_METADATA[roleKey];
                const perms = ROLE_PERMISSIONS[roleKey];
                const isCurrent = session?.user.role === roleKey;

                return (
                  <TableRow key={roleKey}>
                    <TableCell>
                      <p className="font-medium text-foreground">{meta.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {meta.description}
                      </p>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {meta.defaultBrandScopes.map((b) => (
                          <BrandBadge key={b} brandId={b} />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">
                        {perms.length} permissions
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="xs"
                        variant={isCurrent ? 'default' : 'outline'}
                        disabled={isCurrent || !authService.isMock}
                        onClick={() => handleRoleSwitch(roleKey)}
                      >
                        {isCurrent
                          ? 'Active'
                          : authService.isMock
                          ? 'Preview Role'
                          : 'Server Assigned'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
