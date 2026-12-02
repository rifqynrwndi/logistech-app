import { envIssues } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const issues = envIssues();
  const writeRequested = process.env.SHEETS_WRITE === "true";
  const writeApproved =
    process.env.APP_ENV !== "production" ||
    process.env.PRODUCTION_WRITE_APPROVED === "true";

  return Response.json(
    {
      status: issues.length === 0 ? "ok" : "degraded",
      appEnv: process.env.APP_ENV ?? "development",
      dataSource: process.env.DATA_SOURCE ?? "fixture",
      sheetsWrite: writeRequested && writeApproved,
      productionWriteApproved: writeApproved,
      issues,
    },
    {
      status: issues.length === 0 ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
