import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

function pagesFor(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  if (current <= 3) {
    [2, 3, 4].forEach((page) => pages.add(page));
  }
  if (current >= total - 2) {
    [total - 1, total - 2, total - 3].forEach((page) => pages.add(page));
  }
  const sorted = Array.from(pages)
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);

  const result: (number | "ellipsis")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push("ellipsis");
    }
    result.push(page);
  });
  return result;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Navigasi halaman"
      className={cn("flex items-center gap-1", className)}
    >
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-surface-2 disabled:opacity-40"
        aria-label="Halaman sebelumnya"
      >
        <ChevronLeft className="size-4" strokeWidth={1.75} />
      </button>

      {pagesFor(page, totalPages).map((item, index) =>
        item === "ellipsis" ? (
          <span
            key={`ellipsis-${index}`}
            className="px-1 font-mono text-[11px] text-muted"
            aria-hidden="true"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-label={`Halaman ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-lg border text-[11px] font-medium transition-colors",
              item === page
                ? "border-navy bg-navy text-surface"
                : "border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-surface-2 disabled:opacity-40"
        aria-label="Halaman berikutnya"
      >
        <ChevronRight className="size-4" strokeWidth={1.75} />
      </button>
    </nav>
  );
}
