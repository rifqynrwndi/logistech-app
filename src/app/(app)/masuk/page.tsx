import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { TransactionTable } from "@/components/transaction-table";
import { getAllTransactions, getCommentsByTransaction } from "@/lib/data";
import { encodeTransactions } from "@/lib/transaction-codec";


export const maxDuration = 60;

export const metadata = { title: "Transaksi masuk" };

export default async function MasukPage() {
  const [all, comments] = await Promise.all([
    getAllTransactions(),
    getCommentsByTransaction(),
  ]);
  const rows = all.filter((tx) => tx.status === "MASUK");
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
            Transaksi masuk
          </h2>
        </div>
        <Link
          href="/input/masuk"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
        >
          <PackagePlus className="size-4" strokeWidth={1.75} />
          Input MASUK
        </Link>
      </div>

      <TransactionTable
        payload={payload}
        status="MASUK"
        supplierByPoJson={supplierByPoJson}
        commentsByTransactionJson={JSON.stringify(comments)}
      />
    </div>
  );
}
