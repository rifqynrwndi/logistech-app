import { subDays } from "date-fns";
import { todayISO } from "./format";
import { getPetugas } from "./note";
import type { Transaction } from "./types";

export type DateFilter = "all" | "today" | "7d" | "month" | "custom";

export const dateOptions: { value: DateFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "month", label: "Bulan ini" },
  { value: "custom", label: "Rentang" },
];

export const dateFilterValues = new Set<DateFilter>(
  dateOptions.map((option) => option.value),
);

export interface TransactionFilters {
  query: string;
  dateFilter: DateFilter;
  from: string;
  to: string;
  tujuan: string;
  supplier: string;
  po: string;
  petugas: string;
}

export interface DateContext {
  today: string;
  weekStart: string;
  monthPrefix: string;
}

export const defaultTransactionFilters: TransactionFilters = {
  query: "",
  dateFilter: "all",
  from: "",
  to: "",
  tujuan: "all",
  supplier: "all",
  po: "all",
  petugas: "all",
};

export function createDateContext(today = todayISO()): DateContext {
  return {
    today,
    weekStart: subDays(new Date(today), 6).toISOString().slice(0, 10),
    monthPrefix: today.slice(0, 7),
  };
}

function matchesDate(
  tx: Transaction,
  filter: DateFilter,
  from: string,
  to: string,
  context: DateContext,
) {
  if (filter === "today") return tx.tanggal === context.today;
  if (filter === "7d") return tx.tanggal >= context.weekStart;
  if (filter === "month") return tx.tanggal.slice(0, 7) === context.monthPrefix;
  if (filter === "custom") {
    if (from && tx.tanggal < from) return false;
    if (to && tx.tanggal > to) return false;
    return true;
  }
  return true;
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
  context: DateContext,
) {
  const needle = filters.query.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (
      !matchesDate(
        tx,
        filters.dateFilter,
        filters.from,
        filters.to,
        context,
      )
    ) {
      return false;
    }
    if (filters.tujuan !== "all" && tx.tujuan !== filters.tujuan) return false;
    if (filters.supplier !== "all" && tx.supplier !== filters.supplier) {
      return false;
    }
    if (filters.po === "none") {
      if (tx.po) return false;
    } else if (filters.po !== "all" && tx.po !== filters.po) {
      return false;
    }
    if (
      filters.petugas !== "all" &&
      getPetugas(tx.keterangan) !== filters.petugas
    ) {
      return false;
    }
    if (!needle) return true;
    return [
      tx.id,
      tx.namaItem,
      tx.code,
      tx.po ?? "",
      tx.supplier ?? "",
      tx.tujuan,
      tx.keterangan,
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
}

export function readTransactionFilters(searchParams: URLSearchParams) {
  const date = searchParams.get("date");
  const parsedPage = Number(searchParams.get("page"));

  return {
    filters: {
      query: searchParams.get("q") ?? "",
      dateFilter:
        date && dateFilterValues.has(date as DateFilter)
          ? (date as DateFilter)
          : "all",
      from: searchParams.get("from") ?? "",
      to: searchParams.get("to") ?? "",
      tujuan: searchParams.get("tujuan") ?? "all",
      supplier: searchParams.get("supplier") ?? "all",
      po: searchParams.get("po") ?? "all",
      petugas: searchParams.get("petugas") ?? "all",
    } satisfies TransactionFilters,
    page:
      Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
  };
}

export function transactionSearchParams(
  filters: TransactionFilters,
  page: number,
) {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.dateFilter !== "all") params.set("date", filters.dateFilter);
  if (filters.dateFilter === "custom") {
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
  }
  if (filters.tujuan !== "all") params.set("tujuan", filters.tujuan);
  if (filters.supplier !== "all") params.set("supplier", filters.supplier);
  if (filters.po !== "all") params.set("po", filters.po);
  if (filters.petugas !== "all") params.set("petugas", filters.petugas);
  if (page > 1) params.set("page", String(page));
  return params;
}
