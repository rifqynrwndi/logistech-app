import { getAdminUser } from "@/lib/data";
import { readUsers } from "@/lib/store/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    await getAdminUser();
  } catch {
    return Response.json({ count: 0 }, { status: 403, headers });
  }

  try {
    const users = await readUsers();
    const count = users.filter((user) => user.status === "pending").length;
    return Response.json({ count }, { headers });
  } catch {
    return Response.json({ count: 0 }, { status: 500, headers });
  }
}
