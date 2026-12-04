import { formatDate } from "./format";

export interface DecodedNote {
  petugas: string;
  notes: string[];
  backdate: string | null;
}

export interface NoteInput {
  petugas: string;
  note?: string;
  tanggal: string;
  today: string;
  includeBackdate?: boolean;
}

export function encodeNote({
  petugas,
  note,
  tanggal,
  today,
  includeBackdate = false,
}: NoteInput) {
  const parts = [petugas.trim()];
  if (note?.trim()) parts.push(`(${note.trim()})`);
  if (includeBackdate && tanggal !== today) {
    parts.push(`(Dialihkan dari ${formatDate(tanggal, "dd/MM/yyyy")})`);
  }
  return parts.join(" ");
}

export function decodeNote(keterangan: string): DecodedNote {
  const text = keterangan.trim();
  if (!text) return { petugas: "—", notes: [], backdate: null };

  const backdateMatch = text.match(/\(Dialihkan dari [^)]*\)/);
  const backdate = backdateMatch?.[0] ?? null;
  const withoutBackdate = backdate
    ? text.replace(/\(Dialihkan dari [^)]*\)/g, "").trim()
    : text;

  const firstParen = withoutBackdate.indexOf("(");
  if (firstParen === -1) {
    return {
      petugas: withoutBackdate || "—",
      notes: [],
      backdate,
    };
  }

  const petugas = withoutBackdate.slice(0, firstParen).trim() || "—";
  const rest = withoutBackdate.slice(firstParen).trim();
  const notes: string[] = [];
  let depth = 0;
  let start = -1;

  for (let index = 0; index < rest.length; index += 1) {
    const char = rest[index];
    if (char === "(") {
      if (depth === 0) start = index + 1;
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const note = rest.slice(start, index).trim();
        if (note) notes.push(note);
        start = -1;
      }
    }
  }

  if (notes.length === 0 && rest) {
    notes.push(rest.replace(/^\(/, "").replace(/\)$/, "").trim());
  }

  return { petugas, notes: notes.filter(Boolean), backdate };
}

export function getPetugas(keterangan: string) {
  return decodeNote(keterangan).petugas;
}

export function getNote(keterangan: string) {
  const note = decodeNote(keterangan).notes;
  return note.length > 0 ? note.map((value) => `(${value})`).join(" ") : null;
}

export function getBackdateNote(keterangan: string) {
  return decodeNote(keterangan).backdate;
}

export function getKeterangan(keterangan: string) {
  const decoded = decodeNote(keterangan);
  const notes =
    decoded.notes.length > 0
      ? decoded.notes.map((value) => `(${value})`).join(" ")
      : null;
  return [notes, decoded.backdate].filter(Boolean).join(" · ");
}
