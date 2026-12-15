import "server-only";

import { promises as fs } from "fs";
import path from "path";
import { and, eq, ne } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { users as usersTable } from "@/db/schema";
import { users as seedUsers } from "@/lib/fixtures";
import { userId } from "@/lib/user-id";
import { statusAfterAccessEdit } from "@/lib/user-status";
import type { User, UserStatus } from "@/lib/types";

const dataDir = path.join(process.cwd(), "data");
const usersFile = path.join(dataDir, "users.json");

async function writeUsers(users: User[]) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(usersFile, JSON.stringify(users, null, 2), "utf8");
}

async function readLocalUsers(): Promise<User[]> {
  try {
    const raw = await fs.readFile(usersFile, "utf8");
    const parsed = JSON.parse(raw) as User[];
    if (!Array.isArray(parsed)) throw new Error("Format data users tidak valid.");

    let changed = false;
    const normalized = parsed.map((user) => {
      let next = user;
      if (!next.id) {
        changed = true;
        next = { ...next, id: userId(next.email) };
      }
      if (!next.status) {
        changed = true;
        next = { ...next, status: "active" };
      }
      return next;
    });
    if (changed) await writeUsers(normalized);
    return normalized;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      await writeUsers(seedUsers);
      return seedUsers;
    }
    throw error;
  }
}

function toUser(row: typeof usersTable.$inferSelect): User {
  return {
    id: row.id,
    email: row.email.toLowerCase(),
    name: row.name?.trim() || row.email,
    isAdmin: row.isAdmin,
    isActive: row.isActive,
    status: row.status ?? "active",
    createdAt: row.createdAt?.toISOString(),
  };
}

async function seedDatabase() {
  const db = getDb();
  if (!db || process.env.APP_ENV === "production") return;
  const existing = await db.select({ id: usersTable.id }).from(usersTable).limit(1);
  if (existing.length > 0) return;
  await db
    .insert(usersTable)
    .values(
      seedUsers.map((user) => ({
        id: user.id,
        email: user.email.toLowerCase(),
        name: user.name,
        isAdmin: user.isAdmin,
        isActive: user.isActive,
        status: "active" as const,
      })),
    )
    .onConflictDoNothing();
}

export async function readUsers(): Promise<User[]> {
  if (isDatabaseConfigured()) {
    await seedDatabase();
    const db = getDb()!;
    const rows = await db.select().from(usersTable).orderBy(usersTable.name);
    return rows.map(toUser);
  }
  return readLocalUsers();
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const needle = email.toLowerCase();
  if (isDatabaseConfigured()) {
    await seedDatabase();
    const db = getDb()!;
    const [row] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, needle))
      .limit(1);
    return row ? toUser(row) : null;
  }
  const users = await readLocalUsers();
  return users.find((user) => user.email.toLowerCase() === needle) ?? null;
}

export async function getUserById(id: string): Promise<User | null> {
  if (isDatabaseConfigured()) {
    const db = getDb()!;
    const [row] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);
    return row ? toUser(row) : null;
  }
  const users = await readLocalUsers();
  return users.find((user) => user.id === id) ?? null;
}

export async function updateUserRecord(
  id: string,
  patch: Pick<User, "email" | "name" | "isAdmin" | "isActive">,
): Promise<User | null> {
  const email = patch.email.trim().toLowerCase();
  const name = patch.name.trim();
  if (!name) throw new Error("Nama wajib diisi.");
  if (!email.includes("@")) throw new Error("Email tidak valid.");

  if (isDatabaseConfigured()) {
    const db = getDb()!;
    const [existing] = await db
      .select({ status: usersTable.status })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);
    if (!existing) return null;

    const [duplicate] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, email), ne(usersTable.id, id)))
      .limit(1);
    if (duplicate) throw new Error("Email sudah dipakai pengguna lain.");

    const nextStatus = statusAfterAccessEdit(
      existing.status,
      patch.isActive,
    );

    const [row] = await db
      .update(usersTable)
      .set({
        email,
        name,
        isAdmin: patch.isAdmin,
        isActive: patch.isActive,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id))
      .returning();
    return row ? toUser(row) : null;
  }

  const users = await readLocalUsers();
  const index = users.findIndex((user) => user.id === id);
  if (index === -1) return null;
  const existing = users[index];

  const duplicate = users.some(
    (user, userIndex) =>
      userIndex !== index && user.email.toLowerCase() === email,
  );
  if (duplicate) throw new Error("Email sudah dipakai pengguna lain.");

  const nextStatus = statusAfterAccessEdit(
    existing.status,
    patch.isActive,
  );

  const updated: User = {
    ...existing,
    email,
    name,
    isAdmin: patch.isAdmin,
    isActive: patch.isActive,
    status: nextStatus,
  };
  users[index] = updated;
  await writeUsers(users);
  return updated;
}

export async function createPendingUser(
  rawEmail: string,
  rawName?: string | null,
): Promise<User> {
  const email = rawEmail.trim().toLowerCase();
  const name = rawName?.trim() || email;
  if (!email.includes("@")) throw new Error("Email tidak valid.");

  if (isDatabaseConfigured()) {
    const db = getDb()!;
    const [row] = await db
      .insert(usersTable)
      .values({
        id: userId(email),
        email,
        name,
        isAdmin: false,
        isActive: false,
        status: "pending",
        emailVerified: new Date(),
      })
      .onConflictDoNothing()
      .returning();
    if (row) return toUser(row);
    const existing = await getUserByEmail(email);
    if (existing) return existing;
    throw new Error("Gagal membuat akun pendaftar.");
  }

  const users = await readLocalUsers();
  const existing = users.find(
    (user) => user.email.toLowerCase() === email,
  );
  if (existing) return existing;

  const created: User = {
    id: userId(email),
    email,
    name,
    isAdmin: false,
    isActive: false,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  await writeUsers([...users, created]);
  return created;
}

async function setUserAccess(
  id: string,
  status: UserStatus,
  isActive: boolean,
): Promise<User | null> {
  if (isDatabaseConfigured()) {
    const db = getDb()!;
    const [row] = await db
      .update(usersTable)
      .set({ status, isActive, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning();
    return row ? toUser(row) : null;
  }

  const users = await readLocalUsers();
  const index = users.findIndex((user) => user.id === id);
  if (index === -1) return null;
  const updated: User = { ...users[index], status, isActive };
  users[index] = updated;
  await writeUsers(users);
  return updated;
}

export function approveUserRecord(id: string) {
  return setUserAccess(id, "active", true);
}

export function rejectUserRecord(id: string) {
  return setUserAccess(id, "rejected", false);
}
