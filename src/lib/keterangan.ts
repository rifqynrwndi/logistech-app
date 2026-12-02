import { formatDate } from "./format";

export function buildKeterangan(
  petugas: string,
  note: string,
  tanggal: string,
  today: string,
) {
  const parts = [petugas.trim()];
  if (note.trim()) parts.push(`(${note.trim()})`);
  if (tanggal !== today) {
    parts.push(`(Dialihkan dari ${formatDate(tanggal, "dd/MM/yyyy")})`);
  }
  return parts.join(" ");
}
