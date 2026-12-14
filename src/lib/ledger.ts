import "server-only";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getItemDefinitions,
  getTransactionById,
  getTransactionIds,
  getWriteUser,
  invalidateDataCache,
} from "@/lib/data";
import {
  appendSheetTransactions,
  deleteSheetTransaction,
  isSheetsMode,
  updateSheetTransaction,
} from "@/lib/sheets";
import { appendAudit } from "@/lib/store/audit";
import {
  appendLocalTransactions,
  deleteLocalTransaction,
  updateLocalTransaction,
} from "@/lib/store/local";
import { assertWriteAllowed } from "@/lib/write-policy";
import type { Status, Transaction } from "@/lib/types";

export interface SaveRowInput {
  code: string;
  qty: number;
  po: string;
  supplier: string;
  shortfall?: boolean;
  status: Status;
  tujuan: string;
  keterangan: string;
  tanggal: string;
}

export interface TransactionUpdateInput {
  id: string;
  tanggal: string;
  qty: number;
  po: string;
  supplier: string;
  tujuan: string;
  keterangan: string;
}

export interface WriteResult {
  ok: boolean;
  ids?: string[];
  error?: string;
}

const saveRowSchema = z
  .object({
    code: z.string().min(1),
    qty: z.number().positive(),
    po: z.string().trim().default(""),
    supplier: z.string().trim().default(""),
    shortfall: z.boolean().optional(),
    status: z.enum(["KELUAR", "MASUK"]),
    tujuan: z.string().trim().min(1, "Tujuan wajib diisi."),
    keterangan: z.string().trim().default(""),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid."),
  })
  .superRefine((row, context) => {
    if (row.shortfall) return;
    if (!/^\d{9}$/.test(row.po)) {
      context.addIssue({
        code: "custom",
        path: ["po"],
        message: "PO harus 9 digit.",
      });
    }
    if (!row.supplier) {
      context.addIssue({
        code: "custom",
        path: ["supplier"],
        message: "Supplier wajib diisi.",
      });
    }
  });

const updateTransactionSchema = z
  .object({
    id: z.string().min(1),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid."),
    qty: z.number().positive(),
    po: z.string().trim().default(""),
    supplier: z.string().trim().default(""),
    tujuan: z.string().trim().min(1, "Tujuan wajib diisi."),
    keterangan: z.string().trim().min(1, "Keterangan wajib diisi."),
  })
  .superRefine((row, context) => {
    if (!row.po) return;
    if (!/^\d{9}$/.test(row.po)) {
      context.addIssue({
        code: "custom",
        path: ["po"],
        message: "PO harus 9 digit.",
      });
    }
    if (!row.supplier) {
      context.addIssue({
        code: "custom",
        path: ["supplier"],
        message: "Supplier wajib diisi.",
      });
    }
  });

interface LedgerAdapter {
  kind: "sheets" | "local";
  assertWritable: () => void;
  append: (rows: Transaction[]) => Promise<void>;
  update: (id: string, transaction: Transaction) => Promise<boolean>;
  delete: (id: string) => Promise<boolean>;
}

function ledgerAdapter(): LedgerAdapter {
  if (isSheetsMode()) {
    return {
      kind: "sheets",
      assertWritable: assertWriteAllowed,
      append: appendSheetTransactions,
      update: updateSheetTransaction,
      delete: deleteSheetTransaction,
    };
  }
  return {
    kind: "local",
    assertWritable: () => {},
    append: appendLocalTransactions,
    update: async (id, transaction) =>
      Boolean(await updateLocalTransaction(id, transaction)),
    delete: async (id) => Boolean(await deleteLocalTransaction(id)),
  };
}

async function writeAuditSafe(entries: Parameters<typeof appendAudit>[0]) {
  try {
    await appendAudit(entries);
  } catch (error) {
    console.error("Gagal menulis audit:", error);
  }
}

function newId(existing: Set<string>) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = randomBytes(4).toString("hex");
    if (!existing.has(id)) {
      existing.add(id);
      return id;
    }
  }
  throw new Error("Gagal membuat ID unik.");
}

function revalidateLedger() {
  invalidateDataCache();
  revalidatePath("/");
  revalidatePath("/keluar");
  revalidatePath("/masuk");
  revalidatePath("/stok");
  revalidatePath("/input/keluar");
  revalidatePath("/input/masuk");
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function createTransactions(
  rows: SaveRowInput[],
): Promise<WriteResult> {
  if (rows.length === 0) {
    return { ok: false, error: "Tidak ada baris untuk disimpan." };
  }
  const store = ledgerAdapter();
  try {
    store.assertWritable();
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Mode baca-saja.") };
  }

  const parsed = z.array(saveRowSchema).safeParse(rows);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }

  try {
    const [transactionIds, itemList, actor] = await Promise.all([
      getTransactionIds(),
      getItemDefinitions(),
      getWriteUser(),
    ]);
    const existingIds = new Set(transactionIds);
    const itemByCode = new Map(itemList.map((item) => [item.code, item]));
    const prepared: Transaction[] = [];

    for (const row of parsed.data) {
      const item = itemByCode.get(row.code);
      if (!item) {
        return { ok: false, error: `Item ${row.code} tidak ditemukan.` };
      }

      prepared.push({
        id: newId(existingIds),
        tanggal: row.tanggal,
        namaItem: item.name,
        code: item.code,
        jumlah: row.qty,
        po: row.po || null,
        supplier: row.supplier.trim() || null,
        status: row.status,
        tujuan: row.tujuan.trim(),
        keterangan: row.keterangan.trim() || actor.name,
      });
    }

    await store.append(prepared);
    revalidateLedger();

    await writeAuditSafe(
      prepared.map((tx) => ({
        actor: actor.email,
        action: "CREATE" as const,
        transactionId: tx.id,
        after: tx,
      })),
    );

    return { ok: true, ids: prepared.map((tx) => tx.id) };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menyimpan transaksi."),
    };
  }
}

export async function updateTransactionRecord(
  input: TransactionUpdateInput,
): Promise<WriteResult> {
  const store = ledgerAdapter();
  try {
    store.assertWritable();
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Mode baca-saja.") };
  }

  const parsed = updateTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }

  try {
    const [existing, actor] = await Promise.all([
      getTransactionById(parsed.data.id),
      getWriteUser(),
    ]);
    if (!existing) return { ok: false, error: "Transaksi tidak ditemukan." };

    const updated: Transaction = {
      ...existing,
      tanggal: parsed.data.tanggal,
      jumlah: parsed.data.qty,
      po: parsed.data.po || null,
      supplier: parsed.data.supplier.trim() || null,
      tujuan: parsed.data.tujuan.trim(),
      keterangan: parsed.data.keterangan.trim(),
    };

    const changed = await store.update(parsed.data.id, updated);
    if (!changed) {
      return {
        ok: false,
        error:
          store.kind === "sheets"
            ? "Baris transaksi tidak ditemukan di spreadsheet."
            : "Data contoh tidak bisa diedit dari mode demo.",
      };
    }

    await writeAuditSafe([
      {
        actor: actor.email,
        action: "UPDATE",
        transactionId: parsed.data.id,
        before: existing,
        after: updated,
      },
    ]);
    revalidateLedger();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal memperbarui transaksi."),
    };
  }
}

export async function deleteTransactionRecord(id: string): Promise<WriteResult> {
  const store = ledgerAdapter();
  try {
    store.assertWritable();
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Mode baca-saja.") };
  }

  try {
    const [existing, actor] = await Promise.all([
      getTransactionById(id),
      getWriteUser(),
    ]);
    if (!existing) return { ok: false, error: "Transaksi tidak ditemukan." };

    const deleted = await store.delete(id);
    if (!deleted) {
      return {
        ok: false,
        error:
          store.kind === "sheets"
            ? "Baris transaksi tidak ditemukan di spreadsheet."
            : "Data contoh tidak bisa dihapus dari mode demo. Hapus data hasil input baru.",
      };
    }

    await writeAuditSafe([
      {
        actor: actor.email,
        action: "DELETE",
        transactionId: id,
        before: existing,
      },
    ]);
    revalidateLedger();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Gagal menghapus transaksi."),
    };
  }
}
