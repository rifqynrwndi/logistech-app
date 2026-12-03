import { cn } from "@/lib/cn";

export function SkeletonPage({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className={cn("animate-pulse space-y-6", className)}
    >
      {children}
    </div>
  );
}

export function PageTitleSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <div className="h-9 w-56 max-w-full rounded bg-surface-2" />
      </div>
      {action && <div className="h-9 w-32 rounded-lg bg-surface-2" />}
    </div>
  );
}

export function FilterBarSkeleton({ selects = 3 }: { selects?: number }) {
  return (
    <div className="space-y-3 border-b border-line p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="h-8 w-36 rounded-lg bg-surface-2" />
        <div className="h-8 min-w-[180px] flex-1 rounded-lg bg-surface-2" />
        {Array.from({ length: selects }).map((_, index) => (
          <div key={index} className="h-8 w-32 rounded-lg bg-surface-2" />
        ))}
      </div>
      <div className="flex justify-between">
        <div className="h-3 w-28 rounded bg-surface-2" />
        <div className="h-3 w-32 rounded bg-surface-2" />
      </div>
    </div>
  );
}

export function TableSkeleton({
  columns = 7,
  rows = 8,
  minWidth = 900,
  withHeader = true,
}: {
  columns?: number;
  rows?: number;
  minWidth?: number;
  withHeader?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left" style={{ minWidth }}>
          {withHeader && (
            <thead>
              <tr className="border-b border-line">
                {Array.from({ length: columns }).map((_, index) => (
                  <th key={index} className="px-3 py-3">
                    <div className="h-3 w-16 rounded bg-surface-2" />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {Array.from({ length: rows }).map((_, row) => (
              <tr key={row} className="border-b border-line/70 last:border-0">
                {Array.from({ length: columns }).map((_, column) => (
                  <td key={column} className="px-3 py-3">
                    <div
                      className={cn(
                        "h-3 rounded bg-surface-2",
                        column === 0 ? "w-20" : column === 1 ? "w-40" : "w-24",
                      )}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between border-t border-line px-4 py-3">
        <div className="h-3 w-28 rounded bg-surface-2" />
        <div className="h-7 w-40 rounded-lg bg-surface-2" />
      </div>
    </div>
  );
}

export function CardSkeleton({
  className,
  rows = 3,
}: {
  className?: string;
  rows?: number;
}) {
  return (
    <div className={cn("rounded-xl border border-line bg-surface p-5", className)}>
      <div className="h-4 w-36 rounded bg-surface-2" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="h-9 rounded-lg bg-surface-2/70" />
        ))}
      </div>
    </div>
  );
}

export function FieldSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="h-3 w-20 rounded bg-surface-2" />
      <div className="h-9 rounded-lg bg-surface-2" />
    </div>
  );
}
