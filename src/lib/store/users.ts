import "server-only";

import { promises as fs } from "fs";
import path from "path";
import { and, eq, ne } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { users as usersTable } from "@/db/schema";
import { users as seedUsers } from "@/lib/fixtures";
import { userId } from "@/lib/user-id";
import type { User } from "@/lib/types";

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
      if (user.id) return user;
      changed = true;
      return { ...user, id: userId(user.email) };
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
    const [duplicate] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, email), ne(usersTable.id, id)))
      .limit(1);
    if (duplicate) throw new Error("Email sudah dipakai pengguna lain.");

    const [row] = await db
      .update(usersTable)
      .set({
        email,
        name,
        isAdmin: patch.isAdmin,
        isActive: patch.isActive,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id))
      .returning();
    return row ? toUser(row) : null;
  }

  const users = await readLocalUsers();
  const index = users.findIndex((user) => user.id === id);
  if (index === -1) return null;

  const duplicate = users.some(
    (user, userIndex) =>
      userIndex !== index && user.email.toLowerCase() === email,
  );
  if (duplicate) throw new Error("Email sudah dipakai pengguna lain.");

  const updated: User = {
    id,
    email,
    name,
    isAdmin: patch.isAdmin,
    isActive: patch.isActive,
  };
  users[index] = updated;
  await writeUsers(users);
  return updated;
}
