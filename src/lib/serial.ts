import type { Transaction } from "./types";

export const SERIAL_ITEM_CODE = "B040070001";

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
 * Only the numbers after "no. urut" / "nomor urut" belong to the serial.
 * This keeps dates and other numbers in the note out of the map.
 */
export function serialNumbersFromNote(note: string): number[] {
  const match = note.match(/(?:NO\.?\s*URUT|NOMOR\s+URUT)\s*([^)]*)/i);
  if (!match) return [];
  return parseSerialNumbers(match[1]);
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
