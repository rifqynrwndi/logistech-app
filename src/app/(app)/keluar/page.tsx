import Link from "next/link";
import { FileSpreadsheet, PackageMinus } from "lucide-react";
import { TransactionTable } from "@/components/transaction-table";
import { getAllTransactions, getCommentsByTransaction } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { encodeTransactions } from "@/lib/transaction-codec";


export const maxDuration = 60;

export const metadata = { title: "Transaksi keluar" };

export default async function KeluarPage() {
  const [all, comments] = await Promise.all([
    getAllTransactions(),
    getCommentsByTransaction(),
  ]);
  const rows = all.filter((tx) => tx.status === "KELUAR");
  const todayCount = rows.filter((tx) => tx.tanggal === todayISO()).length;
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
        <div className="flex flex-wrap items-center gap-2">
          {todayCount > 0 ? (
            <a
              href="/api/export/keluar"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-2"
            >
              <FileSpreadsheet className="size-4" strokeWidth={1.75} />
              Export nota hari ini
            </a>
          ) : (
            <button
              type="button"
              disabled
              title="Belum ada transaksi KELUAR hari ini"
              className="inline-flex h-9 cursor-not-allowed items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink opacity-40"
            >
              <FileSpreadsheet className="size-4" strokeWidth={1.75} />
              Export nota hari ini
            </button>
          )}
          <Link
            href="/input/keluar"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
          >
            <PackageMinus className="size-4" strokeWidth={1.75} />
            Input KELUAR
          </Link>
        </div>
      </div>

      <TransactionTable
        payload={payload}
        status="KELUAR"
        supplierByPoJson={supplierByPoJson}
        commentsByTransactionJson={JSON.stringify(comments)}
      />
    </div>
  );
}
