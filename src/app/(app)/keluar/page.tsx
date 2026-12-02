import Link from "next/link";
import { PackageMinus } from "lucide-react";
import { TransactionTable } from "@/components/transaction-table";
import { getAllTransactions } from "@/lib/data";
import { encodeTransactions } from "@/lib/transaction-codec";


export const metadata = { title: "Transaksi keluar" };

export default async function KeluarPage() {
  const all = await getAllTransactions();
  const rows = all.filter((tx) => tx.status === "KELUAR");
  const payload = encodeTransactions(rows);
  const supplierByPoJson = JSON.stringify(
    Object.fromEntries(
      all
        .filter((tx) => tx.po && tx.supplier)
        .map((tx) => [tx.po as string, tx.supplier as string]),
    ),
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-ink">
            Transaksi keluar
          </h2>
        </div>
        <Link
          href="/input/keluar"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
        >
          <PackageMinus className="size-4" strokeWidth={1.75} />
          Input KELUAR
        </Link>
      </div>

      <TransactionTable
        payload={payload}
        status="KELUAR"
        supplierByPoJson={supplierByPoJson}
      />
    </div>
  );
}
