"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  LayoutDashboard,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/keluar", label: "Keluar", icon: ArrowUpRight },
  { href: "/masuk", label: "Masuk", icon: ArrowDownLeft },
  { href: "/stok", label: "Stok", icon: Boxes },
  { href: "/revisi", label: "Revisi", icon: MessageSquare },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={cn(
                "flex h-14 flex-col items-center justify-center gap-1 text-[11px]",
                active ? "text-navy" : "text-muted",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
