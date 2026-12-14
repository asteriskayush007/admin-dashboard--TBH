import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badgeText?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  badgeText,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <Card className="border-dashed bg-card/60">
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-subtle text-muted-foreground">
          <Icon className="h-5 w-5" />
        </div>
        {badgeText && (
          <Badge variant="outline" className="mb-2.5">
            {badgeText}
          </Badge>
        )}
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
        {actionLabel && onAction && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAction}
            className="mt-5"
          >
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
