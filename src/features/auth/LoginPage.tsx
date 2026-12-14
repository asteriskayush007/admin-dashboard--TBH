import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { loginSchema } from '@/features/auth/schemas';
import { ROLE_METADATA } from '@/lib/permissions';
import { authService } from '@/services/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/ui/form-field';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import type { AdminRole } from '@/types/auth';

interface LoginLocationState {
  from?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as LoginLocationState | null;
  const redirectTo =
    locationState?.from &&
    locationState.from !== '/' &&
    locationState.from !== '/login'
      ? locationState.from
      : '/select-workspace';

  const status = useAuthStore((s) => s.status);
  const isLoading = useAuthStore((s) => s.isLoading);
  const authError = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const clearError = useAuthStore((s) => s.clearError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [previewRole, setPreviewRole] = useState<AdminRole>('super_admin');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  if (status === 'authenticated') {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();

    const parsed = loginSchema.safeParse({
      email,
      password,
      rememberSession,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: flat.email?.[0],
        password: flat.password?.[0],
      });
      return;
    }

    setFieldErrors({});
    const ok = await login({
      email: parsed.data.email,
      password: parsed.data.password,
      rememberSession: parsed.data.rememberSession,
      previewRole,
    });

    if (ok) {
      toast.success(
        authService.isMock ? 'Mock Session Started' : 'Signed In',
        authService.isMock
          ? `Signed in as ${ROLE_METADATA[previewRole].label} (UI preview).`
          : 'Server-verified role and workspace scopes loaded.'
      );
      navigate(redirectTo, { replace: true });
    }
  };

  const handleFillMockPreview = () => {
    clearError();
    setFieldErrors({});
    setEmail(`${previewRole.replace('_', '.')}@foodops-preview.invalid`);
    setPassword('MockTest#2026');
  };

  return (
    <AuthLayout
      title="Admin Sign In"
      subtitle="Access outlet operations, menus, and analytics across all three brands."
      footer={
        <p className="text-xs text-muted-foreground">
          Need to test recovery screens?{' '}
          <Link
            to="/reset-password"
            className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
          >
            Preview Reset Password UI
          </Link>
        </p>
      }
    >
      {/* Auth Mode Banner */}
      {authService.isMock ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-border bg-subtle/80 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              Mock Authentication Adapter Active
            </p>
            <p>
              Supabase env vars are not populated. Enter any valid email and an
              8+ character test value. Passwords are never saved to storage.
            </p>
            <button
              type="button"
              onClick={handleFillMockPreview}
              className="font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Fill non-production preview inputs
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              Central Server & Supabase Auth Active
            </p>
            <p>
              Sign in with your server `.env` admin credentials or Supabase
              operator account. Roles and scopes are verified by the central backend.
            </p>
          </div>
        </div>
      )}

      {authError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField
          label="Work Email"
          htmlFor="login-email"
          required
          error={fieldErrors.email}
        >
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="operator@foodops-preview.invalid"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            error={Boolean(fieldErrors.email)}
            leadingIcon={<Mail className="h-4 w-4" />}
            disabled={isLoading}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="login-password"
          required
          error={fieldErrors.password}
        >
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((p) => ({ ...p, password: undefined }));
                }
              }}
              error={Boolean(fieldErrors.password)}
              leadingIcon={<Lock className="h-4 w-4" />}
              className="pr-10"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </FormField>

        {authService.isMock && (
          <FormField
            label="Preview Role (Mock Adapter Only)"
            htmlFor="login-preview-role"
            hint="Select a role to test permission-aware route boundaries."
          >
            <Select
              id="login-preview-role"
              value={previewRole}
              onChange={(e) => setPreviewRole(e.target.value as AdminRole)}
              disabled={isLoading}
            >
              {(Object.keys(ROLE_METADATA) as AdminRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_METADATA[roleKey].label}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={rememberSession}
              onChange={(e) => setRememberSession(e.target.checked)}
              disabled={isLoading}
              className="h-4 w-4 rounded border border-input accent-primary"
            />
            <span>Remember session on this device</span>
          </label>

          <Link
            to="/forgot-password"
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          className="w-full"
          size="lg"
          loading={isLoading}
        >
          {isLoading
            ? authService.isMock
              ? 'Starting preview session...'
              : 'Verifying credentials...'
            : 'Sign In to Admin'}
        </Button>
      </form>
    </AuthLayout>
  );
}
