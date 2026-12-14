import { getWriteUser } from "@/lib/data";
import { createTransactions, type SaveRowInput } from "@/lib/ledger";

export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getWriteUser();
  } catch {
    return Response.json(
      { ok: false, error: "Sesi tidak valid. Silakan login ulang." },
      { status: 401 },
    );
  }

  let body: { rows?: SaveRowInput[] };
  try {
    body = (await request.json()) as { rows?: SaveRowInput[] };
  } catch {
    return Response.json(
      { ok: false, error: "Data transaksi tidak valid." },
      { status: 400 },
    );
  }

  if (!Array.isArray(body.rows)) {
    return Response.json(
      { ok: false, error: "Data transaksi tidak valid." },
      { status: 400 },
    );
  }

  const result = await createTransactions(body.rows);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
