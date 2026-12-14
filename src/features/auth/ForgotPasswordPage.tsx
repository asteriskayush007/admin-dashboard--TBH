import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { forgotPasswordSchema } from '@/features/auth/schemas';
import { authService, AuthServiceError } from '@/services/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.email?.[0]);
      return;
    }

    setFieldError(undefined);
    setIsLoading(true);
    try {
      const result = await authService.requestPasswordReset({
        email: parsed.data.email,
      });
      setConfirmationMessage(result.message);
    } catch (err) {
      setSubmitError(
        err instanceof AuthServiceError
          ? err.message
          : 'Unable to process recovery request.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Request a password recovery link for your FoodOps Admin account."
    >
      {confirmationMessage ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">Recovery Preview Simulated</p>
              <p>{confirmationMessage}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Link to="/reset-password?token=mock-reset-preview">
              <Button type="button" className="w-full">
                Continue to Reset Password UI
              </Button>
            </Link>
            <Link to="/login">
              <Button type="button" variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <FormField
            label="Registered Work Email"
            htmlFor="forgot-email"
            required
            error={fieldError}
            hint="In production, a time-limited reset link will be emailed via your auth provider."
          >
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="operator@foodops-preview.invalid"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError) setFieldError(undefined);
              }}
              error={Boolean(fieldError)}
              leadingIcon={<Mail className="h-4 w-4" />}
              disabled={isLoading}
            />
          </FormField>

          <Button type="submit" className="w-full" loading={isLoading}>
            {isLoading ? 'Sending preview link...' : 'Send Recovery Link'}
          </Button>

          <div className="pt-1 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Admin Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
