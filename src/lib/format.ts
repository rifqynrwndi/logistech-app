import { format } from "date-fns";
import { enGB, id as localeId } from "date-fns/locale";

export function formatNumber(value: number | null | undefined, maximumFractionDigits = 3) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits,
  }).format(value);
}

export function parseISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function formatDate(iso: string, pattern = "d-MMM-yyyy") {
  return format(parseISODate(iso), pattern, { locale: enGB });
}

export function formatDateLong(iso: string) {
  return format(parseISODate(iso), "EEEE, d MMMM yyyy", { locale: localeId });
}

export function formatDateShort(iso: string) {
  return format(parseISODate(iso), "dd/MM", { locale: localeId });
}

export function formatDateInput(iso: string) {
  return format(parseISODate(iso), "yyyy-MM-dd");
}

const JAKARTA_TZ = "Asia/Jakarta";

export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function isToday(iso: string) {
  return iso === todayISO();
}
