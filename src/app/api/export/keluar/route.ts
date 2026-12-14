import { getAllTransactions, getWriteUser } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { summarizeNotaRows } from "@/lib/nota";
import {
  keluarFileName,
  renderKeluarWorkbook,
  sortKeluarRows,
} from "@/lib/spreadsheet-keluar";

export const maxDuration = 60;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getWriteUser();
  } catch {
    return Response.json(
      { error: "Sesi tidak valid. Silakan login ulang." },
      { status: 401 },
    );
  }

  const today = todayISO();
  const all = await getAllTransactions();
  const rows = all.filter(
    (transaction) =>
      transaction.status === "KELUAR" && transaction.tanggal === today,
  );

  if (rows.length === 0) {
    return Response.json(
      { error: "Belum ada transaksi KELUAR hari ini." },
      { status: 404 },
    );
  }

  const summaries = sortKeluarRows(summarizeNotaRows(rows));
  const file = await renderKeluarWorkbook(summaries, today);

  return new Response(file, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${keluarFileName(today)}"`,
      "Cache-Control": "no-store",
    },
  });
}
