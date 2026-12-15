"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminUser, getUserById, getWriteUser } from "@/lib/data";
import {
  createTransactions,
  deleteTransactionRecord,
  updateTransactionRecord,
  type SaveRowInput,
  type TransactionUpdateInput,
  type WriteResult,
} from "@/lib/ledger";
import {
  approveUserRecord,
  rejectUserRecord,
  updateUserRecord,
} from "@/lib/store/users";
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

export async function approveUser(id: string): Promise<SaveResult> {
  try {
    await getAdminUser();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Hanya admin yang boleh menyetujui pengguna.",
    };
  }

  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: "Pengguna tidak valid." };
  }

  try {
    const updated = await approveUserRecord(parsed.data);
    if (!updated) return { ok: false, error: "Pengguna tidak ditemukan." };
    revalidatePath("/users");
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Gagal menyetujui pengguna.",
    };
  }
}

export async function rejectUser(id: string): Promise<SaveResult> {
  let admin;
  try {
    admin = await getAdminUser();
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Hanya admin yang boleh menolak pengguna.",
    };
  }

  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) {
    return { ok: false, error: "Pengguna tidak valid." };
  }
  if (parsed.data === admin.id) {
    return { ok: false, error: "Tidak bisa menolak akun sendiri." };
  }

  try {
    const target = await getUserById(parsed.data);
    if (!target) return { ok: false, error: "Pengguna tidak ditemukan." };
    if (target.status !== "pending") {
      return {
        ok: false,
        error: "Hanya akun yang menunggu persetujuan yang bisa ditolak.",
      };
    }
    const updated = await rejectUserRecord(parsed.data);
    if (!updated) return { ok: false, error: "Pengguna tidak ditemukan." };
    revalidatePath("/users");
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Gagal menolak pengguna.",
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
