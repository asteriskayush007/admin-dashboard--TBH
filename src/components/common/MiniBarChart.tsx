import { cn } from '@/lib/cn';

export interface BarChartDatum {
  id: string;
  label: string;
  value: number;
  secondaryLabel?: string;
  accentHex?: string;
}

interface MiniBarChartProps {
  data: BarChartDatum[];
  formatValue?: (value: number) => string;
  className?: string;
}

export function MiniBarChart({
  data,
  formatValue = (v) => v.toLocaleString('en-IN'),
  className,
}: MiniBarChartProps) {
  const max = Math.max(1, ...data.map((item) => item.value));

  return (
    <div className={cn('space-y-3.5', className)}>
      {data.map((item) => {
        const percent = Math.max(4, Math.round((item.value / max) * 100));

        return (
          <div key={item.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                {item.accentHex && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.accentHex }}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate font-medium text-foreground">
                  {item.label}
                </span>
                {item.secondaryLabel && (
                  <span className="hidden truncate text-muted-foreground sm:inline">
                    {item.secondaryLabel}
                  </span>
                )}
              </div>
              <span className="shrink-0 font-mono font-medium tabular-nums text-foreground">
                {formatValue(item.value)}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${percent}%`,
                  backgroundColor: item.accentHex ?? 'hsl(var(--primary))',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
