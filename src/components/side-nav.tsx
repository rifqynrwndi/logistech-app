"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  LayoutDashboard,
  MessageSquare,
  PackageMinus,
  PackagePlus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { User } from "@/lib/types";
import { PendingUserCount } from "./pending-user-count";
import { RevisionCount } from "./revision-count";
import { ThemeToggle } from "./theme-toggle";

const groups = [
  {
    label: "Ruang kerja",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/keluar", label: "Transaksi keluar", icon: ArrowUpRight },
      { href: "/masuk", label: "Transaksi masuk", icon: ArrowDownLeft },
      { href: "/stok", label: "Stok per PO", icon: Boxes },
      { href: "/revisi", label: "Revisi", icon: MessageSquare },
    ],
  },
  {
    label: "Input",
    items: [
      { href: "/input/keluar", label: "Input KELUAR", icon: PackageMinus },
      { href: "/input/masuk", label: "Input MASUK", icon: PackagePlus },
    ],
  },
];

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function SideNav({ user }: { user: User }) {
  const pathname = usePathname();
  const visibleGroups = user.isAdmin
    ? [
        ...groups,
        {
          label: "Admin",
          items: [{ href: "/users", label: "Pengguna", icon: Users }],
        },
      ]
    : groups;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface lg:flex">
      <div className="px-4 pb-6 pt-5">
        <Link href="/" prefetch={false} className="inline-flex items-center" aria-label="Logistech">
          <span className="rounded-md p-1">
            <Image
              src="/logo.png"
              alt="Logistech"
              width={148}
              height={37}
              priority
              className="h-auto w-[148px] dark:brightness-125"
            />
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-6 px-3">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[11px] font-medium text-muted">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className={cn(
                      "group flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] transition-colors",
                      active
                        ? "bg-surface-2 font-medium text-ink"
                        : "text-muted hover:bg-surface-2 hover:text-ink",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-navy" : "text-muted group-hover:text-ink",
                      )}
                      strokeWidth={1.75}
                    />
                    <span>{item.label}</span>
                    {item.href === "/revisi" && <RevisionCount />}
                    {item.href === "/users" && <PendingUserCount />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="px-1 text-[11px] font-medium text-muted">Tampilan</span>
          <ThemeToggle className="size-8" />
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/60 p-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-navy text-[11px] font-semibold text-surface">
            {initials(user.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-ink">{user.name}</p>
            <p className="truncate text-[11px] text-muted">
              {user.isAdmin ? "Admin aplikasi" : "Pengguna"}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
