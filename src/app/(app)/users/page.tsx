import Link from "next/link";
import { Pencil, ShieldCheck, UserRound } from "lucide-react";
import { getUsers } from "@/lib/data";

export const metadata = { title: "Pengguna" };

export default async function UsersPage() {
  const users = await getUsers();

  return (
    <div>
      <div className="mb-5">
        <p className="text-xs text-muted">Admin</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Pengguna
        </h2>
      </div>

      <div className="rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[12px] font-medium text-ink">
            {users.length} pengguna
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
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="border-b border-line/70 text-[12px] last:border-0"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-md bg-surface-2 text-navy">
                        {user.isAdmin ? (
                          <ShieldCheck className="size-3.5" strokeWidth={1.75} />
                        ) : (
                          <UserRound className="size-3.5" strokeWidth={1.75} />
                        )}
                      </span>
                      <span className="font-medium text-ink">{user.name}</span>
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
                      className={
                        user.isActive
                          ? "inline-flex items-center gap-1.5 text-[11px] text-green"
                          : "inline-flex items-center gap-1.5 text-[11px] text-muted"
                      }
                    >
                      <span
                        className={
                          user.isActive
                            ? "size-1.5 rounded-full bg-green"
                            : "size-1.5 rounded-full bg-muted"
                        }
                      />
                      {user.isActive ? "Aktif" : "Nonaktif"}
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
