import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, LogIn } from 'lucide-react';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/authStore';

interface ExpiredLocationState {
  from?: string;
}

export function SessionExpiredPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((s) => s.logout);

  const state = location.state as ExpiredLocationState | null;
  const returnPath = state?.from ?? '/';

  const handleSignInAgain = async () => {
    await logout();
    navigate('/login', { replace: true, state: { from: returnPath } });
  };

  return (
    <AuthLayout
      title="Session Expired"
      subtitle="Your administrative session timed out for security."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Re-authentication Required</p>
            <p>
              Any unsaved changes on <span className="font-mono">{returnPath}</span>{' '}
              may need review after signing back in.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-subtle/50 px-3 py-2 text-xs">
          <span className="text-muted-foreground">Session State</span>
          <Badge variant="warning" dot>
            Expired
          </Badge>
        </div>

        <Button type="button" className="w-full" onClick={handleSignInAgain}>
          <LogIn className="h-4 w-4" />
          Sign In Again
        </Button>
      </div>
    </AuthLayout>
  );
}
