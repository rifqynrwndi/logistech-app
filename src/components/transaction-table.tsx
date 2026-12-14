"use client";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  MessageSquare,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FilterSelect } from "@/components/filter-select";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { getNotaSiblings } from "@/lib/nota";
import { deleteRow, updateRow } from "@/lib/save-client";
import { decodeTransactions } from "@/lib/transaction-codec";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import {
  getBackdateNote,
  getKeterangan,
  getNote,
  getPetugas,
} from "@/lib/note";
import { paginate } from "@/lib/table-state";
import { quantityEquivalents } from "@/lib/units";
import {
  createDateContext,
  dateOptions,
  filterTransactions,
  readTransactionFilters,
  transactionSearchParams,
  type DateFilter,
} from "@/lib/transaction-view";
import type { SheetCommentThread, Status, Transaction } from "@/lib/types";

const PAGE_SIZE = 50;

type RowOverrides = {
  key: string;
  updated: Record<string, Transaction>;
  deleted: string[];
};

const EMPTY_OVERRIDES: RowOverrides = {
  key: "\u0000",
  updated: {},
  deleted: [],
};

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

export function TransactionTable({
  payload,
  status,
  supplierByPoJson,
  commentsByTransactionJson,
}: {
  payload: string;
  status: Status;
  supplierByPoJson?: string;
  commentsByTransactionJson?: string;
}) {
  const decoded = useMemo(() => decodeTransactions(payload), [payload]);
  const [overrides, setOverrides] = useState<RowOverrides>({
    key: payload,
    updated: {},
    deleted: [],
  });
  const activeOverrides =
    overrides.key === payload ? overrides : EMPTY_OVERRIDES;
  const deletedSet = useMemo(
    () => new Set(activeOverrides.deleted),
    [activeOverrides.deleted],
  );
  const transactions = useMemo(
    () =>
      decoded
        .filter((tx) => !deletedSet.has(tx.id))
        .map((tx) => activeOverrides.updated[tx.id] ?? tx),
    [decoded, deletedSet, activeOverrides.updated],
  );
  const commentsByTransaction = useMemo<Record<string, SheetCommentThread[]>>(
    () =>
      commentsByTransactionJson
        ? JSON.parse(commentsByTransactionJson)
        : {},
    [commentsByTransactionJson],
  );
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initial = useMemo(
    () => readTransactionFilters(searchParams),
    [searchParams],
  );
  const [query, setQuery] = useState(initial.filters.query);
  const [dateFilter, setDateFilter] = useState<DateFilter>(
    initial.filters.dateFilter,
  );
  const [from, setFrom] = useState(initial.filters.from);
  const [to, setTo] = useState(initial.filters.to);
  const [tujuan, setTujuan] = useState(initial.filters.tujuan);
  const [supplier, setSupplier] = useState(initial.filters.supplier);
  const [po, setPo] = useState(initial.filters.po);
  const [petugas, setPetugas] = useState(initial.filters.petugas);
  const [page, setPage] = useState(initial.page);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const selectedQuantity = selected
    ? quantityEquivalents(selected.code, selected.namaItem, selected.jumlah)
    : null;
  const selectedComments = selected
    ? commentsByTransaction[selected.id] ?? []
    : [];
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    tanggal: "",
    qty: "",
    po: "",
    supplier: "",
    tujuan: "",
    keterangan: "",
  });
  const [pending, setPending] = useState(false);
  // Compute date bounds once. Calling todayISO()/Intl per row made
  // filtering 27k+ transactions take seconds.
  const dateContext = useMemo(() => createDateContext(), []);
  const deferredQuery = useDeferredValue(query);
  const deferredDateFilter = useDeferredValue(dateFilter);
  const deferredFrom = useDeferredValue(from);
  const deferredTo = useDeferredValue(to);
  const deferredTujuan = useDeferredValue(tujuan);
  const deferredSupplier = useDeferredValue(supplier);
  const deferredPo = useDeferredValue(po);
  const deferredPetugas = useDeferredValue(petugas);

  const tujuanOptions = useMemo(
    () => Array.from(new Set(transactions.map((tx) => tx.tujuan))).sort(),
    [transactions],
  );
  const supplierOptions = useMemo(
    () =>
      Array.from(
        new Set(
          transactions
            .map((tx) => tx.supplier)
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort(),
    [transactions],
  );
  const petugasOptions = useMemo(
    () =>
      Array.from(
        new Set(transactions.map((tx) => getPetugas(tx.keterangan))),
      ).sort(),
    [transactions],
  );
  const poOptions = useMemo(
    () =>
      Array.from(
        new Set(
          transactions
            .map((tx) => tx.po)
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort(),
    [transactions],
  );
  const supplierByPo = useMemo(() => {
    const map = new Map<string, string>();
    try {
      const parsed = JSON.parse(supplierByPoJson ?? "{}") as Record<
        string,
        string
      >;
      for (const [po, supplier] of Object.entries(parsed)) {
        map.set(po, supplier);
      }
    } catch {
      // Fall back to the current page data below.
    }
    for (const tx of transactions) {
      if (tx.po && tx.supplier && !map.has(tx.po)) {
        map.set(tx.po, tx.supplier);
      }
    }
    return map;
  }, [transactions, supplierByPoJson]);

  const filtered = useMemo(
    () =>
      filterTransactions(
        transactions,
        {
          query: deferredQuery,
          dateFilter: deferredDateFilter,
          from: deferredFrom,
          to: deferredTo,
          tujuan: deferredTujuan,
          supplier: deferredSupplier,
          po: deferredPo,
          petugas: deferredPetugas,
        },
        dateContext,
      ),
    [
      transactions,
      deferredQuery,
      deferredDateFilter,
      deferredFrom,
      deferredTo,
      deferredTujuan,
      deferredSupplier,
      deferredPo,
      deferredPetugas,
      dateContext,
    ],
  );

  useEffect(() => {
    // Next patches history.replaceState and re-renders the router tree.
    // Debounce so changing date/range does not trigger a render per keystroke.
    const timer = window.setTimeout(() => {
      const params = transactionSearchParams(
        { query, dateFilter, from, to, tujuan, supplier, po, petugas },
        page,
      );
      const suffix = params.toString();
      const target = `${pathname}${suffix ? `?${suffix}` : ""}`;
      if (`${window.location.pathname}${window.location.search}` !== target) {
        // Keep Next's internal history state so replaceState does not trigger
        // App Router restore/render. We only need the URL for reload/back.
        window.history.replaceState(window.history.state, "", target);
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [
    pathname,
    query,
    dateFilter,
    from,
    to,
    tujuan,
    supplier,
    po,
    petugas,
    page,
  ]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const pageData = paginate(filtered, page, PAGE_SIZE);
  const totalPages = pageData.totalPages;
  const pageRows = pageData.rows;
  const hasFilters =
    query.trim() !== "" ||
    dateFilter !== "all" ||
    from !== "" ||
    to !== "" ||
    tujuan !== "all" ||
    supplier !== "all" ||
    po !== "all" ||
    petugas !== "all";

  const siblings = selected
    ? getNotaSiblings(transactions, selected)
    : [];

  function resetFilters() {
    setQuery("");
    setDateFilter("all");
    setFrom("");
    setTo("");
    setTujuan("all");
    setSupplier("all");
    setPo("all");
    setPetugas("all");
    setPage(1);
  }

  function openDetail(tx: Transaction) {
    setSelected(tx);
    setEditing(false);
  }

  function startEdit() {
    if (!selected) return;
    setForm({
      tanggal: selected.tanggal,
      qty: String(selected.jumlah),
      po: selected.po ?? "",
      supplier: selected.supplier ?? "",
      tujuan: selected.tujuan,
      keterangan: selected.keterangan,
    });
    setEditing(true);
  }

  async function handleUpdate() {
    if (!selected) return;
    const qty = Number(form.qty.replace(",", "."));
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error("Qty harus lebih dari 0.");
      return;
    }
    const po = form.po.trim();
    if (po && !/^\d{9}$/.test(po)) {
      toast.error("PO harus 9 digit atau dikosongkan.");
      return;
    }
    if (!form.tujuan.trim()) {
      toast.error("Tujuan wajib diisi.");
      return;
    }
    if (po && !form.supplier.trim()) {
      toast.error("Supplier wajib diisi kalau PO diisi.");
      return;
    }
    setPending(true);
    try {
      const result = await updateRow({
        id: selected.id,
        tanggal: form.tanggal,
        qty,
        po,
        supplier: form.supplier.trim(),
        tujuan: form.tujuan.trim(),
        keterangan: form.keterangan.trim(),
      });
      if (result.ok) {
        setOverrides((current) => {
          const base: RowOverrides =
            current.key === payload
              ? current
              : { key: payload, updated: {}, deleted: [] };
          return {
            ...base,
            updated: {
              ...base.updated,
              [selected.id]: {
                ...selected,
                tanggal: form.tanggal,
                jumlah: qty,
                po: po || null,
                supplier: form.supplier.trim() || null,
                tujuan: form.tujuan.trim(),
                keterangan: form.keterangan.trim(),
              },
            },
          };
        });
        toast.success("Transaksi diperbarui.");
        setEditing(false);
        setSelected(null);
      } else {
        toast.error(result.error ?? "Gagal memperbarui transaksi.");
      }
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!selected) return;
    setPending(true);
    try {
      const result = await deleteRow(selected.id);
      if (result.ok) {
        setOverrides((current) => {
          const base: RowOverrides =
            current.key === payload
              ? current
              : { key: payload, updated: {}, deleted: [] };
          return {
            ...base,
            deleted: [...base.deleted, selected.id],
          };
        });
        toast.success("Transaksi dihapus.");
        setSelected(null);
      } else {
        toast.error(result.error ?? "Gagal menghapus transaksi.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="rounded-xl border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
              {dateOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setDateFilter(option.value);
                    setPage(1);
                  }}
                  className={cn(
                    "h-7 rounded-md px-2.5 text-[11px] transition-colors",
                    dateFilter === option.value
                      ? "bg-surface-2 font-medium text-ink"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {dateFilter === "custom" && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    setPage(1);
                  }}
                  aria-label="Dari tanggal"
                  className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink focus:border-navy"
                />
                <span className="text-[11px] text-muted">–</span>
                <input
                  type="date"
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value);
                    setPage(1);
                  }}
                  aria-label="Sampai tanggal"
                  className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink focus:border-navy"
                />
              </div>
            )}

            <div className="relative min-w-[200px] flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
                strokeWidth={1.75}
              />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Cari item, kode, ID, PO, supplier..."
                aria-label="Cari transaksi"
                className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[12px] text-ink placeholder:text-muted focus:border-navy"
              />
            </div>

            <FilterSelect
              value={tujuan}
              options={[
                { value: "all", label: "Semua tujuan" },
                ...tujuanOptions.map((option) => ({ value: option, label: option })),
              ]}
              onChange={(value) => {
                setTujuan(value);
                setPage(1);
              }}
              placeholder="Semua tujuan"
              ariaLabel="Filter tujuan"
              className="w-[150px]"
            />

            <FilterSelect
              value={supplier}
              options={[
                { value: "all", label: "Semua supplier" },
                ...supplierOptions.map((option) => ({ value: option, label: option })),
              ]}
              onChange={(value) => {
                setSupplier(value);
                setPage(1);
              }}
              placeholder="Semua supplier"
              ariaLabel="Filter supplier"
              className="w-[170px]"
            />

            <FilterSelect
              value={po}
              options={[
                { value: "all", label: "Semua PO" },
                { value: "none", label: "Tanpa PO" },
                ...poOptions.map((option) => ({ value: option, label: option })),
              ]}
              onChange={(value) => {
                setPo(value);
                setPage(1);
              }}
              placeholder="Semua PO"
              ariaLabel="Filter PO"
              className="w-[140px]"
              inputClassName="font-mono"
            />

            <FilterSelect
              value={petugas}
              options={[
                { value: "all", label: "Semua petugas" },
                ...petugasOptions.map((option) => ({ value: option, label: option })),
              ]}
              onChange={(value) => {
                setPetugas(value);
                setPage(1);
              }}
              placeholder="Semua petugas"
              ariaLabel="Filter petugas"
              className="w-[140px]"
            />

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-8 rounded-lg px-2 text-[11px] text-muted transition-colors hover:text-ink"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>
              {formatNumber(filtered.length)} transaksi {status.toLowerCase()}
            </span>
            <span>
              Halaman {page} dari {totalPages}
            </span>
          </div>
        </div>

        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabel transaksi, geser horizontal"
        >
          <table className="w-full min-w-[1060px] text-left">
            <thead>
              <tr className="border-b border-line text-[11px] text-muted">
                <th className="px-4 py-2.5 font-medium">Tanggal</th>
                <th className="px-3 py-2.5 font-medium">Item</th>
                <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                <th className="px-3 py-2.5 font-medium">PO</th>
                <th className="px-3 py-2.5 font-medium">Supplier</th>
                <th className="px-3 py-2.5 font-medium">Tujuan</th>
                <th className="px-3 py-2.5 font-medium">Petugas</th>
                <th className="px-3 py-2.5 font-medium">Keterangan</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="w-10 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center">
                    <p className="text-sm font-medium text-ink">
                      Tidak ada transaksi yang cocok.
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Ubah filter atau mulai input baru.
                    </p>
                  </td>
                </tr>
              ) : (
                pageRows.map((tx) => {
                  const comments = commentsByTransaction[tx.id] ?? [];
                  return (
                  <tr
                    key={tx.id}
                    onClick={() => openDetail(tx)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openDetail(tx);
                      }
                    }}
                    className="cursor-pointer border-b border-line/70 text-[12px] transition-colors last:border-0 hover:bg-surface-2/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted">
                      {formatDate(tx.tanggal, "d-MMM-yyyy")}
                    </td>
                    <td className="max-w-[280px] px-3 py-3">
                      <p className="truncate text-ink">{tx.namaItem}</p>
                      <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted">
                        {tx.code}
                        {comments.length > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-amber/10 px-1.5 py-0.5 font-sans text-[10px] text-amber"
                            title={`${comments.length} komentar Sheets`}
                          >
                            <MessageSquare className="size-3" strokeWidth={1.75} />
                            {comments.length}
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-ink">
                      {formatNumber(tx.jumlah)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted">
                      {tx.po ?? "—"}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-muted">
                      {tx.supplier ?? "—"}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-muted">
                      {tx.tujuan}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">
                      {getPetugas(tx.keterangan)}
                    </td>
                    <td className="max-w-[220px] px-3 py-3 text-muted">
                      <p
                        className="truncate"
                        title={getKeterangan(tx.keterangan) || undefined}
                      >
                        {getKeterangan(tx.keterangan) || "—"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="px-3 py-3 text-muted">
                      <ChevronRight className="size-4" strokeWidth={1.75} />
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="text-[11px] text-muted">
            Menampilkan {pageRows.length} dari {formatNumber(filtered.length)} baris
          </p>
          <Pagination
            page={pageData.page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-40 bg-[rgba(15,18,22,0.45)]"
          role="presentation"
          onMouseDown={() => setSelected(null)}
        >
          <aside
            className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l border-line bg-surface shadow-[var(--shadow)]"
            role="dialog"
            aria-modal="true"
            aria-label="Detail transaksi"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line p-5">
              <div>
                <StatusBadge status={selected.status} />
                <h3 className="mt-2 text-sm font-medium text-ink">
                  {selected.namaItem}
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {selected.code} · {formatDate(selected.tanggal, "d-MMM-yyyy")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-muted hover:bg-surface-2 hover:text-ink"
                aria-label="Tutup detail"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {editing ? (
                <div className="grid gap-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Tanggal</span>
                    <input
                      type="date"
                      value={form.tanggal}
                      onChange={(event) =>
                        setForm((value) => ({ ...value, tanggal: event.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-muted">Qty</span>
                      <input
                        inputMode="decimal"
                        value={form.qty}
                        onChange={(event) =>
                          setForm((value) => ({ ...value, qty: event.target.value }))
                        }
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-[12px] text-ink focus:border-navy"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-muted">PO</span>
                      <input
                        value={form.po}
                        onChange={(event) => {
                          const po = event.target.value;
                          setForm((value) => ({
                            ...value,
                            po,
                            supplier: supplierByPo.get(po.trim()) ?? "",
                          }));
                        }}
                        placeholder="9 digit atau kosong"
                        className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-[12px] text-ink focus:border-navy"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Supplier</span>
                    <input
                      list="edit-supplier-options"
                      value={form.supplier}
                      onChange={(event) =>
                        setForm((value) => ({ ...value, supplier: event.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy"
                    />
                    <datalist id="edit-supplier-options">
                      {supplierOptions.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Tujuan</span>
                    <input
                      list="edit-tujuan-options"
                      value={form.tujuan}
                      onChange={(event) =>
                        setForm((value) => ({ ...value, tujuan: event.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy"
                    />
                    <datalist id="edit-tujuan-options">
                      {tujuanOptions.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">
                      Petugas &amp; catatan
                    </span>
                    <textarea
                      rows={2}
                      value={form.keterangan}
                      onChange={(event) =>
                        setForm((value) => ({
                          ...value,
                          keterangan: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink focus:border-navy"
                    />
                  </label>

                  <p className="rounded-lg border border-line bg-surface-2/60 p-3 text-[11px] text-muted">
                    Status <span className="font-medium text-ink">{selected.status}</span>{" "}
                    dan item <span className="font-medium text-ink">{selected.code}</span>{" "}
                    tidak diubah dari sini. Hapus lalu buat baru jika item atau status salah.
                  </p>
                </div>
              ) : (
                <>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12px]">
                    <div>
                      <dt className="text-[11px] text-muted">Qty</dt>
                      <dd className="mt-0.5 font-mono text-lg tabular-nums text-ink">
                        {formatNumber(selected.jumlah)}{" "}
                        <span className="text-sm font-normal text-muted">
                          {selectedQuantity?.baseUnit}
                        </span>
                      </dd>
                      {selectedQuantity &&
                        selectedQuantity.alternatives.length > 0 && (
                          <dd className="mt-0.5 font-mono text-[11px] text-muted">
                            {selectedQuantity.alternatives
                              .map(
                                (alternative) =>
                                  `= ${formatNumber(alternative.value)} ${alternative.unit}`,
                              )
                              .join(" · ")}
                          </dd>
                        )}
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">PO</dt>
                      <dd className="mt-0.5 font-mono text-sm text-ink">
                        {selected.po ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Supplier</dt>
                      <dd className="mt-0.5 text-ink">{selected.supplier ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Tujuan</dt>
                      <dd className="mt-0.5 text-ink">{selected.tujuan}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Petugas</dt>
                      <dd className="mt-0.5 text-ink">
                        {getPetugas(selected.keterangan)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">ID</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-muted">
                        {selected.id}
                      </dd>
                    </div>
                  </dl>

                  {getNote(selected.keterangan) && (
                    <div className="mt-5 rounded-lg border border-line bg-surface-2/60 p-3">
                      <p className="text-[11px] text-muted">Catatan</p>
                      <p className="mt-1 text-[12px] text-ink">
                        {getNote(selected.keterangan)}
                      </p>
                    </div>
                  )}

                  {getBackdateNote(selected.keterangan) && (
                    <div className="mt-3 rounded-lg border border-amber/20 bg-amber/5 p-3">
                      <p className="text-[11px] text-amber">Dialihkan</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">
                        {getBackdateNote(selected.keterangan)}
                      </p>
                    </div>
                  )}

                  {selectedComments.length > 0 && (
                    <div className="mt-5">
                      <h4 className="text-xs font-medium text-ink">
                        Komentar Sheets
                      </h4>
                      <div className="mt-2 space-y-2">
                        {selectedComments.map((comment) => (
                          <div
                            key={comment.id}
                            className="rounded-lg border border-amber/20 bg-amber/5 p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-[11px] font-medium text-ink">
                                {comment.author}
                              </p>
                              <p className="shrink-0 text-[10px] text-muted">
                                {formatCommentTime(comment.createdTime)}
                              </p>
                            </div>
                            <p className="mt-1 text-[12px] text-ink">
                              {comment.content}
                            </p>
                            {(comment.column || comment.quote) && (
                              <p className="mt-1 font-mono text-[10px] text-muted">
                                {comment.column ? `Kolom ${comment.column}` : "Sel"}
                                {comment.quote ? ` · ${comment.quote}` : ""}
                              </p>
                            )}
                            {comment.replies.map((reply) => (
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
                    </div>
                  )}

                  {siblings.length > 1 && (
                    <div className="mt-5">
                      <h4 className="text-xs font-medium text-ink">Alokasi PO</h4>
                      <div className="mt-2 divide-y divide-line rounded-lg border border-line">
                        {siblings.map((tx) => (
                          <div
                            key={tx.id}
                            className="flex items-center justify-between gap-3 px-3 py-2 text-[11px]"
                          >
                            <span className="font-mono text-muted">{tx.po}</span>
                            <span className="text-ink">{tx.supplier}</span>
                            <span className="font-mono tabular-nums text-ink">
                              {formatNumber(tx.jumlah)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line p-4">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    disabled={pending}
                    className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-2 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleUpdate}
                    disabled={pending}
                    className="inline-flex h-9 items-center rounded-lg bg-navy px-3 text-xs font-medium text-surface hover:opacity-90 disabled:opacity-50"
                  >
                    {pending ? "Menyimpan..." : "Simpan perubahan"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-2"
                  >
                    Tutup
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={startEdit}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-2"
                    >
                      <Pencil className="size-4" strokeWidth={1.75} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={pending}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-red/20 bg-red/10 px-3 text-xs font-medium text-red-ink transition-colors hover:bg-red/15 disabled:opacity-50"
                    >
                      <Trash2 className="size-4" strokeWidth={1.75} />
                      {pending ? "Menghapus..." : "Hapus"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
