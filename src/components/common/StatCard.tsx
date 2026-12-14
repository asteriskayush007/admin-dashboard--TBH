import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

interface StatCardProps {
  title: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  className?: string;
}

export function StatCard({
  title,
  value,
  helper,
  icon: Icon,
  delta,
  deltaTone = 'neutral',
  className,
}: StatCardProps) {
  const badgeVariant =
    deltaTone === 'positive'
      ? 'success'
      : deltaTone === 'negative'
      ? 'destructive'
      : 'secondary';

  return (
    <Card className={cn('transition-shadow hover:shadow-elevated', className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </CardTitle>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-subtle text-muted-foreground">
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {value}
          </div>
          {delta && (
            <Badge variant={badgeVariant} className="shrink-0 font-mono text-[11px]">
              {delta}
            </Badge>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}
