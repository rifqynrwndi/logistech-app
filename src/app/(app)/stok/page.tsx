import { StockExplorer } from "@/components/stock-explorer";
import type { StockStatusFilter } from "@/lib/stock-view";
import { getSerialStockBreakdowns, getStockRows } from "@/lib/data";


export const maxDuration = 60;

export const metadata = { title: "Stok per PO" };

export default async function StokPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const params = await searchParams;
  const filters: Record<string, StockStatusFilter> = {
    safe: "safe",
    "below-min": "below-min",
    minus: "minus",
    zero: "zero",
    positive: "safe",
    negative: "minus",
  };
  const initialFilter = filters[params.filter ?? ""] ?? "all";
  const [rows, serialBreakdowns] = await Promise.all([
    getStockRows(),
    getSerialStockBreakdowns(),
  ]);

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-3xl font-semibold tracking-[-0.03em] text-ink">
          Stok per PO
        </h2>
      </div>

      <StockExplorer
        rows={rows}
        serialBreakdowns={serialBreakdowns}
        initialFilter={initialFilter}
      />
    </div>
  );
}
