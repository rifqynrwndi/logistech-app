"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useScrollActiveOption } from "@/lib/use-scroll-active-option";

interface SelectMenuProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  inputClassName?: string;
}

export function SelectMenu({
  value,
  options,
  onChange,
  placeholder = "Pilih",
  ariaLabel,
  className,
  inputClassName,
}: SelectMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const filtered = dirty
    ? options.filter((option) =>
        option.toLowerCase().includes(value.trim().toLowerCase()),
      )
    : options;
  const activeOption =
    filtered.length > 0
      ? filtered[Math.min(activeIndex, filtered.length - 1)]
      : undefined;

  useScrollActiveOption(listRef, activeIndex, open);

  function measure() {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    setDropUp(window.innerHeight - rect.bottom < 280);
  }

  function openList() {
    if (!open) {
      measure();
      const selected = options.findIndex((option) => option === value);
      setActiveIndex(selected >= 0 ? selected : 0);
      setDirty(false);
    }
    setOpen(true);
  }

  function choose(index: number) {
    const option = filtered[index];
    if (!option) {
      setOpen(false);
      return;
    }
    onChange(option);
    setDirty(false);
    setOpen(false);
    inputRef.current?.focus();
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative", className)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setOpen(false);
        }
      }}
    >
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setDirty(true);
          setActiveIndex(0);
          setOpen(true);
          measure();
        }}
        onFocus={(event) => {
          openList();
          event.currentTarget.select();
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
            if (open && activeOption) {
              const index = filtered.indexOf(activeOption);
              choose(index >= 0 ? index : 0);
            } else {
              setOpen(false);
            }
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-listbox` : undefined}
        aria-activedescendant={
          open && activeOption ? `${id}-option-${filtered.indexOf(activeOption)}` : undefined
        }
        aria-autocomplete="list"
        aria-label={ariaLabel}
        className={cn(
          "h-9 w-full rounded-lg border border-line bg-surface px-2.5 pr-8 text-[12px] text-ink placeholder:text-muted focus:border-navy",
          inputClassName,
        )}
      />
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted"
        strokeWidth={1.75}
      />

      {open && (
        <div
          ref={listRef}
          id={`${id}-listbox`}
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "absolute z-50 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-[var(--shadow)]",
            dropUp ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-muted">
              Tidak ada pilihan. Pilih dari daftar.
            </p>
          ) : (
            filtered.map((option, index) => (
              <button
                key={option}
                id={`${id}-option-${index}`}
                type="button"
                data-option-index={index}
                role="option"
                aria-selected={option === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onClick={() => choose(index)}
                className={cn(
                  "flex h-8 w-full items-center rounded-md px-2 text-left text-[12px] transition-colors",
                  option === value
                    ? "bg-surface-2 font-medium text-ink"
                    : "text-muted hover:bg-surface-2 hover:text-ink",
                  index === activeIndex && "bg-surface-2 text-ink",
                )}
              >
                {option}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
