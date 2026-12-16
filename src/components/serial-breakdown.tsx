"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import type {
  SerialStockBreakdown,
  SerialStockRow,
} from "@/lib/serial-stock";

function SerialRowsTable({ rows }: { rows: SerialStockRow[] }) {
  return (
    <div className="max-h-[360px] overflow-y-auto">
      <table className="w-full min-w-[520px] text-left">
        <thead className="sticky top-0 z-[1] bg-surface-2 text-[10px] text-muted">
          <tr className="border-b border-line">
            <th className="w-16 px-3 py-2 font-medium">No urut</th>
            <th className="px-3 py-2 font-medium">PO</th>
            <th className="px-3 py-2 text-right font-medium">Masuk</th>
            <th className="px-3 py-2 text-right font-medium">Keluar</th>
            <th className="px-3 py-2 text-right font-medium">Sisa</th>
            <th className="w-24 px-3 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.serial}
              className={cn(
                "border-b border-line/50 text-[11px] last:border-0",
                !row.available && "text-muted",
              )}
            >
              <td className="px-3 py-1.5 font-mono font-medium text-ink">
                {row.serial}
              </td>
              <td
                className="px-3 py-1.5 font-mono text-[11px] text-ink"
                title={
                  row.startDate ? `Sejak ${formatDate(row.startDate)}` : undefined
                }
              >
                {row.po ?? "—"}
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                {formatNumber(row.incoming)}
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                {formatNumber(row.outgoing)}
              </td>
              <td
                className={cn(
                  "px-3 py-1.5 text-right font-mono font-medium tabular-nums",
                  row.available ? "text-ink" : "text-muted",
                )}
              >
                {formatNumber(row.balance)}
              </td>
              <td className="px-3 py-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[10px]",
                    row.available ? "text-green" : "text-muted",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      row.available ? "bg-green" : "bg-muted",
                    )}
                  />
                  {row.available ? "Tersedia" : "Habis"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SerialBreakdownPanel({
  breakdown,
}: {
  breakdown: SerialStockBreakdown;
}) {
  const [showEmpty, setShowEmpty] = useState(false);
  const availableRows = breakdown.rows.filter((row) => row.available);
  const emptyRows = breakdown.rows.filter((row) => !row.available);

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-ink">
            Rincian nomor urut
          </p>
          <p className="mt-0.5 truncate text-[10px] text-muted">
            {breakdown.itemName} · {breakdown.itemCode}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="rounded-full bg-green/10 px-2 py-0.5 font-medium text-green">
            Tersedia {availableRows.length}
          </span>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium text-muted">
            Habis {emptyRows.length}
          </span>
          <span className="rounded-full bg-navy/10 px-2 py-0.5 font-medium text-navy">
            Sisa {formatNumber(breakdown.totalBalance)}
          </span>
        </div>
      </div>

      {availableRows.length > 0 ? (
        <SerialRowsTable rows={availableRows} />
      ) : (
        <p className="px-3 py-4 text-center text-[11px] text-muted">
          Tidak ada nomor urut yang tersedia.
        </p>
      )}

      {emptyRows.length > 0 && (
        <div className="border-t border-line">
          <button
            type="button"
            onClick={() => setShowEmpty((current) => !current)}
            aria-expanded={showEmpty}
            className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-[11px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {showEmpty ? (
              <ChevronDown className="size-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronRight className="size-3.5" strokeWidth={1.75} />
            )}
            {showEmpty ? "Sembunyikan" : "Tampilkan"} {emptyRows.length} nomor
            habis
          </button>
          {showEmpty && (
            <div className="border-t border-line">
              <SerialRowsTable rows={emptyRows} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
