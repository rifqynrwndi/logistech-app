import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  ShieldCheck,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { authConfigured } from "@/lib/auth-enabled";
import { getSessionUser } from "@/lib/auth-session";
import { registerWithGoogle } from "@/app/login/actions";

export const metadata = { title: "Daftar · Logistech" };

const statusMessages: Record<
  string,
  {
    title: string;
    description: string;
    tone: "success" | "info" | "error";
  }
> = {
  pending: {
    title: "Pendaftaran berhasil dikirim",
    description:
      "Akun Anda sedang menunggu persetujuan admin. Coba masuk lagi setelah admin menyetujui pendaftaran.",
    tone: "success",
  },
  "pending-existing": {
    title: "Masih menunggu persetujuan admin",
    description:
      "Akun ini sudah terdaftar dan belum disetujui admin. Tidak perlu mendaftar ulang.",
    tone: "info",
  },
  rejected: {
    title: "Pendaftaran ditolak",
    description:
      "Pendaftaran akun ini telah ditolak. Hubungi admin bila menurut Anda ini keliru.",
    tone: "error",
  },
  inactive: {
    title: "Akun sedang dinonaktifkan",
    description:
      "Akun ini sudah terdaftar tetapi sedang dinonaktifkan. Hubungi admin untuk mengaktifkan kembali.",
    tone: "error",
  },
  error: {
    title: "Gagal memproses pendaftaran",
    description:
      "Terjadi kesalahan saat memproses pendaftaran. Coba lagi beberapa saat.",
    tone: "error",
  },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  if (await getSessionUser()) redirect("/");
  const configured = authConfigured();
  const { status } = await searchParams;
  const message = status ? statusMessages[status] : null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex size-10 items-center justify-center rounded-lg bg-navy/10 text-navy">
          {message?.tone === "success" ? (
            <Clock className="size-5" strokeWidth={1.75} />
          ) : (
            <UserPlus className="size-5" strokeWidth={1.75} />
          )}
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Daftar ke Logistech
        </h1>
        <p className="mt-1 text-sm text-muted">
          Gunakan akun Google. Setelah mendaftar, admin perlu menyetujui akun
          sebelum Anda bisa masuk.
        </p>

        {message && (
          <div
            className={
              message.tone === "success"
                ? "mt-5 rounded-lg border border-green/20 bg-green/5 p-3"
                : message.tone === "info"
                  ? "mt-5 rounded-lg border border-amber/20 bg-amber/5 p-3"
                  : "mt-5 rounded-lg border border-red/20 bg-red/5 p-3"
            }
          >
            <p
              className={
                message.tone === "success"
                  ? "flex items-start gap-2 text-[12px] font-medium text-green"
                  : message.tone === "info"
                    ? "flex items-start gap-2 text-[12px] font-medium text-amber"
                    : "flex items-start gap-2 text-[12px] font-medium text-red-ink"
              }
            >
              {message.tone === "success" ? (
                <ShieldCheck
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <TriangleAlert
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              {message.title}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {message.description}
            </p>
          </div>
        )}

        {configured ? (
          <form action={registerWithGoogle} className="mt-5">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-navy px-3 text-xs font-medium text-surface transition-colors hover:bg-navy/90"
            >
              <UserPlus className="size-4" strokeWidth={1.75} />
              Daftar dengan Google
            </button>
          </form>
        ) : (
          <div className="mt-5 rounded-lg border border-amber/20 bg-amber/5 p-3 text-[11px] text-amber">
            Login Google belum dikonfigurasi. Isi <code>AUTH_SECRET</code>,{" "}
            <code>AUTH_GOOGLE_ID</code>, <code>AUTH_GOOGLE_SECRET</code>, dan{" "}
            <code>DATABASE_URL</code>.
          </div>
        )}

        <Link
          href="/login"
          className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} />
          Sudah punya akses? Masuk
        </Link>
      </div>
    </main>
  );
}
