"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { logout } from "@/app/actions";
import { cn } from "@/lib/cn";
import { refreshData } from "@/lib/refresh-client";
import type { User } from "@/lib/types";
import { CommandPalette } from "./command-palette";
import { ThemeToggle } from "./theme-toggle";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/keluar": "Transaksi keluar",
  "/masuk": "Transaksi masuk",
  "/stok": "Stok per PO",
  "/input/keluar": "Input KELUAR",
  "/input/masuk": "Input MASUK",
  "/users": "Pengguna",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function TopBar({
  user,
  envLabel,
  authEnabled,
  readOnly,
}: {
  user: User;
  envLabel: "STAGING" | "LIVE" | "DEMO";
  authEnabled: boolean;
  readOnly: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);
  const title = pathname.startsWith("/users")
    ? "Pengguna"
    : (titles[pathname] ?? "Logistech");

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 items-center rounded-md px-1 lg:hidden">
          <Image
            src="/logo.png"
            alt="Logistech"
            width={88}
            height={22}
            priority
            className="h-5 w-auto object-contain dark:brightness-125"
          />
        </span>
        <h1 className="hidden truncate text-sm font-medium text-ink sm:block">
          {title}
        </h1>
        {readOnly && (
          <span className="inline-flex h-5 items-center rounded-[4px] border border-amber/20 bg-amber/10 px-1.5 text-[11px] font-medium text-amber">
            READ-ONLY
          </span>
        )}
        {envLabel !== "DEMO" && (
          <span
            className={cn(
              "inline-flex h-5 items-center rounded-[4px] border px-1.5 text-[11px] font-medium",
              envLabel === "STAGING"
                ? "border-amber/20 bg-amber/10 text-amber"
                : "border-green/20 bg-green/10 text-green",
            )}
          >
            {envLabel}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            setRefreshing(true);
            try {
              const result = await refreshData();
              if (result.ok) {
                toast.success("Data terbaru dimuat.");
                router.refresh();
              } else {
                toast.error(result.error ?? "Gagal mengambil data terbaru.");
              }
            } finally {
              setRefreshing(false);
            }
          }}
          disabled={refreshing}
          className="inline-flex size-8 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
          aria-label="Ambil data terbaru"
          title="Ambil data terbaru dari Sheets"
        >
          <RefreshCw
            className={cn("size-4", refreshing && "animate-spin")}
            strokeWidth={1.75}
          />
        </button>
        <CommandPalette />
        <ThemeToggle className="lg:hidden" />
        {authEnabled && (
          <button
            type="button"
            onClick={() => startTransition(() => void logout())}
            disabled={pending}
            className="inline-flex size-8 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
            aria-label="Keluar"
            title="Keluar"
          >
            <LogOut className="size-4" strokeWidth={1.75} />
          </button>
        )}
        <div
          className="flex size-8 items-center justify-center rounded-md bg-navy text-[11px] font-semibold text-surface"
          title={user.name}
        >
          {initials(user.name)}
        </div>
      </div>
    </header>
  );
}
