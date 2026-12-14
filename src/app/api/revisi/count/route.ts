import { getCommentsByTransaction, getWriteUser } from "@/lib/data";

export const maxDuration = 60;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getWriteUser();
  } catch {
    return Response.json({ count: 0 }, { status: 401 });
  }

  const comments = await getCommentsByTransaction();
  const count = Object.values(comments).reduce(
    (total, threads) => total + threads.length,
    0,
  );

  return Response.json({ count }, { headers: { "Cache-Control": "no-store" } });
}
