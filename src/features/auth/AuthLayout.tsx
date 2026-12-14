import type React from 'react';
import { Utensils } from 'lucide-react';
import { PwaInstallButton } from '@/components/common/PwaStatusBar';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { BRAND_LIST } from '@/lib/brands';
import { cn } from '@/lib/cn';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-background text-foreground">
      {/* Top Utility Header */}
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Utensils className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground">
              FoodOps Admin
            </p>
            <p className="text-[11px] text-muted-foreground">
              Multi-Brand Control Plane
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="hidden sm:inline-flex">
            Mock Auth Preview
          </Badge>
          <PwaInstallButton />
          <ThemeToggle />
        </div>
      </header>

      {/* Centered Card Container */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-6">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-elevated sm:p-7">
          {/* Managed Brand Identity Bar */}
          <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-border pb-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Brands
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {BRAND_LIST.map((brand) => (
                <span
                  key={brand.id}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground"
                >
                  <span className={cn('h-2 w-2 rounded-full', brand.dotClass)} />
                  {brand.shortName}
                </span>
              ))}
            </div>
          </div>

          <div className="mb-5 space-y-1">
            <h1 className="type-h1 text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {children}
        </div>

        {footer && <div className="mt-4 text-center">{footer}</div>}
      </main>

      <footer className="px-4 py-4 text-center text-xs text-muted-foreground">
        FoodOps Enterprise Admin • Frontend Architecture Preview (No Backend Connected)
      </footer>
    </div>
  );
}
