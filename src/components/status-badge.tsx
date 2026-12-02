import { cn } from "@/lib/cn";
import type { Status } from "@/lib/types";

export function StatusBadge({
  status,
  className,
}: {
  status: Status;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-medium",
        status === "KELUAR"
          ? "border-red/20 bg-red/10 text-red-ink"
          : "border-green/20 bg-green/10 text-green",
        className,
      )}
    >
      {status}
    </span>
  );
}
