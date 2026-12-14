"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SaveRowInput } from "@/app/actions";
import { SelectMenu } from "@/components/select-menu";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { encodeMasukNote } from "@/lib/masuk";
import { convertToBase, getUnitOptions } from "@/lib/po";
import { saveRows } from "@/lib/save-client";
import type { ItemWithStock, PoBalance } from "@/lib/types";

interface MasukLine {
  key: string;
  code: string;
  itemLabel: string;
  qty: string;
  unit: string;
  po: string;
  supplier: string;
  note: string;
  overPo: string;
}

interface MasukFormProps {
  items: ItemWithStock[];
  poByCode: Record<string, PoBalance[]>;
  supplierOptions: string[];
  tujuanOptions: string[];
  petugas: string;
  today: string;
}

function makeKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function makeLine(key = "line-initial"): MasukLine {
  return {
    key,
    code: "",
    itemLabel: "",
    qty: "",
    unit: "pcs",
    po: "",
    supplier: "",
    note: "",
    overPo: "",
  };
}

export function MasukForm({
  items,
  poByCode,
  supplierOptions,
  tujuanOptions,
  petugas,
  today,
}: MasukFormProps) {
  const router = useRouter();
  const [tanggal, setTanggal] = useState(today);
  const [tujuan, setTujuan] = useState("Gudang Logistik");
  const [lines, setLines] = useState<MasukLine[]>(() => [makeLine("line-initial")]);
  const [pending, setPending] = useState(false);

  const supplierByPo = useMemo(() => {
    const map = new Map<string, string>();
    for (const list of Object.values(poByCode)) {
      for (const po of list) map.set(po.po, po.supplier);
    }
    return map;
  }, [poByCode]);

  const knownSupplierKeys = useMemo(
    () => new Set(supplierOptions.map((supplier) => supplier.toLowerCase())),
    [supplierOptions],
  );

  function updateLine(index: number, patch: Partial<MasukLine>) {
    setLines((current) =>
      current.map((line, currentIndex) =>
        currentIndex === index ? { ...line, ...patch } : line,
      ),
    );
  }

  function updateItem(index: number, label: string) {
    const item = items.find(
      (candidate) =>
        candidate.code === label ||
        candidate.name === label ||
        `${candidate.name} · ${candidate.code}` === label,
    );
    updateLine(index, {
      itemLabel: label,
      code: item?.code ?? "",
      unit: item?.unit ?? "pcs",
      overPo: "",
    });
  }

  function updatePo(index: number, po: string) {
    const supplier = supplierByPo.get(po);
    setLines((current) =>
      current.map((line, currentIndex) =>
        currentIndex === index
          ? { ...line, po, supplier: supplier ?? "" }
          : line,
      ),
    );
  }

  function addLine() {
    setLines((current) => [...current, makeLine(makeKey())]);
  }

  function removeLine(index: number) {
    setLines((current) => {
      if (current.length === 1) return [makeLine("line-initial")];
      return current.filter((_, currentIndex) => currentIndex !== index);
    });
  }

  const filled = lines.filter(
    (line) => line.code || line.itemLabel || line.qty || line.po || line.supplier,
  );

  const valid = filled.length > 0 && filled.every((line) => {
    const item = items.find((candidate) => candidate.code === line.code);
    const qty = Number(line.qty);
    return (
      Boolean(item) &&
      Number.isFinite(qty) &&
      qty > 0 &&
      /^\d{9}$/.test(line.po) &&
      line.supplier.trim().length > 0 &&
      (!line.overPo || /^\d{9}$/.test(line.overPo))
    );
  });

  const tujuanValid = tujuanOptions.includes(tujuan);

  async function saveAll() {
    if (!tujuanValid) {
      toast.error("Pilih tujuan dari daftar.");
      return;
    }
    if (filled.length === 0) {
      toast.error("Belum ada baris MASUK.");
      return;
    }
    if (!valid) {
      toast.error("Lengkapi item, qty, PO 9 digit, dan supplier di setiap baris.");
      return;
    }

    const rows: SaveRowInput[] = [];
    for (const line of filled) {
      const item = items.find((candidate) => candidate.code === line.code);
      if (!item) continue;
      rows.push({
        code: line.code,
        qty: convertToBase(item, Number(line.qty), line.unit),
        po: line.po,
        supplier: line.supplier,
        status: "MASUK",
        tujuan,
        keterangan: encodeMasukNote({
          petugas,
          note: line.note,
          overPo: line.overPo,
          supplier: line.supplier,
          knownSupplierKeys,
          tanggal,
          today,
        }),
        tanggal,
      });
    }

    setPending(true);
    try {
      const result = await saveRows(rows);
      if (result.ok) {
        toast.success(`${result.ids?.length ?? rows.length} transaksi masuk tersimpan.`);
        setLines([makeLine("line-initial")]);
        window.setTimeout(() => router.refresh(), 50);
      } else {
        toast.error(result.error ?? "Gagal menyimpan transaksi masuk.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-ink">Penerimaan barang</h3>
            <p className="mt-0.5 text-xs text-muted">
              Satu header, banyak baris. Simpan semua sekaligus.
            </p>
          </div>
          <button
            type="button"
            onClick={saveAll}
            disabled={pending || filled.length === 0}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PackagePlus className="size-4" strokeWidth={1.75} />
            {pending ? "Menyimpan..." : "Simpan semua"}
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-medium text-muted">Tanggal terima</span>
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
          <div className="flex items-end">
            <div className="flex h-9 w-full items-center justify-between rounded-lg border border-line bg-surface-2/50 px-3">
              <span className="text-[11px] text-muted">Petugas</span>
              <span className="text-[12px] font-medium text-ink">{petugas}</span>
            </div>
          </div>
        </div>

      </section>

      <section className="rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h3 className="text-sm font-medium text-ink">Baris penerimaan</h3>
            <p className="mt-0.5 text-xs text-muted">
              Qty dikonversi ke satuan stok sebelum disimpan.
            </p>
          </div>
          <span className="text-[11px] text-muted">{filled.length} baris</span>
        </div>

        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabel penerimaan, geser horizontal"
        >
          <table className="w-full min-w-[1220px] text-left">
            <thead>
              <tr className="border-b border-line text-[11px] text-muted">
                <th className="px-3 py-2.5 font-medium">Item</th>
                <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                <th className="px-3 py-2.5 font-medium">Satuan</th>
                <th className="px-3 py-2.5 font-medium">PO</th>
                <th className="px-3 py-2.5 font-medium">Supplier</th>
                <th className="px-3 py-2.5 font-medium">Catatan / Over PO</th>
                <th className="w-10 px-2 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => {
                const item = items.find((candidate) => candidate.code === line.code);
                const unitOptions = item
                  ? getUnitOptions(item)
                  : [{ unit: "pcs", factor: 1 }];
                const baseQty =
                  item && Number(line.qty) > 0
                    ? convertToBase(item, Number(line.qty), line.unit)
                    : 0;
                const overPoOptions = line.code
                  ? (poByCode[line.code] ?? [])
                      .filter((balance) => balance.received > 0)
                      .sort((a, b) => {
                        if (a.po === line.po) return -1;
                        if (b.po === line.po) return 1;
                        return b.lastReceived.localeCompare(a.lastReceived);
                      })
                  : [];
                return (
                  <tr key={line.key} className="border-b border-line/70 align-top last:border-0">
                    <td className="px-3 py-3">
                      <input
                        list={`item-${line.key}`}
                        value={line.itemLabel}
                        onChange={(event) => updateItem(index, event.target.value)}
                        placeholder="Cari item..."
                        className={cn(
                          "h-8 w-full min-w-[240px] rounded-lg border bg-surface px-2 text-[11px] text-ink placeholder:text-muted focus:border-navy",
                          line.itemLabel && !line.code ? "border-red/40" : "border-line",
                        )}
                        aria-label={`Item baris ${index + 1}`}
                      />
                      <datalist id={`item-${line.key}`}>
                        {items.map((candidate) => (
                          <option
                            key={candidate.code}
                            value={`${candidate.name} · ${candidate.code}`}
                          />
                        ))}
                      </datalist>
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={line.qty}
                        onChange={(event) => updateLine(index, { qty: event.target.value })}
                        placeholder="0"
                        className="h-8 w-24 rounded-lg border border-line bg-surface px-2 text-right font-mono text-[11px] tabular-nums text-ink placeholder:text-muted focus:border-navy"
                        aria-label={`Qty baris ${index + 1}`}
                      />
                      {item && unitOptions.length > 1 && baseQty > 0 && (
                        <p className="mt-1 text-right font-mono text-[11px] text-muted">
                          = {formatNumber(baseQty)} {item.unit}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={line.unit}
                        onChange={(event) => updateLine(index, { unit: event.target.value })}
                        disabled={!item}
                        className="h-8 w-24 rounded-lg border border-line bg-surface px-2 text-[11px] text-ink focus:border-navy disabled:opacity-50"
                        aria-label={`Satuan baris ${index + 1}`}
                      >
                        {unitOptions.map((option) => (
                          <option key={option.unit} value={option.unit}>
                            {option.unit}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <input
                        value={line.po}
                        onChange={(event) =>
                          updatePo(index, event.target.value.replace(/\D/g, "").slice(0, 9))
                        }
                        inputMode="numeric"
                        placeholder="9 digit"
                        className={cn(
                          "h-8 w-28 rounded-lg border bg-surface px-2 font-mono text-[11px] text-ink placeholder:text-muted focus:border-navy",
                          line.po && !/^\d{9}$/.test(line.po)
                            ? "border-red/40"
                            : "border-line",
                        )}
                        aria-label={`PO baris ${index + 1}`}
                      />
                      {(() => {
                        const poInfo = line.code && line.po
                          ? poByCode[line.code]?.find((balance) => balance.po === line.po)
                          : undefined;
                        if (!poInfo || poInfo.received <= 0) return null;
                        return (
                          <p className="mt-1 text-[10px] text-amber">
                            Sudah diterima {formatNumber(poInfo.received)} {item?.unit}
                          </p>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        value={line.supplier}
                        onChange={(event) =>
                          updateLine(index, { supplier: event.target.value })
                        }
                        list={`supplier-${line.key}`}
                        placeholder="Pilih atau ketik supplier"
                        className="h-8 w-full min-w-[200px] rounded-lg border border-line bg-surface px-2 text-[11px] text-ink placeholder:text-muted focus:border-navy"
                        aria-label={`Supplier baris ${index + 1}`}
                      />
                      <datalist id={`supplier-${line.key}`}>
                        {supplierOptions.map((supplier) => (
                          <option key={supplier} value={supplier} />
                        ))}
                      </datalist>
                      {line.supplier.trim() &&
                        !knownSupplierKeys.has(line.supplier.trim().toLowerCase()) && (
                          <p className="mt-1 text-[10px] text-muted">
                            Supplier baru · dicatat di keterangan
                          </p>
                        )}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        value={line.note}
                        onChange={(event) =>
                          updateLine(index, { note: event.target.value })
                        }
                        placeholder="Catatan baris (opsional)"
                        className="h-8 w-full min-w-[200px] rounded-lg border border-line bg-surface px-2 text-[11px] text-ink placeholder:text-muted focus:border-navy"
                        aria-label={`Catatan baris ${index + 1}`}
                      />
                      {overPoOptions.length > 0 && (
                        <select
                          value={line.overPo}
                          onChange={(event) =>
                            updateLine(index, { overPo: event.target.value })
                          }
                          className="mt-1 h-8 w-full min-w-[200px] rounded-lg border border-line bg-surface px-2 text-[11px] text-ink focus:border-navy"
                          aria-label={`Over dari PO baris ${index + 1}`}
                        >
                          <option value="">Tidak over dari PO</option>
                          {overPoOptions.map((po) => (
                            <option key={po.po} value={po.po}>
                              Over dari PO {po.po} · {formatNumber(po.received)}{" "}
                              {item?.unit}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-2 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
                        aria-label="Hapus baris"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <button
            type="button"
            onClick={addLine}
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface-2"
          >
            <Plus className="size-3.5" strokeWidth={1.75} />
            Tambah baris
          </button>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-muted">
              {filled.length} baris siap disimpan
            </span>
            <button
              type="button"
              onClick={saveAll}
              disabled={pending || !valid}
              className="inline-flex h-8 items-center rounded-lg bg-navy px-2.5 text-[11px] font-medium text-surface transition-colors hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending ? "Menyimpan..." : "Simpan semua"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
