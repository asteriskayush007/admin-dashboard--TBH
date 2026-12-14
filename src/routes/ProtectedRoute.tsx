import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '@/components/ui/spinner';
import { useAuthStore } from '@/stores/authStore';

/**
 * Route guard enforcing an active client session state before rendering
 * protected AdminShell screens. Redirects expired sessions to /session-expired
 * and unauthenticated requests to /login while preserving the return location.
 */
export function ProtectedRoute() {
  const location = useLocation();
  const status = useAuthStore((s) => s.status);
  const session = useAuthStore((s) => s.session);

  if (status === 'authenticating') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner size="lg" label="Verifying admin session..." />
      </div>
    );
  }

  if (status === 'expired') {
    return (
      <Navigate
        to="/session-expired"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (status !== 'authenticated' || !session) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <Outlet />;
}
