import Link from "next/link";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { authErrorMessage } from "@/lib/auth-errors";

export const metadata = { title: "Login gagal · Logistech" };

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = authErrorMessage(error) ?? authErrorMessage("Default")!;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex size-10 items-center justify-center rounded-lg bg-red/10 text-red-ink">
          <TriangleAlert className="size-5" strokeWidth={1.75} />
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Login gagal
        </h1>
        <p className="mt-2 text-sm font-medium text-ink">{message.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          {message.description}
        </p>

        {error && (
          <p className="mt-4 rounded-lg border border-line bg-surface-2 px-3 py-2 font-mono text-[11px] text-muted">
            Kode: {error}
          </p>
        )}

        <Link
          href="/login"
          className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Coba masuk lagi
        </Link>

        <p className="mt-4 text-[11px] text-muted">
          Masih gagal? Hubungi supervisor dan kirimkan kode error di atas.
        </p>
      </div>
    </main>
  );
}
