"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  PackageMinus,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FilterSelect } from "@/components/filter-select";
import { SelectMenu } from "@/components/select-menu";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import {
  buildNotaRows,
  getNextAnchor,
  suggestNotaAllocations,
  validateNotaLine,
  type NotaLineState,
} from "@/lib/nota";
import { convertToBase, getUnitOptions } from "@/lib/po";
import { saveRows } from "@/lib/save-client";
import {
  parseSerialNumbers,
  SERIAL_ITEM_CODE,
  type SerialPo,
} from "@/lib/serial";
import { useScrollActiveOption } from "@/lib/use-scroll-active-option";
import type { Allocation, ItemWithStock, PoBalance } from "@/lib/types";

type PendingLine = NotaLineState & { key: string };

const SERIAL_ITEM_NAME = "NOMOR URUT 3,5 X 1,5 BIRU 1 MIKA";

function needsSerialNumber(item: ItemWithStock | null) {
  if (!item) return false;
  return (
    item.code === SERIAL_ITEM_CODE ||
    item.name.trim().toUpperCase().includes(SERIAL_ITEM_NAME)
  );
}

interface KeluarFormProps {
  items: ItemWithStock[];
  poByCode: Record<string, PoBalance[]>;
  lastIssuedPoByCode: Record<string, string | null>;
  serialPoByNumber: Record<string, SerialPo>;
  serialPoBalances: PoBalance[];
  poSupplierNotes: Record<string, string>;
  tujuanOptions: string[];
  petugas: string;
  today: string;
}

function AllocationRuler({
  allocations,
  baseQty,
  unit,
}: {
  allocations: Allocation[];
  baseQty: number;
  unit: string;
}) {
  const segments = allocations.filter((allocation) => allocation.qty > 0);
  const total = segments.reduce((sum, allocation) => sum + allocation.qty, 0);

  if (baseQty <= 0) {
    return (
      <div className="flex h-10 items-center justify-center rounded-lg border border-dashed border-line bg-surface-2/40 text-[11px] text-muted">
        Masukkan qty untuk melihat alokasi.
      </div>
    );
  }

  const cuts = segments.slice(0, -1).map((_, index) => {
    const cumulative = segments
      .slice(0, index + 1)
      .reduce((sum, allocation) => sum + allocation.qty, 0);
    return (cumulative / baseQty) * 100;
  });

  const ariaLabel = `Alokasi ${formatNumber(total)} dari ${formatNumber(baseQty)} ${unit}: ${
    segments
      .map(
        (allocation) =>
          `${allocation.po || "Kekurangan"} ${formatNumber(allocation.qty)} ${unit}`,
      )
      .join(", ") || "belum ada alokasi"
  }`;

  return (
    <div>
      <div
        className="mat-grid relative h-10 overflow-hidden rounded-lg border border-line bg-surface-2"
        role="img"
        aria-label={ariaLabel}
      >
        <div className="absolute inset-0 flex">
          {segments.map((allocation, index) => (
            <div
              key={`${allocation.po}-${index}`}
              className={cn(
                "h-full border-r border-surface/60 last:border-r-0",
                allocation.shortfall ? "shortfall-hatch bg-red/5" : "bg-navy/90",
              )}
              style={{
                width: `${Math.max(0, (allocation.qty / baseQty) * 100)}%`,
              }}
              title={`${allocation.po || "Kekurangan"} · ${formatNumber(allocation.qty)} ${unit}`}
            />
          ))}
        </div>
        {cuts.map((cut, index) => (
          <span
            key={index}
            className="absolute top-0 h-full w-px bg-red"
            style={{ left: `${cut}%` }}
          />
        ))}
        {segments.length === 0 && (
          <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted">
            Belum ada alokasi
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        {segments.map((allocation, index) => (
          <span key={`${allocation.po}-${index}`} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "size-2 rounded-[2px]",
                allocation.shortfall ? "bg-red/30" : "bg-navy",
              )}
            />
            <span className="font-mono">{allocation.po || "Kekurangan"}</span>
            <span>{formatNumber(allocation.qty)}</span>
          </span>
        ))}
        <span className="ml-auto font-mono text-ink">
          {formatNumber(total)} / {formatNumber(baseQty)} {unit}
        </span>
      </div>
    </div>
  );
}

function AllocationTable({
  allocations,
  balances,
  unit,
  onQtyChange,
  onPoChange,
  onRemove,
}: {
  allocations: Allocation[];
  balances: PoBalance[];
  unit: string;
  onQtyChange: (index: number, value: number) => void;
  onPoChange: (index: number, po: string) => void;
  onRemove: (index: number) => void;
}) {
  if (allocations.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-surface-2/40 px-3 py-4 text-center text-[11px] text-muted">
        Belum ada alokasi. Masukkan qty atau tambah PO.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table className="w-full text-left text-[11px]">
        <thead>
          <tr className="border-b border-line bg-surface-2/40 text-[11px] text-muted">
            <th className="px-2.5 py-2 font-medium">PO / Supplier</th>
            <th className="px-2 py-2 text-right font-medium">Stok</th>
            <th className="px-2 py-2 text-right font-medium">Qty</th>
            <th className="w-8 px-1 py-2" />
          </tr>
        </thead>
        <tbody>
          {allocations.map((allocation, index) => (
            <tr key={`${allocation.po}-${index}`} className="border-b border-line/70 last:border-0">
              <td className="px-2.5 py-2 align-top">
                {allocation.shortfall ? (
                  <div>
                    <p className="text-[11px] font-medium text-red-ink">Kekurangan</p>
                    <FilterSelect
                      value={allocation.po}
                      options={[
                        { value: "", label: "Tanpa PO (kekurangan)" },
                        ...balances.map((balance) => ({
                          value: balance.po,
                          label: `${balance.po} · ${balance.supplier}`,
                        })),
                      ]}
                      onChange={(value) => onPoChange(index, value)}
                      placeholder="Pilih PO"
                      ariaLabel="Pilih PO untuk kekurangan"
                      className="mt-1"
                      inputClassName="h-7 rounded-md"
                    />
                  </div>
                ) : (
                  <div>
                    <p className="font-mono text-[11px] text-ink">{allocation.po}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{allocation.supplier}</p>
                    {allocation.manual ? (
                      <p className="mt-0.5 text-[11px] text-amber">PO manual</p>
                    ) : (
                      allocation.qty > allocation.balance && (
                        <p className="mt-0.5 text-[11px] text-red-ink">Melebihi stok</p>
                      )
                    )}
                  </div>
                )}
              </td>
              <td className="whitespace-nowrap px-2 py-2 text-right align-top font-mono text-[11px] text-muted">
                {allocation.manual || allocation.shortfall
                  ? "—"
                  : formatNumber(allocation.balance)}
              </td>
              <td className="px-2 py-2 align-top">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={allocation.qty}
                  onChange={(event) => onQtyChange(index, Number(event.target.value))}
                  className="h-7 w-20 rounded-md border border-line bg-surface px-1.5 text-right font-mono text-[11px] tabular-nums text-ink focus:border-navy"
                  aria-label={`Qty ${allocation.po || "kekurangan"}`}
                />
                <span className="ml-1 text-[11px] text-muted">{unit}</span>
              </td>
              <td className="px-1 py-2 text-right align-top">
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
                  aria-label="Hapus alokasi"
                >
                  <X className="size-3.5" strokeWidth={1.75} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KeluarForm({
  items,
  poByCode,
  lastIssuedPoByCode,
  serialPoByNumber,
  serialPoBalances,
  poSupplierNotes,
  tujuanOptions,
  petugas,
  today,
}: KeluarFormProps) {
  const router = useRouter();
  const [tanggal, setTanggal] = useState(today);
  const [tujuan, setTujuan] = useState("");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const itemInputRef = useRef<HTMLInputElement>(null);
  const itemListRef = useRef<HTMLDivElement>(null);
  const [selectedItem, setSelectedItem] = useState<ItemWithStock | null>(null);
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [serial, setSerial] = useState("");
  const [note, setNote] = useState("");
  const [confirmedShortfall, setConfirmedShortfall] = useState(false);
  const [poToAdd, setPoToAdd] = useState("");
  const [manualPo, setManualPo] = useState("");
  const [manualSupplier, setManualSupplier] = useState("");
  const [lines, setLines] = useState<PendingLine[]>([]);
  const [lastIssuedByCode, setLastIssuedByCode] =
    useState<Record<string, string | null>>(lastIssuedPoByCode);
  const [pending, setPending] = useState(false);

  const balances = selectedItem
    ? needsSerialNumber(selectedItem) && serialPoBalances.length > 0
      ? serialPoBalances
      : poByCode[selectedItem.code] ?? []
    : [];
  const unitOptions = selectedItem ? getUnitOptions(selectedItem) : [];
  const qtyNumber = Number(qty);
  const baseQty =
    selectedItem && Number.isFinite(qtyNumber) && qtyNumber > 0
      ? convertToBase(selectedItem, qtyNumber, unit)
      : 0;

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items
      .filter(
        (item) =>
          !needle ||
          `${item.name} ${item.code}`.toLowerCase().includes(needle),
      )
      .slice(0, 7);
  }, [items, query]);

  useScrollActiveOption(itemListRef, activeIndex, focused, "data-item-index");

  const requiresSerial = needsSerialNumber(selectedItem);
  const serialNumbers = requiresSerial ? parseSerialNumbers(serial) : [];
  const serialMatches = serialNumbers.map((number) => ({
    number,
    match: serialPoByNumber[String(number)],
  }));
  const missingSerials = serialMatches
    .filter((entry) => !entry.match)
    .map((entry) => entry.number);
  const serialPos = Array.from(
    new Set(
      serialMatches
        .filter((entry) => entry.match)
        .map((entry) => entry.match!.po),
    ),
  );
  const serialBalance =
    serialPos.length === 1
      ? balances.find((balance) => balance.po === serialPos[0])
      : undefined;
  const tujuanValid = tujuanOptions.includes(tujuan);
  const validation = validateNotaLine({
    item: selectedItem,
    allocations,
    baseQty,
    balances,
    tujuan,
    tujuanValid,
    confirmed: confirmedShortfall,
  });
  const {
    allocationTotal,
    availableTotal,
    shortfallQty,
    exact,
    allPriced,
    allSupplied,
    noPoShortfall,
    needsConfirm,
    canAdd,
  } = validation;

  const availablePos = balances.filter(
    (balance) => !allocations.some((allocation) => allocation.po === balance.po),
  );

  const knownSuppliers = useMemo(() => {
    const set = new Set<string>();
    for (const list of Object.values(poByCode)) {
      for (const balance of list) set.add(balance.supplier);
    }
    return set;
  }, [poByCode]);

  const knownSupplierKeys = useMemo(
    () => new Set(Array.from(knownSuppliers, (supplier) => supplier.toLowerCase())),
    [knownSuppliers],
  );

  function serialAllocationFor(
    item: ItemWithStock | null,
    serialValue: string,
    baseQty: number,
  ): Allocation[] | null {
    if (!item || !needsSerialNumber(item) || !serialValue.trim() || baseQty <= 0) {
      return null;
    }
    const numbers = parseSerialNumbers(serialValue);
    if (numbers.length === 0) return null;

    const matches = numbers.map((number) => serialPoByNumber[String(number)]);
    if (matches.some((match) => !match)) return null;

    const pos = new Set(matches.map((match) => match!.po));
    if (pos.size !== 1) return null;

    const po = matches[0]!.po;
    const balance = balances.find((candidate) => candidate.po === po);
    if (!balance) return null;

    return [
      {
        po,
        supplier: balance.supplier,
        qty: baseQty,
        balance: balance.balance,
      },
    ];
  }

  function suggestFor(
    item: ItemWithStock | null,
    qtyValue: string,
    unitValue: string,
    serialValue = serial,
  ): Allocation[] {
    if (!item) return [];
    const parsed = Number(qtyValue);
    if (!Number.isFinite(parsed) || parsed <= 0) return [];
    const baseQty = convertToBase(item, parsed, unitValue);
    const serialAllocation = serialAllocationFor(item, serialValue, baseQty);
    if (serialAllocation) return serialAllocation;
    return suggestNotaAllocations({
      item,
      qty: parsed,
      unit: unitValue,
      balances: poByCode[item.code] ?? [],
      lastIssuedPo: lastIssuedByCode[item.code] ?? null,
    }).allocations;
  }

  function selectItem(item: ItemWithStock) {
    setSelectedItem(item);
    setQuery(item.name);
    setUnit(item.unit);
    setQty("");
    setAllocations([]);
    setNote("");
    setSerial("");
    setConfirmedShortfall(false);
    setFocused(false);
    setManualPo("");
    setManualSupplier("");
  }

  function clearItem() {
    setSelectedItem(null);
    setQuery("");
    setQty("");
    setAllocations([]);
    setNote("");
    setSerial("");
    setConfirmedShortfall(false);
    setFocused(true);
    setManualPo("");
    setManualSupplier("");
    window.requestAnimationFrame(() => itemInputRef.current?.focus());
  }

  function updateQty(index: number, value: number) {
    setAllocations((current) =>
      current.map((allocation, currentIndex) =>
        currentIndex === index
          ? { ...allocation, qty: Number.isFinite(value) ? Math.max(0, value) : 0 }
          : allocation,
      ),
    );
  }

  function updatePo(index: number, po: string) {
    const balance = balances.find((item) => item.po === po);
    setAllocations((current) =>
      current.map((allocation, currentIndex) =>
        currentIndex === index
          ? {
              ...allocation,
              po,
              supplier: balance?.supplier ?? "",
              balance: balance?.balance ?? 0,
              shortfall: !po,
            }
          : allocation,
      ),
    );
  }

  function removeAllocation(index: number) {
    setAllocations((current) => current.filter((_, i) => i !== index));
  }

  function addPo() {
    const balance = balances.find((item) => item.po === poToAdd);
    if (!balance) return;
    setAllocations((current) => [
      ...current,
      {
        po: balance.po,
        supplier: balance.supplier,
        qty: 0,
        balance: balance.balance,
      },
    ]);
    setPoToAdd("");
  }

  function addManualPo() {
    const po = manualPo.replace(/\D/g, "").slice(0, 9);
    if (!/^\d{9}$/.test(po)) {
      toast.error("PO manual harus 9 digit.");
      return;
    }
    if (allocations.some((allocation) => allocation.po === po)) {
      toast.error("PO itu sudah ada di alokasi.");
      return;
    }
    const supplier = manualSupplier.trim();
    if (!supplier) {
      toast.error("Isi supplier untuk PO manual.");
      return;
    }
    setAllocations((current) => [
      ...current,
      { po, supplier, qty: 0, balance: 0, manual: true },
    ]);
    setManualPo("");
    setManualSupplier("");
  }

  function addLine() {
    if (!tujuan.trim() || !tujuanValid) {
      toast.error("Pilih tujuan dari daftar.");
      return;
    }
    if (!selectedItem) {
      toast.error("Pilih item dulu.");
      return;
    }
    if (baseQty <= 0) {
      toast.error("Qty harus lebih dari 0.");
      return;
    }
    if (!allPriced) {
      toast.error("Pilih PO untuk setiap alokasi.");
      return;
    }
    if (!allSupplied) {
      toast.error("Isi supplier untuk PO manual.");
      return;
    }
    if (!exact) {
      toast.error(
        `Alokasi ${formatNumber(allocationTotal)} dari ${formatNumber(baseQty)} ${unit}. Sesuaikan dulu.`,
      );
      return;
    }
    if (needsConfirm && !confirmedShortfall) {
      toast.error("Centang konfirmasi stok minus dulu.");
      return;
    }

    const supplierNotes = Array.from(
      new Set(
        allocations
          .filter(
            (allocation) =>
              allocation.qty > 0 &&
              allocation.supplier === "Lainnya (Tulis di Keterangan)" &&
              poSupplierNotes[allocation.po],
          )
          .map((allocation) => poSupplierNotes[allocation.po]),
      ),
    ).filter(
      (supplier) =>
        supplier && !note.toLowerCase().includes(supplier.toLowerCase()),
    );
    const lineNote = [note.trim(), ...supplierNotes]
      .filter(Boolean)
      .join(" · ");

    setLines((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        item: selectedItem,
        qty: qtyNumber,
        unit,
        baseQty,
        allocations: allocations
          .filter((allocation) => allocation.qty > 0)
          .map((allocation) => ({ ...allocation })),
        serial: requiresSerial ? serial.trim() : "",
        note: lineNote,
      },
    ]);

    const anchorPo = getNextAnchor(allocations);
    if (anchorPo) {
      setLastIssuedByCode((current) => ({
        ...current,
        [selectedItem.code]: anchorPo,
      }));
    }

    setSelectedItem(null);
    setQuery("");
    setQty("");
    setAllocations([]);
    setNote("");
    setSerial("");
    setConfirmedShortfall(false);
    toast.success(`${selectedItem.name} ditambahkan ke sesi.`);
  }

  function removeLine(key: string) {
    setLines((current) => current.filter((line) => line.key !== key));
  }

  async function saveAll() {
    if (!tujuan.trim() || !tujuanValid) {
      toast.error("Pilih tujuan dari daftar.");
      return;
    }
    if (lines.length === 0) {
      toast.error("Belum ada item di sesi ini.");
      return;
    }
    const rows = lines.flatMap(
      (line) =>
        buildNotaRows(line, {
          tujuan,
          tanggal,
          petugas,
          today,
          knownSupplierKeys,
        }).rows,
    );

    setPending(true);
    try {
      const result = await saveRows(rows);
      if (result.ok) {
        toast.success(`${result.ids?.length ?? rows.length} transaksi tersimpan.`);
        setLines([]);
        window.setTimeout(() => router.refresh(), 50);
      } else {
        toast.error(result.error ?? "Gagal menyimpan transaksi.");
      }
    } finally {
      setPending(false);
    }
  }

  const sessionRows = lines.reduce(
    (sum, line) =>
      sum + line.allocations.filter((allocation) => allocation.qty > 0).length,
    0,
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5">
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-ink">Nota permintaan</h3>
              <p className="mt-0.5 text-xs text-muted">
                Satu header, bisa banyak item. Setiap alokasi PO menjadi satu baris.
              </p>
            </div>
            <button
              type="button"
              onClick={saveAll}
              disabled={lines.length === 0 || pending}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PackageMinus className="size-4" strokeWidth={1.75} />
              {pending ? "Menyimpan..." : "Simpan semua"}
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Tanggal nota</span>
              <input
                type="date"
                value={tanggal}
                onChange={(event) => setTanggal(event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Tujuan</span>
              <SelectMenu
                value={tujuan}
                options={tujuanOptions}
                onChange={setTujuan}
                placeholder="Pilih tujuan"
                ariaLabel="Tujuan"
                className="mt-1"
                inputClassName="h-9"
              />
            </label>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-lg border border-line bg-surface-2/50 px-3 py-2">
            <span className="text-[11px] text-muted">Petugas</span>
            <span className="text-[12px] font-medium text-ink">{petugas}</span>
          </div>

          <div className="mt-5">
            <span className="text-[11px] font-medium text-muted">Item</span>
            <div
              className="relative mt-1"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                  setFocused(false);
                }
              }}
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                strokeWidth={1.75}
              />
              <input
                ref={itemInputRef}
                value={query}
                onChange={(event) => {
                  const value = event.target.value;
                  setQuery(value);
                  setActiveIndex(0);
                  setFocused(true);
                  if (selectedItem) {
                    setSelectedItem(null);
                    setQty("");
                    setUnit("pcs");
                    setAllocations([]);
                    setSerial("");
                    setNote("");
                  }
                }}
                onFocus={() => setFocused(true)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setFocused(true);
                    setActiveIndex((index) =>
                      Math.min(filteredItems.length - 1, index + 1),
                    );
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setFocused(true);
                    setActiveIndex((index) => Math.max(0, index - 1));
                  } else if (event.key === "Enter") {
                    if (focused && filteredItems[activeIndex]) {
                      event.preventDefault();
                      selectItem(filteredItems[activeIndex]);
                    }
                  } else if (event.key === "Escape") {
                    setFocused(false);
                  }
                }}
                placeholder="Cari nama atau kode item..."
                aria-label="Cari item"
                className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-[12px] text-ink placeholder:text-muted focus:border-navy"
              />
              {selectedItem && (
                <button
                  type="button"
                  onClick={clearItem}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink"
                  aria-label="Ganti item"
                >
                  <X className="size-3.5" strokeWidth={1.75} />
                </button>
              )}
              {!selectedItem && focused && (
                <div
                  ref={itemListRef}
                  className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-surface shadow-[var(--shadow)]"
                >
                  {filteredItems.length === 0 ? (
                    <p className="px-3 py-4 text-xs text-muted">Item tidak ditemukan.</p>
                  ) : (
                    filteredItems.map((item, index) => (
                      <button
                        key={item.code}
                        type="button"
                        data-item-index={index}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onFocus={() => setActiveIndex(index)}
                        onClick={() => selectItem(item)}
                        className={
                          index === activeIndex
                            ? "flex w-full items-start justify-between gap-3 bg-surface-2 px-3 py-2.5 text-left transition-colors"
                            : "flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
                        }
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] text-ink">
                            {item.name}
                          </span>
                          <span className="mt-0.5 block font-mono text-[11px] text-muted">
                            {item.code}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-[11px]",
                            item.stock < 0
                              ? "text-red-ink"
                              : item.minStock !== null && item.stock < item.minStock
                                ? "text-amber"
                                : "text-muted",
                          )}
                        >
                          {formatNumber(item.stock)} {item.unit}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {selectedItem && (
              <div className="mt-2 rounded-lg border border-line bg-surface-2/50 px-3 py-2">
                <p className="text-[12px] font-medium text-ink">{selectedItem.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {selectedItem.code} · stok sistem {formatNumber(selectedItem.stock)}{" "}
                  {selectedItem.unit}
                  {selectedItem.minStock !== null
                    ? ` · minimum ${formatNumber(selectedItem.minStock)}`
                    : ""}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Qty</span>
              <input
                type="number"
                min={0}
                step="any"
                value={qty}
                onChange={(event) => {
                  const value = event.target.value;
                  setQty(value);
                  setConfirmedShortfall(false);
                  setAllocations(suggestFor(selectedItem, value, unit));
                }}
                placeholder="0"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-surface px-3 font-mono text-lg tabular-nums text-ink placeholder:text-muted focus:border-navy"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Satuan</span>
              <select
                value={selectedItem ? unit : ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setUnit(value);
                  setConfirmedShortfall(false);
                  setAllocations(suggestFor(selectedItem, qty, value));
                }}
                disabled={!selectedItem}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy disabled:opacity-50"
              >
                {!selectedItem && <option value="">—</option>}
                {unitOptions.map((option) => (
                  <option key={option.unit} value={option.unit}>
                    {option.unit}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedItem && unit !== selectedItem.unit && baseQty > 0 && (
            <p className="mt-2 text-[11px] text-muted">
              {formatNumber(qtyNumber)} {unit} ×{" "}
              {formatNumber(unitOptions.find((option) => option.unit === unit)?.factor ?? 1)} ={" "}
              <span className="font-mono text-ink">
                {formatNumber(baseQty)} {selectedItem.unit}
              </span>
            </p>
          )}

          <div
            className={cn(
              "mt-4 grid gap-3",
              requiresSerial && "sm:grid-cols-2",
            )}
          >
            {requiresSerial && (
              <label className="block">
                <span className="text-[11px] font-medium text-muted">
                  Nomor urut <span className="font-normal">(opsional)</span>
                </span>
                <input
                  value={serial}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSerial(value);
                    setConfirmedShortfall(false);
                    setAllocations(suggestFor(selectedItem, qty, unit, value));
                  }}
                  placeholder="Mis. 12 atau 1-5"
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-[12px] text-ink placeholder:text-muted focus:border-navy"
                  aria-label="Nomor urut"
                />
              </label>
            )}
            <label className="block">
              <span className="text-[11px] font-medium text-muted">
                Catatan <span className="font-normal">(opsional)</span>
              </span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Mis. permintaan mendesak"
                className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[12px] text-ink placeholder:text-muted focus:border-navy"
              />
            </label>
          </div>
          {requiresSerial && (
            <p className="mt-1.5 text-[11px] text-muted">
              Nomor urut ditulis ke keterangan transaksi, bukan sebagai item baru.
            </p>
          )}
          {requiresSerial && serialNumbers.length > 0 && (
            <p
              className={cn(
                "mt-1 text-[11px]",
                missingSerials.length > 0 || serialPos.length > 1
                  ? "text-amber"
                  : "text-muted",
              )}
            >
              {missingSerials.length > 0
                ? `Nomor urut ${missingSerials.join(", ")} belum ada di data MASUK.`
                : serialPos.length > 1
                  ? `Nomor urut ini tersebar di ${serialPos.length} PO: ${serialPos.join(", ")}. Pilih PO manual.`
                  : serialBalance
                    ? `PO otomatis: ${serialPos[0]} · ${serialBalance.supplier} · stok ${formatNumber(serialBalance.balance)} ${selectedItem?.unit ?? ""}`
                    : `PO ${serialPos[0]} tidak punya saldo. Pilih PO manual.`}
            </p>
          )}

          <button
            type="button"
            onClick={addLine}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-2"
          >
            <Plus className="size-4" strokeWidth={1.75} />
            Tambah item
          </button>
        </section>

        <section className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h3 className="text-sm font-medium text-ink">Item di sesi ini</h3>
              <p className="mt-0.5 text-xs text-muted">
                {lines.length} item · {sessionRows} baris transaksi
              </p>
            </div>
          </div>

          {lines.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-muted">
              Belum ada item. Pilih item, atur alokasi, lalu tambahkan ke sesi.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {lines.map((line) => (
                <div key={line.key} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-ink">
                      {line.item.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {formatNumber(line.baseQty)} {line.item.unit} ·{" "}
                      {line.allocations.map((allocation) => `${allocation.po || "Tanpa PO"}: ${formatNumber(allocation.qty)}`).join(" · ")}
                    </p>
                    {(line.serial || line.note) && (
                      <p className="mt-1 text-[11px] text-muted">
                        {line.serial ? `Nomor urut: ${line.serial}` : ""}
                        {line.serial && line.note ? " · " : ""}
                        {line.note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
                    aria-label="Hapus item dari sesi"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
            <p className="text-[11px] text-muted">
              {sessionRows} baris akan ditulis ke spreadsheet.
            </p>
            <button
              type="button"
              onClick={saveAll}
              disabled={lines.length === 0 || pending}
              className="inline-flex h-8 items-center rounded-lg bg-navy px-2.5 text-[11px] font-medium text-surface transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending ? "Menyimpan..." : "Simpan semua"}
            </button>
          </div>
        </section>
      </div>

      <aside className="h-fit xl:sticky xl:top-20">
        <section className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-ink">Stok & PO</h3>
              <p className="mt-0.5 text-xs text-muted">
                Stok dihitung dari MASUK − KELUAR.
              </p>
              {requiresSerial && (
                <p className="mt-0.5 text-[11px] text-amber">
                  Nomor urut memakai saldo asli per PO penerimaan.
                </p>
              )}
            </div>
          </div>

          {!selectedItem ? (
            <p className="mt-6 rounded-lg border border-dashed border-line bg-surface-2/40 px-4 py-8 text-center text-xs text-muted">
              Pilih item untuk melihat PO, stok, dan alokasi.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-[12px] font-medium text-ink">{selectedItem.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {selectedItem.code}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                  <span>
                    Stok sistem{" "}
                    <span className="font-mono text-ink">
                      {formatNumber(selectedItem.stock)} {selectedItem.unit}
                    </span>
                  </span>
                  {selectedItem.minStock !== null && (
                    <span>
                      Minimum{" "}
                      <span className="font-mono text-ink">
                        {formatNumber(selectedItem.minStock)}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <AllocationRuler
                allocations={allocations}
                baseQty={baseQty}
                unit={selectedItem.unit}
              />

              <AllocationTable
                allocations={allocations}
                balances={balances}
                unit={selectedItem.unit}
                onQtyChange={updateQty}
                onPoChange={updatePo}
                onRemove={removeAllocation}
              />

              {availablePos.length > 0 && (
                <div className="flex gap-2">
                  <FilterSelect
                    value={poToAdd}
                    options={availablePos.map((balance) => ({
                      value: balance.po,
                      label: `${balance.po} · ${balance.supplier} · stok ${formatNumber(balance.balance)}`,
                    }))}
                    onChange={setPoToAdd}
                    placeholder="Tambah PO..."
                    ariaLabel="Tambah PO"
                    className="min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    onClick={addPo}
                    disabled={!poToAdd}
                    className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink hover:bg-surface-2 disabled:opacity-40"
                  >
                    Tambah
                  </button>
                </div>
              )}

              <div className="rounded-lg border border-dashed border-line bg-surface-2/40 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-ink">PO manual</p>
                  <span className="text-[10px] text-muted">Tanpa stok tercatat</span>
                </div>
                <div className="mt-2 grid grid-cols-[110px_1fr_auto] gap-2">
                  <input
                    value={manualPo}
                    onChange={(event) =>
                      setManualPo(event.target.value.replace(/\D/g, "").slice(0, 9))
                    }
                    inputMode="numeric"
                    placeholder="9 digit"
                    aria-label="PO manual"
                    className={cn(
                      "h-8 rounded-lg border bg-surface px-2 font-mono text-[11px] text-ink placeholder:text-muted focus:border-navy",
                      manualPo && !/^\d{9}$/.test(manualPo)
                        ? "border-red/40"
                        : "border-line",
                    )}
                  />
                  <input
                    value={manualSupplier}
                    onChange={(event) => setManualSupplier(event.target.value)}
                    list="keluar-supplier-options"
                    placeholder="Supplier"
                    aria-label="Supplier PO manual"
                    className="h-8 min-w-0 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink placeholder:text-muted focus:border-navy"
                  />
                  <button
                    type="button"
                    onClick={addManualPo}
                    disabled={!/^\d{9}$/.test(manualPo) || !manualSupplier.trim()}
                    className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink hover:bg-surface-2 disabled:opacity-40"
                  >
                    Tambah
                  </button>
                </div>
                <datalist id="keluar-supplier-options">
                  {Array.from(knownSuppliers)
                    .filter((supplier) => supplier !== "—")
                    .map((supplier) => (
                      <option key={supplier} value={supplier} />
                    ))}
                </datalist>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted">Total alokasi</span>
                <span className="font-mono text-ink">
                  {formatNumber(allocationTotal)} / {formatNumber(baseQty)}{" "}
                  {selectedItem.unit}
                </span>
              </div>

              {needsConfirm && (
                <div className="rounded-lg border border-red/20 bg-red/5 p-3">
                  <p className="flex items-start gap-2 text-[11px] font-medium text-red-ink">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
                    {noPoShortfall
                      ? `Qty ${formatNumber(
                          allocations
                            .filter((allocation) => allocation.shortfall && !allocation.po)
                            .reduce((sum, allocation) => sum + allocation.qty, 0),
                        )} ${selectedItem.unit} belum punya PO.`
                      : `Total stok PO hanya ${formatNumber(availableTotal)} ${selectedItem.unit}.`}{" "}
                    {!noPoShortfall &&
                      `Kurang ${formatNumber(
                        Math.max(shortfallQty, baseQty - availableTotal),
                      )} ${selectedItem.unit}.`}
                  </p>
                  <label className="mt-2 flex items-start gap-2 text-[11px] text-ink">
                    <input
                      type="checkbox"
                      checked={confirmedShortfall}
                      onChange={(event) => setConfirmedShortfall(event.target.checked)}
                      className="mt-0.5 accent-[var(--navy)]"
                    />
                    {noPoShortfall
                      ? "Simpan sebagai kekurangan tanpa PO"
                      : "Lanjutkan dengan stok minus"}
                  </label>
                </div>
              )}

              {balances.length === 0 && (
                <p className="rounded-lg border border-amber/20 bg-amber/5 px-3 py-2 text-[11px] text-amber">
                  Tidak ada PO tercatat untuk item ini. Tambahkan PO manual di atas,
                  atau input MASUK dulu.
                </p>
              )}

              <button
                type="button"
                onClick={addLine}
                disabled={!canAdd}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="size-4" strokeWidth={1.75} />
                Tambah ke sesi
              </button>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
