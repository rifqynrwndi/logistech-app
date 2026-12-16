import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import type { SerialStockBreakdown } from "@/lib/serial-stock";

export function SerialBreakdownPanel({
  breakdown,
}: {
  breakdown: SerialStockBreakdown;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="border-b border-line px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[12px] font-medium text-ink">
              Rincian nomor urut
            </p>
            <p className="mt-0.5 text-[10px] text-muted">
              {breakdown.itemName} · {breakdown.itemCode}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="rounded-full bg-green/10 px-2 py-0.5 font-medium text-green">
              Tersedia {breakdown.availableSerials.length} nomor
            </span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium text-muted">
              Habis {breakdown.emptySerials.length} nomor
            </span>
            <span className="rounded-full bg-navy/10 px-2 py-0.5 font-medium text-navy">
              Sisa {formatNumber(breakdown.totalBalance)}
            </span>
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-muted">
          {breakdown.availableSerials.length > 0 ? (
            <>
              <span className="font-medium text-green">Masih ada:</span>{" "}
              {breakdown.availableSerials.join(", ")}
            </>
          ) : (
            "Tidak ada nomor urut yang tersedia."
          )}
          {breakdown.emptySerials.length > 0 && (
            <>
              {" · "}
              <span className="font-medium text-muted">Habis:</span>{" "}
              {breakdown.emptySerials.join(", ")}
            </>
          )}
        </p>
      </div>

      <div className="max-h-[420px] overflow-y-auto">
        <table className="w-full min-w-[560px] text-left">
          <thead className="sticky top-0 z-[1] bg-surface-2 text-[10px] text-muted">
            <tr className="border-b border-line">
              <th className="px-3 py-2 font-medium">No urut</th>
              <th className="px-3 py-2 font-medium">PO terakhir</th>
              <th className="px-3 py-2 text-right font-medium">Masuk</th>
              <th className="px-3 py-2 text-right font-medium">Keluar</th>
              <th className="px-3 py-2 text-right font-medium">Sisa</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.rows.map((row) => (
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
                <td className="px-3 py-1.5">
                  <span className="block font-mono text-[11px] text-ink">
                    {row.po ?? "—"}
                  </span>
                  {row.startDate && (
                    <span className="block text-[10px] text-muted">
                      sejak {formatDate(row.startDate)}
                    </span>
                  )}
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

      <p className="border-t border-line px-3 py-2 text-[10px] leading-relaxed text-muted">
        Dihitung dari MASUK terakhir tiap nomor urut di PO-nya dan semua KELUAR
        setelah tanggal itu. Qty yang menulis beberapa nomor urut dibagi rata.
        Total rincian bisa berbeda dari total stok PO karena data lama dan
        netting. PO tanpa sisa tidak ditampilkan di daftar PO item ini.
      </p>
    </div>
  );
}
