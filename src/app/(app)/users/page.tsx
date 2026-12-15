import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { PendingUserActions } from "@/components/pending-user-actions";
import { cn } from "@/lib/cn";
import { getCurrentUser, getUsers } from "@/lib/data";
import {
  accountStatusLabel,
  accountStatusOf,
  type AccountStatusKey,
} from "@/lib/user-status";

export const metadata = { title: "Pengguna" };

const statusTone: Record<AccountStatusKey, string> = {
  active: "text-green",
  inactive: "text-muted",
  pending: "text-amber",
  rejected: "text-red-ink",
};

const dotTone: Record<AccountStatusKey, string> = {
  active: "bg-green",
  inactive: "bg-muted",
  pending: "bg-amber",
  rejected: "bg-red-ink",
};

const statusRank: Record<AccountStatusKey, number> = {
  pending: 0,
  active: 1,
  inactive: 2,
  rejected: 3,
};

function formatRequestedAt(iso?: string) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default async function UsersPage() {
  const current = await getCurrentUser();
  if (!current.isAdmin) redirect("/");
  const users = await getUsers();
  const pending = users
    .filter((user) => user.status === "pending")
    .sort((a, b) => a.name.localeCompare(b.name));
  const others = users
    .filter((user) => user.status !== "pending")
    .sort((a, b) => {
      const rankDiff =
        statusRank[accountStatusOf(a)] - statusRank[accountStatusOf(b)];
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name);
    });

  return (
    <div>
      <div className="mb-5">
        <p className="text-xs text-muted">Admin</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Pengguna
        </h2>
      </div>

      {pending.length > 0 && (
        <section className="mb-5 rounded-xl border border-amber/30 bg-amber/5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber/20 px-4 py-3">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-amber" strokeWidth={1.75} />
              <h3 className="text-[12px] font-medium text-ink">
                Menunggu persetujuan
              </h3>
              <span className="rounded-full bg-amber/15 px-1.5 py-0.5 text-[10px] font-medium text-amber">
                {pending.length}
              </span>
            </div>
            <p className="text-[11px] text-muted">
              Setujui untuk mengaktifkan akun, atau tolak pendaftaran.
            </p>
          </div>
          <ul className="divide-y divide-amber/10">
            {pending.map((user) => {
              const requested = formatRequestedAt(user.createdAt);
              return (
                <li
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-ink">
                      {user.name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted">
                      {user.email}
                    </p>
                    {requested && (
                      <p className="mt-0.5 text-[10px] text-muted">
                        Mendaftar {requested}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/users/${user.id}/edit`}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                      aria-label={`Edit ${user.name}`}
                      prefetch={false}
                    >
                      <Pencil className="size-3.5" strokeWidth={1.75} />
                    </Link>
                    <PendingUserActions id={user.id} name={user.name} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[12px] font-medium text-ink">
            {others.length} pengguna
          </p>
          <p className="text-[11px] text-muted">
            Admin bisa mengubah nama, email, role, dan status.
          </p>
        </div>

        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabel pengguna, geser horizontal"
        >
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-line text-[11px] text-muted">
                <th className="px-4 py-2.5 font-medium">Nama</th>
                <th className="px-3 py-2.5 font-medium">Email</th>
                <th className="px-3 py-2.5 font-medium">Role</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="w-14 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {others.map((user) => {
                const status = accountStatusOf(user);
                return (
                  <tr
                    key={user.id}
                    className="border-b border-line/70 text-[12px] last:border-0"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-md bg-surface-2 text-navy">
                          {user.isAdmin ? (
                            <ShieldCheck
                              className="size-3.5"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <UserRound
                              className="size-3.5"
                              strokeWidth={1.75}
                            />
                          )}
                        </span>
                        <span className="font-medium text-ink">
                          {user.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-muted">
                      {user.email}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {user.isAdmin ? "Admin" : "Pengguna"}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11px]",
                          statusTone[status],
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            dotTone[status],
                          )}
                        />
                        {accountStatusLabel[status]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href={`/users/${user.id}/edit`}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                        aria-label={`Edit ${user.name}`}
                        prefetch
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
