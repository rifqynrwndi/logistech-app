"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useScrollActiveOption } from "@/lib/use-scroll-active-option";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  inputClassName?: string;
}

export function FilterSelect({
  value,
  options,
  onChange,
  placeholder = "Pilih",
  ariaLabel,
  className,
  inputClassName,
}: FilterSelectProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const selected = options.find((option) => option.value === value);
  const filtered = query.trim()
    ? options.filter((option) =>
        option.label.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : options;
  const activeOption = filtered[Math.min(activeIndex, filtered.length - 1)];

  useScrollActiveOption(listRef, activeIndex, open);

  function openList() {
    setOpen(true);
    setQuery("");
    const index = options.findIndex((option) => option.value === value);
    setActiveIndex(index >= 0 ? index : 0);
  }

  function choose(option: FilterOption) {
    onChange(option.value);
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <input
        ref={inputRef}
        value={open ? query : (selected?.label ?? placeholder)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          if (!open) setOpen(true);
        }}
        onFocus={openList}
        onBlur={(event) => {
          if (!containerRef.current?.contains(event.relatedTarget as Node)) {
            setOpen(false);
            setQuery("");
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            if (!open) openList();
            else
              setActiveIndex((index) =>
                Math.min(filtered.length - 1, index + 1),
              );
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) openList();
            else setActiveIndex((index) => Math.max(0, index - 1));
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (open && activeOption) choose(activeOption);
          } else if (event.key === "Escape") {
            setOpen(false);
            setQuery("");
          }
        }}
        placeholder={open ? "Cari..." : placeholder}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-listbox` : undefined}
        aria-activedescendant={
          open && activeOption
            ? `${id}-option-${filtered.indexOf(activeOption)}`
            : undefined
        }
        aria-autocomplete="list"
        aria-label={ariaLabel}
        className={cn(
          "h-8 w-full rounded-lg border border-line bg-surface pl-2 pr-7 text-[11px] text-ink placeholder:text-muted focus:border-navy",
          inputClassName,
        )}
      />
      <ChevronDown
        className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
      />

      {open && (
        <div
          ref={listRef}
          id={`${id}-listbox`}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute z-50 mt-1 max-h-64 w-full min-w-[180px] overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-[var(--shadow)]"
        >
          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-muted">Tidak ada hasil.</p>
          ) : (
            filtered.map((option, index) => (
              <button
                key={option.value}
                id={`${id}-option-${index}`}
                type="button"
                data-option-index={index}
                role="option"
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => choose(option)}
                className={cn(
                  "flex h-8 w-full items-center rounded-md px-2 text-left text-[11px] transition-colors",
                  option.value === value
                    ? "bg-surface-2 font-medium text-ink"
                    : "text-muted hover:bg-surface-2 hover:text-ink",
                  index === activeIndex && "bg-surface-2 text-ink",
                )}
              >
                {option.label}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
