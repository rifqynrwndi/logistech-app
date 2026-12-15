import { existsSync, readFileSync } from "fs";
import postgres from "postgres";

const envFile = ".env.local";
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const index = line.indexOf("=");
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

const args = process.argv.slice(2);
function arg(name) {
  const prefix = `--${name}=`;
  const found = args.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const email = (arg("email") ?? "").trim().toLowerCase();
const name = (arg("name") ?? "").trim();
const isAdmin = args.includes("--admin");
const isActive = !args.includes("--inactive");

if (!email.includes("@")) {
  console.error("Pakai: npm run user:add -- --email=user@domain.com --name=\"Nama\" [--admin] [--inactive]");
  process.exit(1);
}
if (!name) {
  console.error("--name wajib diisi.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL belum diisi di .env.local.");
  process.exit(1);
}

function userId(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const sql = postgres(process.env.DATABASE_URL, {
  max: 1,
  prepare: false,
});

try {
  const [row] = await sql`
    insert into users (id, email, name, is_admin, is_active, status)
    values (${userId(email)}, ${email}, ${name}, ${isAdmin}, ${isActive}, 'active')
    on conflict (email) do update set
      name = excluded.name,
      is_admin = excluded.is_admin,
      is_active = excluded.is_active,
      status = 'active',
      updated_at = now()
    returning id, email, name, is_admin, is_active, status
  `;
  console.log("User siap:", row);
} finally {
  await sql.end();
}
