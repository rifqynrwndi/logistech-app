"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getAllTransactions,
  getAdminUser,
  getItemList,
  getTransactionById,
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
import { productionWriteApproved } from "@/lib/env";
import { updateUserRecord } from "@/lib/store/users";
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

export interface SaveResult {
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


const updateUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().trim().min(1, "Nama wajib diisi."),
  isAdmin: z.boolean(),
  isActive: z.boolean(),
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

function sheetsWritable() {
  return process.env.SHEETS_WRITE === "true" && productionWriteApproved();
}

function sheetReadOnlyError(): SaveResult {
  if (!productionWriteApproved()) {
    return {
      ok: false,
      error:
        "Production write belum disetujui. Set PRODUCTION_WRITE_APPROVED=true hanya setelah backup dan approval supervisor.",
    };
  }
  return {
    ok: false,
    error:
      "Mode baca-saja. Set SHEETS_WRITE=true hanya setelah staging sheet siap.",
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

export async function saveTransactions(rows: SaveRowInput[]): Promise<SaveResult> {
  if (rows.length === 0) {
    return { ok: false, error: "Tidak ada baris untuk disimpan." };
  }
  if (isSheetsMode() && !sheetsWritable()) return sheetReadOnlyError();

  const parsed = z.array(saveRowSchema).safeParse(rows);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }

  try {
    const [all, itemList, actor] = await Promise.all([
      getAllTransactions(),
      getItemList(),
      getWriteUser(),
    ]);
    const existingIds = new Set(all.map((tx) => tx.id));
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

    if (isSheetsMode()) {
      await appendSheetTransactions(prepared);
    } else {
      await appendLocalTransactions(prepared);
    }
    invalidateDataCache();

    await writeAuditSafe(
      prepared.map((tx) => ({
        actor: actor.email,
        action: "CREATE" as const,
        transactionId: tx.id,
        after: tx,
      })),
    );

    revalidatePath("/");
    revalidatePath("/keluar");
    revalidatePath("/masuk");
    revalidatePath("/stok");
    revalidatePath("/input/keluar");
    revalidatePath("/input/masuk");

    return { ok: true, ids: prepared.map((tx) => tx.id) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Gagal menyimpan transaksi.",
    };
  }
}

export async function deleteTransaction(id: string): Promise<SaveResult> {
  if (isSheetsMode() && !sheetsWritable()) return sheetReadOnlyError();
  try {
    const actor = await getWriteUser();
    if (isSheetsMode()) {
      const transaction = await getTransactionById(id);
      if (!transaction) {
        return { ok: false, error: "Transaksi tidak ditemukan." };
      }
      const deleted = await deleteSheetTransaction(id);
      if (!deleted) {
        return { ok: false, error: "Baris transaksi tidak ditemukan di spreadsheet." };
      }
      await writeAuditSafe([
        {
          actor: actor.email,
          action: "DELETE",
          transactionId: id,
          before: transaction,
        },
      ]);
    } else {
      const deleted = await deleteLocalTransaction(id);
      if (!deleted) {
        return {
          ok: false,
          error:
            "Data contoh tidak bisa dihapus dari mode demo. Hapus data hasil input baru.",
        };
      }
      await writeAuditSafe([
        {
          actor: actor.email,
          action: "DELETE",
          transactionId: id,
          before: deleted,
        },
      ]);
    }

    invalidateDataCache();

    revalidatePath("/");
    revalidatePath("/keluar");
    revalidatePath("/masuk");
    revalidatePath("/stok");

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Gagal menghapus transaksi.",
    };
  }
}

export async function updateUser(input: {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isActive: boolean;
}): Promise<SaveResult> {
  try {
    await getAdminUser();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Hanya admin yang boleh mengubah pengguna.",
    };
  }
  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid.",
    };
  }
  try {
    const updated = await updateUserRecord(parsed.data.id, {
      email: parsed.data.email,
      name: parsed.data.name,
      isAdmin: parsed.data.isAdmin,
      isActive: parsed.data.isActive,
    });
    if (!updated) return { ok: false, error: "Pengguna tidak ditemukan." };
    revalidatePath("/users");
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Gagal memperbarui pengguna.",
    };
  }
}

export async function updateTransaction(input: {
  id: string;
  tanggal: string;
  qty: number;
  po: string;
  supplier: string;
  tujuan: string;
  keterangan: string;
}): Promise<SaveResult> {
  if (isSheetsMode() && !sheetsWritable()) return sheetReadOnlyError();
  const parsed = updateTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid.",
    };
  }
  try {
    const existing = await getTransactionById(parsed.data.id);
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

    if (isSheetsMode()) {
      const changed = await updateSheetTransaction(parsed.data.id, updated);
      if (!changed) {
        return { ok: false, error: "Baris transaksi tidak ditemukan di spreadsheet." };
      }
    } else {
      const changed = await updateLocalTransaction(parsed.data.id, updated);
      if (!changed) {
        return {
          ok: false,
          error: "Data contoh tidak bisa diedit dari mode demo.",
        };
      }
    }

    const actor = await getWriteUser();
    await writeAuditSafe([
      {
        actor: actor.email,
        action: "UPDATE",
        transactionId: parsed.data.id,
        before: existing,
        after: updated,
      },
    ]);
    invalidateDataCache();
    revalidatePath("/");
    revalidatePath("/keluar");
    revalidatePath("/masuk");
    revalidatePath("/stok");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Gagal memperbarui transaksi.",
    };
  }
}


export async function logout() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/login" });
}


export async function refreshData(): Promise<{
  ok: boolean;
  refreshedAt?: string;
  error?: string;
}> {
  try {
    await getWriteUser();
    invalidateDataCache();
    revalidatePath("/", "layout");
    return { ok: true, refreshedAt: new Date().toISOString() };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Gagal mengambil data terbaru.",
    };
  }
}
