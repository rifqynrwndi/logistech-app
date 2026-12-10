"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { resolveSheetComment } from "@/app/actions";

export function ResolveCommentButton({ commentId }: { commentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await resolveSheetComment(commentId);
          if (result.ok) {
            toast.success("Komentar diselesaikan dan sel dikembalikan ke putih.");
            window.dispatchEvent(new Event("revisi-updated"));
            router.refresh();
          } else {
            toast.error(result.error ?? "Gagal menyelesaikan komentar.");
          }
        })
      }
      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-[11px] font-medium text-ink transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Check className="size-3.5" strokeWidth={1.75} />
      {pending ? "Menyelesaikan..." : "Selesaikan"}
    </button>
  );
}
