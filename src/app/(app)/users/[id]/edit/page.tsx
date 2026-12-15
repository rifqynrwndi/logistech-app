import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { UserEditForm } from "@/components/user-edit-form";
import { getCurrentUser, getUserById } from "@/lib/data";

export const metadata = { title: "Edit pengguna" };

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const current = await getCurrentUser();
  if (!current.isAdmin) redirect("/");
  const user = await getUserById(id);

  if (!user) notFound();

  return (
    <div>
      <Link
        href="/users"
        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
      >
        <ChevronLeft className="size-3.5" strokeWidth={1.75} />
        Kembali ke pengguna
      </Link>
      <div className="mb-5 mt-3">
        <p className="text-xs text-muted">Admin</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Edit pengguna
        </h2>
      </div>

      <UserEditForm user={user} />
    </div>
  );
}
