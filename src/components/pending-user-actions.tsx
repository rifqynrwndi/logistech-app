"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { approveUser, rejectUser } from "@/app/actions";

export function PendingUserActions({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);

  async function run(action: "approve" | "reject") {
    if (
      action === "reject" &&
      !window.confirm(`Tolak pendaftaran ${name}?`)
    ) {
      return;
    }
    setPending(action);
    try {
      const result =
        action === "approve" ? await approveUser(id) : await rejectUser(id);
      if (result.ok) {
        toast.success(
          action === "approve"
            ? `Akun ${name} disetujui.`
            : `Pendaftaran ${name} ditolak.`,
        );
        window.dispatchEvent(new Event("users-updated"));
        window.setTimeout(() => router.refresh(), 50);
      } else {
        toast.error(result.error ?? "Gagal memproses pendaftaran.");
      }
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => run("approve")}
        disabled={pending !== null}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy px-2.5 text-[11px] font-medium text-surface transition-colors hover:bg-navy/90 disabled:opacity-40"
      >
        <Check className="size-3.5" strokeWidth={2} />
        {pending === "approve" ? "Menyetujui..." : "Setujui"}
      </button>
      <button
        type="button"
        onClick={() => run("reject")}
        disabled={pending !== null}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red/30 px-2.5 text-[11px] font-medium text-red-ink transition-colors hover:bg-red/5 disabled:opacity-40"
      >
        <X className="size-3.5" strokeWidth={2} />
        {pending === "reject" ? "Menolak..." : "Tolak"}
      </button>
    </div>
  );
}
