import Link from "next/link";
import { ArrowUpRight, MessageSquare } from "lucide-react";
import { ResolveCommentButton } from "@/components/resolve-comment-button";
import { getAllTransactions, getCommentsByTransaction } from "@/lib/data";
import { formatDate } from "@/lib/format";
import type { SheetCommentThread, Transaction } from "@/lib/types";

export const maxDuration = 60;

export const metadata = { title: "Perlu revisi" };

function formatCommentTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function latestCommentTime(threads: SheetCommentThread[]) {
  return Math.max(
    ...threads.map((thread) => new Date(thread.createdTime).getTime() || 0),
  );
}

export default async function RevisiPage() {
  const [comments, all] = await Promise.all([
    getCommentsByTransaction(),
    getAllTransactions(),
  ]);
  const byId = new Map(all.map((transaction) => [transaction.id, transaction]));

  const items = Object.entries(comments)
    .map(([id, threads]) => ({
      transaction: byId.get(id) as Transaction | undefined,
      threads,
    }))
    .filter(
      (item): item is { transaction: Transaction; threads: SheetCommentThread[] } =>
        Boolean(item.transaction),
    )
    .sort((a, b) => latestCommentTime(b.threads) - latestCommentTime(a.threads));

  const commentCount = items.reduce(
    (total, item) => total + item.threads.length,
    0,
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted">Sheets</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
            Perlu revisi
          </h2>
          <p className="mt-1 text-xs text-muted">
            Komentar open pada sel kuning, atau komentar baru dalam 7 hari
            terakhir.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[11px] text-muted">
          <MessageSquare className="size-3.5" strokeWidth={1.75} />
          {commentCount} komentar · {items.length} transaksi
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center">
          <p className="text-sm font-medium text-ink">Tidak ada revisi.</p>
          <p className="mt-1 text-xs text-muted">
            Komentar yang perlu ditindaklanjuti akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ transaction, threads }) => {
            const href = `/${
              transaction.status === "KELUAR" ? "keluar" : "masuk"
            }?q=${encodeURIComponent(transaction.id)}`;

            return (
              <article
                key={transaction.id}
                className="rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">
                      {formatDate(transaction.tanggal, "d-MMM-yyyy")} ·{" "}
                      {transaction.status}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-medium text-ink">
                      {transaction.namaItem}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {transaction.code} · {transaction.id}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      PO {transaction.po ?? "—"} ·{" "}
                      {transaction.supplier ?? "—"} · {transaction.tujuan}
                    </p>
                  </div>
                  <Link
                    href={href}
                    prefetch={false}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface-2"
                  >
                    Buka transaksi
                    <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                  </Link>
                </div>

                <div className="mt-3 space-y-2">
                  {threads.map((thread) => (
                    <div
                      key={thread.id}
                      className="rounded-lg border border-amber/20 bg-amber/5 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-ink">
                            {thread.author}
                          </p>
                          <p className="text-[10px] text-muted">
                            {formatCommentTime(thread.createdTime)}
                          </p>
                        </div>
                        <ResolveCommentButton commentId={thread.id} />
                      </div>
                      <p className="mt-1.5 text-[12px] text-ink">
                        {thread.content}
                      </p>
                      {(thread.column || thread.quote) && (
                        <p className="mt-1 font-mono text-[10px] text-muted">
                          {thread.column ? `Kolom ${thread.column}` : "Sel"}
                          {thread.quote ? ` · ${thread.quote}` : ""}
                        </p>
                      )}
                      {thread.replies.map((reply) => (
                        <div
                          key={reply.id}
                          className="mt-2 border-l-2 border-line pl-2"
                        >
                          <p className="text-[10px] text-muted">
                            {reply.author}
                          </p>
                          {reply.content && (
                            <p className="text-[11px] text-ink">
                              {reply.content}
                            </p>
                          )}
                          {reply.action === "RESOLVE" && (
                            <p className="text-[10px] text-amber">
                              Ditandai selesai
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
