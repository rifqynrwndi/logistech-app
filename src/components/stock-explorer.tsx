"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Pagination } from "@/components/pagination";
import { SerialBreakdownPanel } from "@/components/serial-breakdown";
import { stockStatusOf } from "@/lib/stock-status";
import {
  groupTotal,
  itemMatchesStatus,
  poMatchesStatus,
  zeroLast,
  type StockStatusFilter,
} from "@/lib/stock-view";
import { paginate } from "@/lib/table-state";
import { formatDate, formatNumber } from "@/lib/format";
import type { SerialStockBreakdown } from "@/lib/serial-stock";
import type { StockRow } from "@/lib/types";

type GroupMode = "item" | "po";
const PAGE_SIZE = 25;

function stateOf(row: StockRow) {
  const status = stockStatusOf(row);
  const tone =
    status.key === "minus"
      ? { dot: "bg-red", text: "text-red-ink" }
      : status.key === "below-min"
        ? { dot: "bg-amber", text: "text-amber" }
        : status.key === "zero"
          ? { dot: "bg-muted", text: "text-muted" }
          : { dot: "bg-green", text: "text-muted" };
  return { ...status, ...tone };
}

function ReceivedDate({
  first,
  last,
}: {
  first: string | null;
  last: string | null;
}) {
  if (!first) return <span className="text-muted">—</span>;

  const start = formatDate(first, "d-MMM-yyyy");
  const end = last && last !== first ? formatDate(last, "d-MMM-yyyy") : null;
  const label = end ? `${start} – ${end}` : start;

  return (
    <span className="whitespace-nowrap text-[11px] text-muted" title={label}>
      {label}
    </span>
  );
}

function BalanceMeter({
  received,
  issued,
  balance,
}: {
  received: number;
  issued: number;
  balance: number;
}) {
  const label = `Diterima ${formatNumber(received)}, keluar ${formatNumber(issued)}, sisa ${formatNumber(balance)}`;

  if (balance < 0) {
    return (
      <div
        className="h-1.5 w-24 overflow-hidden rounded-full bg-red/15"
        title={label}
        role="img"
        aria-label={label}
      >
        <div className="h-full w-full rounded-full bg-red/70" />
      </div>
    );
  }

  const issuedPct = received > 0 ? Math.min(100, (issued / received) * 100) : 0;
  const remainingPct =
    received > 0 ? Math.max(0, Math.min(100, (balance / received) * 100)) : 0;

  return (
    <div
      className="flex h-1.5 w-24 overflow-hidden rounded-full bg-surface-2"
      title={label}
      role="img"
      aria-label={label}
    >
      <span className="h-full bg-ink/20" style={{ width: `${issuedPct}%` }} />
      <span className="h-full bg-navy" style={{ width: `${remainingPct}%` }} />
    </div>
  );
}

export function StockExplorer({
  rows,
  serialBreakdowns = [],
  initialFilter = "all",
}: {
  rows: StockRow[];
  serialBreakdowns?: SerialStockBreakdown[];
  initialFilter?: StockStatusFilter;
}) {
  const itemRows = useMemo(() => rows.filter((row) => row.kind === "item"), [rows]);
  const serialByCode = useMemo(
    () =>
      new Map(
        serialBreakdowns.map((breakdown) => [breakdown.itemCode, breakdown]),
      ),
    [serialBreakdowns],
  );
  const [groupBy, setGroupBy] = useState<GroupMode>("item");
  const [query, setQuery] = useState("");
  const [balanceFilter, setBalanceFilter] =
    useState<StockStatusFilter>(initialFilter);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const itemGroups = useMemo(() => {
    return itemRows
      .map((item) => {
        const hideEmptyPos = serialByCode.has(item.itemCode);
        return {
          item,
          children: rows
            .filter(
              (row) =>
                (row.kind === "po" || row.kind === "no-po") &&
                row.itemCode === item.itemCode &&
                (!hideEmptyPos || row.balance > 0),
            )
            .sort(
              (a, b) =>
                zeroLast(a.balance, b.balance) ||
                (a.po ?? "Tanpa PO").localeCompare(b.po ?? "Tanpa PO"),
            ),
        };
      })
      .sort(
        (a, b) =>
          zeroLast(a.item.balance, b.item.balance) ||
          a.item.itemName.localeCompare(b.item.itemName),
      );
  }, [itemRows, rows, serialByCode]);

  const poGroups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; po: string; supplier: string; rows: StockRow[] }
    >();

    for (const row of rows) {
      if (row.kind === "item") continue;
      if (serialByCode.has(row.itemCode) && row.balance <= 0) continue;
      const key = row.po ?? "no-po";
      const group = map.get(key) ?? {
        key,
        po: row.po ?? "Tanpa PO",
        supplier: row.supplier ?? "—",
        rows: [],
      };
      group.rows.push(row);
      map.set(key, group);
    }

    return Array.from(map.values())
      .map((group) => ({
        ...group,
        rows: group.rows.sort(
          (a, b) =>
            zeroLast(a.balance, b.balance) ||
            a.itemName.localeCompare(b.itemName),
        ),
      }))
      .sort((a, b) => {
        const aTotal = groupTotal(a.rows).balance;
        const bTotal = groupTotal(b.rows).balance;
        return zeroLast(aTotal, bTotal) || a.po.localeCompare(b.po);
      });
  }, [rows, serialByCode]);

  const needle = query.trim().toLowerCase();

  const visibleItemGroups = useMemo(() => {
    return itemGroups.filter(({ item, children }) => {
      const matchesQuery =
        !needle ||
        [item.itemName, item.itemCode, ...children.map((child) => child.po ?? "")]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      if (!matchesQuery) return false;
      return itemMatchesStatus(item, children, balanceFilter);
    });
  }, [itemGroups, needle, balanceFilter]);

  const visiblePoGroups = useMemo(() => {
    return poGroups.filter((group) => {
      const total = groupTotal(group.rows);
      const matchesQuery =
        !needle ||
        [group.po, group.supplier, ...group.rows.map((row) => `${row.itemName} ${row.itemCode}`)]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      if (!matchesQuery) return false;
      return poMatchesStatus(total, group.rows, balanceFilter);
    });
  }, [poGroups, needle, balanceFilter]);

  function toggle(key: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const activeGroups =
    groupBy === "item" ? visibleItemGroups : visiblePoGroups;
  const pageData = paginate<unknown>(activeGroups, page, PAGE_SIZE);
  const totalGroups = pageData.total;
  const totalPages = pageData.totalPages;
  const currentPage = pageData.page;
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pagedItemGroups =
    groupBy === "item" ? visibleItemGroups.slice(pageStart, pageStart + PAGE_SIZE) : [];
  const pagedPoGroups =
    groupBy === "po" ? visiblePoGroups.slice(pageStart, pageStart + PAGE_SIZE) : [];

  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
            {(
              [
                { value: "item", label: "Per item" },
                { value: "po", label: "Per PO" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setGroupBy(option.value);
                  setPage(1);
                }}
                className={cn(
                  "h-7 rounded-md px-2.5 text-[11px] transition-colors",
                  groupBy === option.value
                    ? "bg-surface-2 font-medium text-ink"
                    : "text-muted hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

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
              placeholder="Cari item, kode, PO, supplier..."
              aria-label="Cari stok"
              className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[12px] text-ink placeholder:text-muted focus:border-navy"
            />
          </div>

          <select
            value={balanceFilter}
            onChange={(event) => {
              setBalanceFilter(event.target.value as StockStatusFilter);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink focus:border-navy"
            aria-label="Filter stok"
          >
            <option value="all">Semua status</option>
            <option value="safe">Aman</option>
            <option value="below-min">Di bawah minimum</option>
            <option value="minus">Minus</option>
            <option value="zero">Habis (sisa 0)</option>
          </select>

        </div>

        <div className="flex items-center justify-between text-[11px] text-muted">
          <span>
            {groupBy === "item"
              ? `${visibleItemGroups.length} item`
              : `${visiblePoGroups.length} PO`}
          </span>
          <span>Stok = diterima − keluar</span>
        </div>
      </div>

      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Tabel stok, geser horizontal"
      >
        <table className="w-full min-w-[1120px] text-left">
          <thead>
            <tr className="border-b border-line text-[11px] text-muted">
              <th className="px-4 py-2.5 font-medium">
                {groupBy === "item" ? "Item / PO" : "PO / Item"}
              </th>
              <th className="px-3 py-2.5 font-medium">Supplier</th>
              <th className="px-3 py-2.5 font-medium">Tanggal masuk</th>
              <th className="px-3 py-2.5 text-right font-medium">Diterima</th>
              <th className="px-3 py-2.5 text-right font-medium">Keluar</th>
              <th className="px-3 py-2.5 text-right font-medium">Sisa</th>
              <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Meter</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {groupBy === "item" ? (
              visibleItemGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">
                    Tidak ada item yang cocok.
                  </td>
                </tr>
              ) : (
                pagedItemGroups.map(({ item, children }) => {
                  const state = stateOf(item);
                  const open = expanded.has(item.key);
                  return (
                    <ItemGroupRows
                      key={item.key}
                      item={item}
                      poRows={children}
                      open={open}
                      onToggle={() => toggle(item.key)}
                      state={state}
                      serial={serialByCode.get(item.itemCode)}
                    />
                  );
                })
              )
            ) : visiblePoGroups.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">
                  Tidak ada PO yang cocok.
                </td>
              </tr>
            ) : (
              pagedPoGroups.map((group) => {
                const total = group.rows.reduce(
                  (acc, row) => ({
                    received: acc.received + row.received,
                    issued: acc.issued + row.issued,
                    balance: acc.balance + row.balance,
                  }),
                  { received: 0, issued: 0, balance: 0 },
                );
                const state = stateOf({
                  ...group.rows[0],
                  balance: total.balance,
                  received: total.received,
                  issued: total.issued,
                });
                return (
                  <PoGroupRows
                    key={group.key}
                    group={group}
                    total={total}
                    state={state}
                    serialByCode={serialByCode}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <p className="text-[11px] text-muted">
          Menampilkan {totalGroups === 0 ? 0 : pageStart + 1}–
          {Math.min(pageStart + PAGE_SIZE, totalGroups)} dari {totalGroups}{" "}
          {groupBy === "item" ? "item" : "PO"}
        </p>
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

function ItemGroupRows({
  item,
  poRows,
  open,
  onToggle,
  state,
  serial,
}: {
  item: StockRow;
  poRows: StockRow[];
  open: boolean;
  onToggle: () => void;
  state: { label: string; dot: string; text: string };
  serial?: SerialStockBreakdown;
}) {
  return (
    <>
      <tr className="border-b border-line/70 text-[12px]">
        <td className="px-4 py-3">
          <button
            type="button"
            onClick={onToggle}
            className="flex w-full items-start gap-2 text-left"
            aria-expanded={open}
          >
            {open ? (
              <ChevronDown className="mt-0.5 size-3.5 shrink-0 text-muted" strokeWidth={1.75} />
            ) : (
              <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-muted" strokeWidth={1.75} />
            )}
            <span className="min-w-0">
              <span className="block truncate font-medium text-ink">
                {item.itemName}
                {serial && (
                  <span className="ml-1.5 inline-block rounded bg-navy/10 px-1 py-0.5 align-middle text-[9px] font-medium text-navy">
                    nomor urut
                  </span>
                )}
              </span>
              <span className="mt-0.5 block font-mono text-[11px] text-muted">
                {item.itemCode}
              </span>
            </span>
          </button>
        </td>
        <td className="px-3 py-3 text-muted">—</td>
        <td className="px-3 py-3">
          <ReceivedDate first={item.firstReceived} last={item.lastReceived} />
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted">
          {formatNumber(item.received)}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted">
          {formatNumber(item.issued)}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] font-medium tabular-nums text-ink">
          {formatNumber(item.balance)}
        </td>
        <td className="hidden px-3 py-3 sm:table-cell">
          <BalanceMeter received={item.received} issued={item.issued} balance={item.balance} />
        </td>
        <td className="px-3 py-3">
          <span className={cn("inline-flex items-center gap-1.5 text-[11px]", state.text)}>
            <span className={cn("size-1.5 rounded-full", state.dot)} />
            {state.label}
          </span>
        </td>
      </tr>
      {open &&
        poRows.map((child) => {
          const childState = stateOf(child);
          return (
            <tr key={child.key} className="border-b border-line/50 bg-surface-2/30 text-[11px]">
              <td className="py-2.5 pl-11 pr-4">
                <span className="font-mono text-[11px] text-ink">
                  {child.po ?? "Tanpa PO"}
                </span>
              </td>
              <td className="px-3 py-2.5 text-muted">{child.supplier ?? "—"}</td>
              <td className="px-3 py-2.5">
                <ReceivedDate
                  first={child.firstReceived}
                  last={child.lastReceived}
                />
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-muted">
                {formatNumber(child.received)}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-muted">
                {formatNumber(child.issued)}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                {formatNumber(child.balance)}
              </td>
              <td className="hidden px-3 py-2.5 sm:table-cell">
                <BalanceMeter received={child.received} issued={child.issued} balance={child.balance} />
              </td>
              <td className="px-3 py-2.5">
                <span className={cn("inline-flex items-center gap-1.5 text-[11px]", childState.text)}>
                  <span className={cn("size-1.5 rounded-full", childState.dot)} />
                  {childState.label}
                </span>
              </td>
            </tr>
          );
        })}
      {open && serial && (
        <tr className="border-b border-line/60 bg-surface-2/20">
          <td colSpan={8} className="px-4 py-3 lg:pl-11">
            <SerialBreakdownPanel breakdown={serial} />
          </td>
        </tr>
      )}
    </>
  );
}

function PoGroupRows({
  group,
  total,
  state,
  serialByCode,
}: {
  group: { key: string; po: string; supplier: string; rows: StockRow[] };
  total: { received: number; issued: number; balance: number };
  state: { label: string; dot: string; text: string };
  serialByCode: Map<string, SerialStockBreakdown>;
}) {
  const [openSerial, setOpenSerial] = useState<string | null>(null);
  const dates = group.rows
    .flatMap((row) => [row.firstReceived, row.lastReceived])
    .filter((value): value is string => Boolean(value))
    .sort();

  return (
    <>
      <tr className="border-b border-line/70 bg-surface-2/40 text-[12px]">
        <td className="px-4 py-3">
          <span className="font-mono text-[11px] font-medium text-ink">{group.po}</span>
          <span className="ml-2 text-[11px] text-muted">
            {group.rows.length} item
          </span>
        </td>
        <td className="px-3 py-3 text-muted">{group.supplier}</td>
        <td className="px-3 py-3">
          <ReceivedDate
            first={dates[0] ?? null}
            last={dates.at(-1) ?? null}
          />
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted">
          {formatNumber(total.received)}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted">
          {formatNumber(total.issued)}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] font-medium tabular-nums text-ink">
          {formatNumber(total.balance)}
        </td>
        <td className="hidden px-3 py-3 sm:table-cell">
          <BalanceMeter received={total.received} issued={total.issued} balance={total.balance} />
        </td>
        <td className="px-3 py-3">
          <span className={cn("inline-flex items-center gap-1.5 text-[11px]", state.text)}>
            <span className={cn("size-1.5 rounded-full", state.dot)} />
            {state.label}
          </span>
        </td>
      </tr>
      {group.rows.map((row) => {
        const rowState = stateOf(row);
        const serial = serialByCode.get(row.itemCode);
        const serialOpen = openSerial === row.key;
        return (
          <Fragment key={row.key}>
            <tr className="border-b border-line/50 text-[11px]">
              <td className="py-2.5 pl-8 pr-4">
                <span className="block truncate text-ink">{row.itemName}</span>
                <span className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted">
                  {row.itemCode}
                  {serial && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSerial(serialOpen ? null : row.key)
                      }
                      aria-expanded={serialOpen}
                      className="inline-flex items-center gap-0.5 rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[9px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                    >
                      {serialOpen ? (
                        <ChevronDown
                          className="size-2.5"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <ChevronRight
                          className="size-2.5"
                          strokeWidth={1.75}
                        />
                      )}
                      Rincian nomor urut
                    </button>
                  )}
                </span>
              </td>
              <td className="px-3 py-2.5 text-muted">{row.supplier ?? "—"}</td>
              <td className="px-3 py-2.5">
                <ReceivedDate
                  first={row.firstReceived}
                  last={row.lastReceived}
                />
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-muted">
                {formatNumber(row.received)}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-muted">
                {formatNumber(row.issued)}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                {formatNumber(row.balance)}
              </td>
              <td className="hidden px-3 py-2.5 sm:table-cell">
                <BalanceMeter
                  received={row.received}
                  issued={row.issued}
                  balance={row.balance}
                />
              </td>
              <td className="px-3 py-2.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-[11px]",
                    rowState.text,
                  )}
                >
                  <span
                    className={cn("size-1.5 rounded-full", rowState.dot)}
                  />
                  {rowState.label}
                </span>
              </td>
            </tr>
            {serial && serialOpen && (
              <tr className="border-b border-line/60 bg-surface-2/20">
                <td colSpan={8} className="px-4 py-3 lg:pl-11">
                  <SerialBreakdownPanel breakdown={serial} />
                </td>
              </tr>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
