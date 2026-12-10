"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  LayoutDashboard,
  MessageSquare,
  PackageMinus,
  PackagePlus,
  Search,
  Users,
} from "lucide-react";

const pages = [
  { href: "/", label: "Dashboard", hint: "Ringkasan hari ini", icon: LayoutDashboard },
  { href: "/input/keluar", label: "Input KELUAR", hint: "Nota permintaan", icon: PackageMinus },
  { href: "/input/masuk", label: "Input MASUK", hint: "Penerimaan barang", icon: PackagePlus },
  { href: "/keluar", label: "Transaksi keluar", hint: "Semua KELUAR", icon: ArrowUpRight },
  { href: "/masuk", label: "Transaksi masuk", hint: "Semua MASUK", icon: ArrowDownLeft },
  { href: "/stok", label: "Stok per PO", hint: "Stok per item + PO", icon: Boxes },
  { href: "/revisi", label: "Revisi", hint: "Komentar Sheets", icon: MessageSquare },
  { href: "/users", label: "Pengguna", hint: "Daftar akses", icon: Users },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) {
          setOpen(false);
          setQuery("");
        } else {
          setOpen(true);
        }
      }
      if (event.key === "Escape" && open) {
        setOpen(false);
        setQuery("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return pages;
    return pages.filter(
      (page) =>
        page.label.toLowerCase().includes(needle) ||
        page.hint.toLowerCase().includes(needle),
    );
  }, [query]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        aria-label="Buka pencarian"
      >
        <Search className="size-4" strokeWidth={1.75} />
        <span className="hidden sm:inline">Cari halaman</span>
        <kbd className="hidden rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] sm:inline">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-[rgba(15,18,22,0.45)] p-4 sm:p-6"
          role="presentation"
          onMouseDown={() => {
            setOpen(false);
            setQuery("");
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pencarian halaman"
            className="mx-auto mt-[8vh] w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow)]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-muted" strokeWidth={1.75} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && filtered[0]) {
                    go(filtered[0].href);
                  }
                }}
                placeholder="Cari halaman atau aksi..."
                aria-label="Cari halaman atau aksi"
                className="h-12 w-full bg-transparent text-sm text-ink placeholder:text-muted"
              />
              <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">
                Esc
              </kbd>
            </div>

            <div className="max-h-[50vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted">
                  Tidak ada hasil.
                </p>
              ) : (
                filtered.map((page) => {
                  const Icon = page.icon;
                  return (
                    <button
                      key={page.href}
                      type="button"
                      onClick={() => go(page.href)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
                    >
                      <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-navy">
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">
                          {page.label}
                        </span>
                        <span className="block text-xs text-muted">{page.hint}</span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
