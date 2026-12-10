"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminUser, getWriteUser, invalidateDataCache } from "@/lib/data";
import {
  createTransactions,
  deleteTransactionRecord,
  updateTransactionRecord,
  type SaveRowInput,
  type TransactionUpdateInput,
  type WriteResult,
} from "@/lib/ledger";
import { updateUserRecord } from "@/lib/store/users";
import { resolveSheetComment as resolveCommentInSheet } from "@/lib/sheets";

export type { SaveRowInput };
export type SaveResult = WriteResult;

const updateUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().trim().min(1, "Nama wajib diisi."),
  isAdmin: z.boolean(),
  isActive: z.boolean(),
});

export async function saveTransactions(rows: SaveRowInput[]) {
  return createTransactions(rows);
}

export async function deleteTransaction(id: string) {
  return deleteTransactionRecord(id);
}

export async function updateTransaction(input: TransactionUpdateInput) {
  return updateTransactionRecord(input);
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
        error instanceof Error
          ? error.message
          : "Hanya admin yang boleh mengubah pengguna.",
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
      error:
        error instanceof Error ? error.message : "Gagal memperbarui pengguna.",
    };
  }
}

export async function logout() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/login" });
}

export async function resolveSheetComment(commentId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    await getWriteUser();
    await resolveCommentInSheet(commentId);
    revalidatePath("/revisi");
    revalidatePath("/keluar");
    revalidatePath("/masuk");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal menyelesaikan komentar.",
    };
  }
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
        error instanceof Error
          ? error.message
          : "Gagal mengambil data terbaru.",
    };
  }
}
