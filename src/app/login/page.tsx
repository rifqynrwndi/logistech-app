import { redirect } from "next/navigation";
import Link from "next/link";
import { LogIn, ShieldCheck, TriangleAlert } from "lucide-react";
import { authConfigured } from "@/lib/auth-enabled";
import { authErrorMessage } from "@/lib/auth-errors";
import { getSessionUser } from "@/lib/auth-session";
import { loginWithGoogle } from "./actions";

export const metadata = { title: "Masuk · Logistech" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getSessionUser()) redirect("/");
  const configured = authConfigured();
  const { error } = await searchParams;
  const authError = authErrorMessage(error);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex size-10 items-center justify-center rounded-lg bg-navy/10 text-navy">
          <ShieldCheck className="size-5" strokeWidth={1.75} />
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Masuk ke Logistech
        </h1>
        <p className="mt-1 text-sm text-muted">
          Gunakan akun Google yang sudah terdaftar dan aktif.
        </p>

        {authError && (
          <div className="mt-5 rounded-lg border border-red/20 bg-red/5 p-3">
            <p className="flex items-start gap-2 text-[12px] font-medium text-red-ink">
              <TriangleAlert
                className="mt-0.5 size-3.5 shrink-0"
                strokeWidth={1.75}
              />
              {authError.title}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {authError.description}
            </p>
            {error && (
              <p className="mt-1.5 font-mono text-[10px] text-muted">
                Kode: {error}
              </p>
            )}
          </div>
        )}

        {configured ? (
          <form action={loginWithGoogle} className="mt-5">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
            >
              <LogIn className="size-4" strokeWidth={1.75} />
              Masuk dengan Google
            </button>
          </form>
        ) : (
          <div className="mt-5 rounded-lg border border-amber/20 bg-amber/5 p-3 text-[11px] text-amber">
            Login Google belum dikonfigurasi. Isi <code>AUTH_SECRET</code>,{" "}
            <code>AUTH_GOOGLE_ID</code>, <code>AUTH_GOOGLE_SECRET</code>, dan{" "}
            <code>DATABASE_URL</code>.
          </div>
        )}

        <p className="mt-4 text-[11px] text-muted">
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-medium text-navy underline-offset-2 hover:underline"
          >
            Daftar di sini
          </Link>
          . Akun baru perlu disetujui admin sebelum bisa masuk.
        </p>
      </div>
    </main>
  );
}
