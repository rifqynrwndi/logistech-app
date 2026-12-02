import { existsSync, readFileSync } from "fs";
import postgres from "postgres";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const index = line.indexOf("=");
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL belum diisi di .env.local.");
  process.exit(1);
}

const expected = [
  "users",
  "accounts",
  "sessions",
  "verification_tokens",
  "audit_log",
  "item_units",
];

const url = new URL(process.env.DATABASE_URL);
console.log("Host:", url.hostname);
console.log("Port:", url.port || "5432");

const sql = postgres(process.env.DATABASE_URL, {
  max: 1,
  prepare: false,
  connect_timeout: 15,
});

try {
  const tables = await sql`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
    order by table_name
  `;
  const names = tables.map((table) => table.table_name);
  const missing = expected.filter((name) => !names.includes(name));

  console.log("Tables:", names.join(", ") || "(kosong)");

  if (missing.length > 0) {
    console.error("Tabel belum ada:", missing.join(", "));
    console.error("Jalankan: npm run db:migrate");
    process.exitCode = 1;
  } else {
    const [count] = await sql`select count(*)::int as count from users`;
    console.log("users:", count.count);
    console.log("Database siap.");
  }
} catch (error) {
  console.error("Gagal konek database:", error.message);
  if (String(error.message).includes("ENOTFOUND")) {
    console.error(
      "Host direct Supabase tidak resolve di jaringan ini. Pakai connection string pooler dari Project Settings → Database.",
    );
  }
  process.exitCode = 1;
} finally {
  await sql.end();
}
