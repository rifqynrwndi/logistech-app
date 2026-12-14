import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  FileWarning,
  PackageMinus,
  PackagePlus,
  TrendingDown,
  TriangleAlert,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getDashboardData } from "@/lib/data";
import { formatDate, formatNumber, todayISO } from "@/lib/format";
import { getPetugas } from "@/lib/note";

export const maxDuration = 60;


export default async function DashboardPage() {
  const data = await getDashboardData();
  const today = todayISO();
  const maxActivity = Math.max(
    1,
    ...data.activity.map((day) => Math.max(day.keluar, day.masuk)),
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted">{formatDate(today, "d-MMM-yyyy")}</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
            Dashboard
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/input/keluar"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
          >
            <PackageMinus className="size-4" strokeWidth={1.75} />
            Input KELUAR
          </Link>
          <Link
            href="/input/masuk"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-2"
          >
            <PackagePlus className="size-4" strokeWidth={1.75} />
            Input MASUK
          </Link>
        </div>
      </div>

      <section className="mt-6 border-y border-line">
        <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="py-5 sm:pr-6">
            <p className="text-[11px] font-medium text-muted">Transaksi hari ini</p>
            <p className="mt-2 font-mono text-4xl font-medium tabular-nums tracking-[-0.03em] text-ink">
              {formatNumber(data.todayCount)}
            </p>
            <p className="mt-1 text-xs text-muted">
              dari {formatNumber(data.totalCount)} transaksi tercatat
            </p>
          </div>
          <div className="py-5 sm:px-6">
            <p className="text-[11px] font-medium text-muted">KELUAR hari ini</p>
            <p className="mt-2 font-mono text-4xl font-medium tabular-nums tracking-[-0.03em] text-ink">
              {formatNumber(data.todayKeluar)}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <ArrowUpRight className="size-3.5 text-red-ink" strokeWidth={1.75} />
              permintaan barang
            </p>
          </div>
          <div className="py-5 sm:pl-6">
            <p className="text-[11px] font-medium text-muted">MASUK hari ini</p>
            <p className="mt-2 font-mono text-4xl font-medium tabular-nums tracking-[-0.03em] text-ink">
              {formatNumber(data.todayMasuk)}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <ArrowDownLeft className="size-3.5 text-green" strokeWidth={1.75} />
              penerimaan barang
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="text-sm font-medium text-ink">Data health</h3>
          <p className="text-[11px] text-muted">
            Klik kartu untuk melihat baris yang perlu ditindak.
          </p>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            href="/keluar?po=none"
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-amber/10 text-amber">
                <FileWarning className="size-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-[11px] text-muted">Tanpa PO</p>
                <p className="mt-0.5 text-[12px] text-ink">
                  <span className="font-mono text-lg tabular-nums">
                    {formatNumber(data.noPoCount)}
                  </span>{" "}
                  transaksi
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted" strokeWidth={1.75} />
          </Link>

          <Link
            href="/stok?filter=minus"
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-red/10 text-red-ink">
                <TrendingDown className="size-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-[11px] text-muted">PO stok negatif</p>
                <p className="mt-0.5 text-[12px] text-ink">
                  <span className="font-mono text-lg tabular-nums">
                    {formatNumber(data.negativePoCount)}
                  </span>{" "}
                  PO
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted" strokeWidth={1.75} />
          </Link>

          <Link
            href="/stok?filter=below-min"
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-navy/10 text-navy">
                <Boxes className="size-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-[11px] text-muted">Item di bawah minimum</p>
                <p className="mt-0.5 text-[12px] text-ink">
                  <span className="font-mono text-lg tabular-nums">
                    {formatNumber(data.belowMinCount)}
                  </span>{" "}
                  item
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted" strokeWidth={1.75} />
          </Link>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-8">
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-medium text-ink">Aktivitas 7 hari</h3>
                <p className="mt-0.5 text-xs text-muted">
                  Jumlah transaksi per hari, bukan jumlah qty.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-[2px] bg-navy" />
                  KELUAR
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-[2px] bg-green" />
                  MASUK
                </span>
              </div>
            </div>

            <div className="mt-6 flex h-32 items-end justify-between gap-2 border-b border-line pb-0">
              {data.activity.map((day) => {
                return (
                  <div
                    key={day.date}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`${day.label}: ${day.keluar} KELUAR, ${day.masuk} MASUK`}
                  >
                    <div className="flex h-full w-full items-end justify-center gap-1">
                      <span
                        className="w-2 rounded-t-[2px] bg-navy"
                        style={{
                          height: `${Math.max(day.keluar ? 4 : 0, Math.round((day.keluar / Math.max(1, maxActivity)) * 100))}%`,
                        }}
                      />
                      <span
                        className="w-2 rounded-t-[2px] bg-green"
                        style={{
                          height: `${Math.max(day.masuk ? 4 : 0, Math.round((day.masuk / Math.max(1, maxActivity)) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-muted">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="xl:col-span-4">
          <div className="flex h-full flex-col rounded-xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
                  <TriangleAlert className="size-4 text-amber" strokeWidth={1.75} />
                  Perlu Cek
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  {data.perluCekItems} item · {data.perluCekPos} PO
                </p>
              </div>
              <Link
                href="/stok"
                className="text-[11px] font-medium text-navy hover:underline"
              >
                Lihat stok
              </Link>
            </div>

            <div className="mt-3 flex-1 space-y-0.5">
              {data.perluCekRows.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  Tidak ada item yang perlu dicek.
                </p>
              ) : (
                data.perluCekRows.map((row) => (
                  <Link
                    key={row.key}
                    href={
                      row.balance < 0
                        ? "/stok?filter=minus"
                        : "/stok?filter=below-min"
                    }
                    className="flex items-start justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-ink">
                        {row.itemName}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                        {row.itemCode}
                        {row.kind === "item"
                          ? " · stok item"
                          : row.kind === "no-po"
                            ? " · Tanpa PO"
                            : ` · PO ${row.po}`}
                      </p>
                    </div>
                    <span
                      className={
                        row.balance < 0
                          ? "shrink-0 font-mono text-[11px] font-medium text-red-ink"
                          : "shrink-0 text-[11px] font-medium text-amber"
                      }
                    >
                      {row.balance < 0
                        ? `Minus ${formatNumber(Math.abs(row.balance))}`
                        : "Di bawah min"}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h3 className="text-sm font-medium text-ink">Transaksi terakhir</h3>
            <p className="mt-0.5 text-xs text-muted">
              Sepuluh baris terbaru dari buku besar.
            </p>
          </div>
          <Link
            href="/keluar"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-navy hover:underline"
          >
            Lihat semua
            <ChevronRight className="size-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabel transaksi terakhir, geser horizontal"
        >
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-line text-[11px] text-muted">
                <th className="px-5 py-2.5 font-medium">Tanggal</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Item</th>
                <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                <th className="px-3 py-2.5 font-medium">PO</th>
                <th className="px-3 py-2.5 font-medium">Petugas</th>
                <th className="px-5 py-2.5 font-medium">Tujuan</th>
              </tr>
            </thead>
            <tbody>
              {data.recent.map((tx) => (
                <tr
                  key={tx.id}
                  className="border-b border-line/70 text-[12px] last:border-0"
                >
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-muted">
                    {formatDate(tx.tanggal, "d-MMM-yyyy")}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={tx.status} />
                  </td>
                  <td className="max-w-[260px] px-3 py-3">
                    <p className="truncate text-ink">{tx.namaItem}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {tx.code}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-ink">
                    {formatNumber(tx.jumlah)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted">
                    {tx.po ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">
                    {getPetugas(tx.keterangan)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">
                    {tx.tujuan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
