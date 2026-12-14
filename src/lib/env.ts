import { z } from "zod";

const envSchema = z.object({
  DATA_SOURCE: z.enum(["fixture", "fixtures", "sheets"]).default("fixture"),
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  SHEETS_WRITE: z.enum(["true", "false"]).default("false"),
  GOOGLE_SHEET_ID: z.string().trim().optional(),
  GOOGLE_SHEET_ID_PRODUCTION: z.string().trim().optional(),
  GOOGLE_APPLICATION_CREDENTIALS: z.string().trim().optional(),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().trim().optional(),
  PRODUCTION_WRITE_APPROVED: z.enum(["true", "false"]).optional(),
  AUTH_SECRET: z.string().trim().optional(),
  AUTH_GOOGLE_ID: z.string().trim().optional(),
  AUTH_GOOGLE_SECRET: z.string().trim().optional(),
  DATABASE_URL: z.string().trim().optional(),
});

export function envIssues() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    return parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`,
    );
  }

  const env = parsed.data;
  const issues: string[] = [];

  if (env.DATA_SOURCE === "sheets") {
    if (!env.GOOGLE_SHEET_ID) {
      issues.push("GOOGLE_SHEET_ID wajib diisi saat DATA_SOURCE=sheets.");
    }
    if (
      !env.GOOGLE_APPLICATION_CREDENTIALS &&
      !env.GOOGLE_SERVICE_ACCOUNT_JSON
    ) {
      issues.push(
        "GOOGLE_SERVICE_ACCOUNT_JSON (atau GOOGLE_APPLICATION_CREDENTIALS) wajib diisi saat DATA_SOURCE=sheets.",
      );
    }
  }

  if (env.APP_ENV === "production") {
    if (!env.AUTH_SECRET) issues.push("AUTH_SECRET wajib diisi di production.");
    if (!env.AUTH_GOOGLE_ID) {
      issues.push("AUTH_GOOGLE_ID wajib diisi di production.");
    }
    if (!env.AUTH_GOOGLE_SECRET) {
      issues.push("AUTH_GOOGLE_SECRET wajib diisi di production.");
    }
    if (!env.DATABASE_URL) {
      issues.push("DATABASE_URL wajib diisi di production.");
    }
  }

  if (
    env.APP_ENV === "production" &&
    env.SHEETS_WRITE === "true" &&
    env.PRODUCTION_WRITE_APPROVED !== "true"
  ) {
    issues.push(
      "Production write butuh PRODUCTION_WRITE_APPROVED=true setelah backup dan persetujuan supervisor.",
    );
  }

  return issues;
}

export function assertEnv() {
  const issues = envIssues();
  if (issues.length > 0) {
    throw new Error(`Konfigurasi environment tidak valid:\n- ${issues.join("\n- ")}`);
  }
}

export function productionWriteApproved() {
  const productionSheet = process.env.GOOGLE_SHEET_ID_PRODUCTION;
  const pointsToProduction =
    Boolean(productionSheet) &&
    process.env.GOOGLE_SHEET_ID === productionSheet;

  return (
    process.env.PRODUCTION_WRITE_APPROVED === "true" ||
    (process.env.APP_ENV !== "production" && !pointsToProduction)
  );
}
