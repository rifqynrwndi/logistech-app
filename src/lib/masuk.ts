import { encodeNote } from "./note";

export interface MasukNoteInput {
  petugas: string;
  note?: string;
  overPo?: string;
  supplier?: string;
  knownSupplierKeys: Set<string>;
  tanggal: string;
  today: string;
}

/**
 * Build the sheet note for one MASUK line.
 *
 * MASUK notes are per item. "OVER DARI PO" belongs to the item that was
 * received over a PO, so it must never be applied to the whole input.
 * MASUK also never uses the KELUAR backdate note.
 */
export function encodeMasukNote({
  petugas,
  note,
  overPo,
  supplier,
  knownSupplierKeys,
  tanggal,
  today,
}: MasukNoteInput) {
  const parts: string[] = [];

  if (note?.trim()) parts.push(note.trim());
  if (overPo?.trim()) parts.push(`OVER DARI PO ${overPo.trim()}`);
  if (
    supplier?.trim() &&
    !knownSupplierKeys.has(supplier.trim().toLowerCase())
  ) {
    parts.push(`Supplier: ${supplier.trim()}`);
  }

  return encodeNote({
    petugas,
    note: parts.join(" · "),
    tanggal,
    today,
    includeBackdate: false,
  });
}
