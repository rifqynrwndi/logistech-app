import "server-only";

import { productionWriteApproved } from "@/lib/env";

export function writePolicy() {
  if (process.env.SHEETS_WRITE !== "true") {
    return {
      allowed: false as const,
      reason:
        "Mode baca-saja. Set SHEETS_WRITE=true hanya setelah staging sheet siap.",
    };
  }
  if (!productionWriteApproved()) {
    return {
      allowed: false as const,
      reason:
        "Production write belum disetujui. Set PRODUCTION_WRITE_APPROVED=true hanya setelah backup dan approval supervisor.",
    };
  }
  return { allowed: true as const };
}

export function assertWriteAllowed() {
  const policy = writePolicy();
  if (!policy.allowed) throw new Error(policy.reason);
}
