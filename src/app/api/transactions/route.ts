import { getWriteUser } from "@/lib/data";
import {
  createTransactions,
  deleteTransactionRecord,
  updateTransactionRecord,
  type SaveRowInput,
  type TransactionUpdateInput,
} from "@/lib/ledger";

export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireUser() {
  try {
    await getWriteUser();
    return null;
  } catch {
    return Response.json(
      { ok: false, error: "Sesi tidak valid. Silakan login ulang." },
      { status: 401 },
    );
  }
}

async function readBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const unauthorized = await requireUser();
  if (unauthorized) return unauthorized;

  const body = await readBody<{ rows?: SaveRowInput[] }>(request);
  if (!body || !Array.isArray(body.rows)) {
    return Response.json(
      { ok: false, error: "Data transaksi tidak valid." },
      { status: 400 },
    );
  }

  const result = await createTransactions(body.rows);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}

export async function PUT(request: Request) {
  const unauthorized = await requireUser();
  if (unauthorized) return unauthorized;

  const body = await readBody<TransactionUpdateInput>(request);
  if (!body || typeof body.id !== "string") {
    return Response.json(
      { ok: false, error: "Data transaksi tidak valid." },
      { status: 400 },
    );
  }

  const result = await updateTransactionRecord(body);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}

export async function DELETE(request: Request) {
  const unauthorized = await requireUser();
  if (unauthorized) return unauthorized;

  const body = await readBody<{ id?: string }>(request);
  if (!body || typeof body.id !== "string" || body.id.length === 0) {
    return Response.json(
      { ok: false, error: "Data transaksi tidak valid." },
      { status: 400 },
    );
  }

  const result = await deleteTransactionRecord(body.id);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
