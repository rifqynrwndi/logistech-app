import type { Transaction } from "./types";

export const SERIAL_ITEM_CODE = "B040070001";
export const SERIAL_ITEM_NAME = "NOMOR URUT 3,5 X 1,5 BIRU 1 MIKA";

export function isSerialItem(
  item: { code: string; name: string } | null | undefined,
): boolean {
  if (!item) return false;
  return (
    item.code === SERIAL_ITEM_CODE ||
    item.name.trim().toUpperCase().includes(SERIAL_ITEM_NAME)
  );
}

export interface SerialPo {
  po: string;
  supplier: string;
  tanggal: string;
  qty: number;
}

/**
 * Accepts a single number, a list, or a range: "2", "1-5", "5, 17 & 18".
 */
export function parseSerialNumbers(value: string): number[] {
  const numbers = new Set<number>();
  const normalized = value.replace(/[–—]/g, "-").replace(/&/g, ",");

  const rest = normalized.replace(
    /(\d+)\s*-\s*(\d+)/g,
    (_, startText: string, endText: string) => {
      const start = Number(startText);
      const end = Number(endText);
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start ||
        end - start > 100
      ) {
        return " ";
      }
      for (let number = start; number <= end; number += 1) {
        numbers.add(number);
      }
      return " ";
    },
  );

  for (const match of rest.matchAll(/\d+/g)) {
    numbers.add(Number(match[0]));
  }

  return Array.from(numbers).sort((a, b) => a - b);
}

/**
 * Read serial numbers from common note formats:
 * "NO. 12", "N0.12", "nomor 20", "no 2,3,5,6,7,12", "Nuri (9)",
 * and "Nisma(M.SYARKAWI) 12".
 */
export function serialNumbersFromNote(note: string): number[] {
  const numbers = new Set<number>();
  const normalized = note.replace(/N0/gi, "NO").replace(/[–—]/g, "-");

  const marker = /(?:NOMOR|URUT|NO)\s*[:.,\s]*([0-9][0-9\s,&\-]*)/gi;
  for (const match of normalized.matchAll(marker)) {
    for (const number of parseSerialNumbers(match[1])) {
      numbers.add(number);
    }
  }

  for (const match of normalized.matchAll(/\(([^)]*)\)/g)) {
    const inner = match[1].trim();
    if (!inner || /[A-Za-z/]/.test(inner)) continue;
    for (const number of parseSerialNumbers(inner)) {
      numbers.add(number);
    }
  }

  // Notes like "Nisma(M.SYARKAWI) 11,16,21" or "Nisma(M.SYARKAWI)2,4,7,8,9"
  // put the serial list after the closing parenthesis without "NO".
  for (const match of normalized.matchAll(/\)\s*([0-9][0-9\s,&\-]*)$/g)) {
    for (const number of parseSerialNumbers(match[1])) {
      if (number > 0 && number < 100) numbers.add(number);
    }
  }

  if (numbers.size === 0) {
    const trailing = normalized.match(/(?:^|\s)(\d{1,3})\s*$/);
    if (trailing) numbers.add(Number(trailing[1]));
  }

  return Array.from(numbers).sort((a, b) => a - b);
}

/**
 * Map a printed serial number to the PO of its latest MASUK row.
 */
export function serialPoMap(
  transactions: Transaction[],
  code: string,
): Record<string, SerialPo> {
  const map: Record<string, SerialPo> = {};

  for (const transaction of transactions) {
    if (
      transaction.code !== code ||
      transaction.status !== "MASUK" ||
      !transaction.po
    ) {
      continue;
    }
    if (/OVER\s+DARI\s+PO/i.test(transaction.keterangan)) continue;

    const numbers = serialNumbersFromNote(transaction.keterangan);
    if (numbers.length === 0) continue;

    for (const number of numbers) {
      const key = String(number);
      const current = map[key];
      if (!current || transaction.tanggal >= current.tanggal) {
        map[key] = {
          po: transaction.po,
          supplier: transaction.supplier ?? "—",
          tanggal: transaction.tanggal,
          qty: transaction.jumlah,
        };
      }
    }
  }

  return map;
}
