"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateUser } from "@/app/actions";
import { accountStatusLabel, accountStatusOf } from "@/lib/user-status";
import type { User } from "@/lib/types";

export function UserEditForm({ user }: { user: User }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [isAdmin, setIsAdmin] = useState(user.isAdmin);
  const [isActive, setIsActive] = useState(user.isActive);
  const [pending, startTransition] = useTransition();
  const status = accountStatusOf(user);
  const statusClass = {
    active: "text-green",
    inactive: "text-muted",
    pending: "text-amber",
    rejected: "text-red-ink",
  }[status];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateUser({
        id: user.id,
        email,
        name,
        isAdmin,
        isActive,
      });
      if (result.ok) {
        toast.success("Pengguna diperbarui.");
        router.push("/users");
        router.refresh();
      } else {
        toast.error(result.error ?? "Gagal memperbarui pengguna.");
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      className="max-w-2xl rounded-xl border border-line bg-surface p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-[11px] font-medium text-muted">Nama</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-navy"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-[11px] font-medium text-muted">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-2.5 font-mono text-[12px] text-ink focus:border-navy"
          />
        </label>

        <div className="flex items-center justify-between rounded-lg border border-line bg-surface-2/40 px-3 py-2 sm:col-span-2">
          <span className="text-[11px] text-muted">Status akun saat ini</span>
          <span className={`text-[12px] font-medium ${statusClass}`}>
            {accountStatusLabel[status]}
          </span>
        </div>

        <label className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/40 p-3">
          <input
            type="checkbox"
            checked={isAdmin}
            onChange={(event) => setIsAdmin(event.target.checked)}
            className="mt-0.5 accent-[var(--navy)]"
          />
          <span>
            <span className="block text-[12px] font-medium text-ink">Admin</span>
            <span className="block text-[11px] text-muted">
              Boleh mengelola daftar pengguna.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/40 p-3">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="mt-0.5 accent-[var(--navy)]"
          />
          <span>
            <span className="block text-[12px] font-medium text-ink">Aktif</span>
            <span className="block text-[11px] text-muted">
              Centang untuk mengaktifkan akun, termasuk menyetujui pendaftar.
              Hapus centang untuk menonaktifkan login.
            </span>
          </span>
        </label>
      </div>

      <p className="mt-4 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[11px] text-muted">
        Akun berstatus Pending atau Ditolak, serta akun yang tidak aktif, tidak
        bisa masuk ke aplikasi.
      </p>

      <div className="mt-5 flex items-center justify-end gap-2">
        <Link
          href="/users"
          className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-2"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 items-center rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90 disabled:opacity-40"
        >
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </form>
  );
}
