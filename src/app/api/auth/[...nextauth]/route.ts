import { authConfigured } from "@/lib/auth-enabled";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!authConfigured()) {
    return Response.json(
      { error: "Auth belum dikonfigurasi." },
      { status: 503 },
    );
  }
  try {
    const { handlers } = await import("@/auth");
    return handlers.GET(request as never);
  } catch (error) {
    console.error("Auth GET gagal:", error);
    return Response.json(
      { error: "Backend auth tidak tersedia." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  if (!authConfigured()) {
    return Response.json(
      { error: "Auth belum dikonfigurasi." },
      { status: 503 },
    );
  }
  try {
    const { handlers } = await import("@/auth");
    return handlers.POST(request as never);
  } catch (error) {
    console.error("Auth POST gagal:", error);
    return Response.json(
      { error: "Backend auth tidak tersedia." },
      { status: 503 },
    );
  }
}
