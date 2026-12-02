import "server-only";

import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Transaction } from "@/lib/types";

const dataDir = path.join(process.cwd(), "data");
const transactionFile = path.join(dataDir, "local-transactions.json");
const auditFile = path.join(dataDir, "local-audit.json");

export interface AuditEntry {
  id: string;
  occurredAt: string;
  actor: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  transactionId: string;
  before?: Transaction;
  after?: Transaction;
}

async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(file: string, value: T) {
  await ensureDataDir();
  await fs.writeFile(file, JSON.stringify(value, null, 2), "utf8");
}

export async function readLocalTransactions(): Promise<Transaction[]> {
  return readJson<Transaction[]>(transactionFile, []);
}

export async function appendLocalTransactions(rows: Transaction[]) {
  const current = await readLocalTransactions();
  await writeJson(transactionFile, [...rows, ...current]);
}

export async function updateLocalTransaction(
  id: string,
  patch: Partial<Transaction>,
): Promise<Transaction | null> {
  const current = await readLocalTransactions();
  const index = current.findIndex((row) => row.id === id);
  if (index === -1) return null;
  const next = { ...current[index], ...patch, id };
  current[index] = next;
  await writeJson(transactionFile, current);
  return next;
}

export async function deleteLocalTransaction(id: string): Promise<Transaction | null> {
  const current = await readLocalTransactions();
  const found = current.find((row) => row.id === id);
  if (!found) return null;
  await writeJson(
    transactionFile,
    current.filter((row) => row.id !== id),
  );
  return found;
}

export async function readAudit(): Promise<AuditEntry[]> {
  return readJson<AuditEntry[]>(auditFile, []);
}

export async function appendAudit(
  entries: Omit<AuditEntry, "id" | "occurredAt">[],
) {
  const current = await readAudit();
  const next = entries.map((entry) => ({
    ...entry,
    id: randomUUID(),
    occurredAt: new Date().toISOString(),
  }));
  await writeJson(auditFile, [...next, ...current]);
}
