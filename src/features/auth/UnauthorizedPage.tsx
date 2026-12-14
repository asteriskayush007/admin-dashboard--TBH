import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, ShieldAlert } from 'lucide-react';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { ROLE_METADATA } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/authStore';
import type { AdminPermission, AdminRole } from '@/types/auth';

interface UnauthorizedLocationState {
  from?: string;
  requiredPermissions?: AdminPermission[];
  allowedRoles?: AdminRole[];
}

export function UnauthorizedPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const state = location.state as UnauthorizedLocationState | null;

  const handleSwitchAccount = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <AuthLayout
      title="Unauthorized Access"
      subtitle="Your current operator role does not permit viewing this section."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-destructive/35 bg-destructive/10 p-4 text-xs text-destructive">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Permission Boundary Reached</p>
            <p>
              Access to{' '}
              <span className="font-mono font-semibold">
                {state?.from ?? 'this route'}
              </span>{' '}
              is restricted by the UI permission guard foundation.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-border bg-subtle/50 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Active Role</span>
            <Badge variant="outline">
              {session ? ROLE_METADATA[session.user.role].label : 'Guest'}
            </Badge>
          </div>
          {state?.requiredPermissions && state.requiredPermissions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Required Permission</span>
              <div className="flex flex-wrap gap-1">
                {state.requiredPermissions.map((perm) => (
                  <Badge key={perm} variant="secondary" className="font-mono text-[11px]">
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => navigate('/', { replace: true })}
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={handleSwitchAccount}
          >
            <LogIn className="h-4 w-4" />
            Switch Account
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}
