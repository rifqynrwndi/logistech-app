import { getWriteUser, invalidateDataCache } from "@/lib/data";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await getWriteUser();
  } catch {
    return Response.json(
      { ok: false, error: "Sesi tidak valid. Silakan login ulang." },
      { status: 401 },
    );
  }

  invalidateDataCache();
  revalidatePath("/", "layout");
  return Response.json({ ok: true, refreshedAt: new Date().toISOString() });
}
