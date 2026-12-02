import { google } from "googleapis";
import { promises as fs, existsSync, readFileSync } from "fs";
import path from "path";
import { createHash } from "crypto";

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

const target = arg("env") ?? "current";
const explicitId = arg("sheet-id");
const stagingId =
  process.env.GOOGLE_SHEET_ID_STAGING ?? process.env.GOOGLE_SHEET_ID;
const productionId =
  process.env.GOOGLE_SHEET_ID_PRODUCTION ?? process.env.PRODUCTION_SHEET_ID;

let spreadsheetId = explicitId;
if (!spreadsheetId && target === "production") spreadsheetId = productionId;
if (!spreadsheetId && target === "staging") spreadsheetId = stagingId;
if (!spreadsheetId && target === "current") spreadsheetId = process.env.GOOGLE_SHEET_ID;

if (!spreadsheetId) {
  console.error(
    target === "production"
      ? "Sheet production belum diset. Isi GOOGLE_SHEET_ID_PRODUCTION atau pakai --sheet-id=..."
      : "GOOGLE_SHEET_ID belum diset di .env.local.",
  );
  process.exit(1);
}

if (target === "production" && spreadsheetId === stagingId) {
  console.error("Target production masih menunjuk sheet staging. Backup dibatalkan.");
  process.exit(1);
}

const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyFile) {
  console.error("GOOGLE_APPLICATION_CREDENTIALS belum diset.");
  process.exit(1);
}

const auth = new google.auth.GoogleAuth({
  keyFile,
  scopes: [
    "https://www.googleapis.com/auth/spreadsheets.readonly",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
});
const sheets = google.sheets({ version: "v4", auth });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const label = target === "current" ? process.env.APP_ENV ?? "current" : target;
const outDir = path.join("backups", `${label}-${stamp}`);
const warnings = [];

await fs.mkdir(outDir, { recursive: true });

const meta = await sheets.spreadsheets.get({
  spreadsheetId,
  fields: "properties.title,sheets.properties(title,sheetType,gridProperties)",
});
const title = meta.data.properties?.title ?? spreadsheetId;
const sheetTabs = (meta.data.sheets ?? []).filter(
  (sheet) => sheet.properties?.sheetType === "GRID",
);

const manifest = {
  generatedAt: new Date().toISOString(),
  target,
  spreadsheetId,
  title,
  xlsx: null,
  sheets: [],
  warnings,
};

for (const tab of sheetTabs) {
  const name = tab.properties?.title ?? "";
  if (!name) continue;
  const range = `'${name.replace(/'/g, "''")}'!A1:ZZ`;
  let values = [];
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
      valueRenderOption: "FORMATTED_VALUE",
    });
    values = response.data.values ?? [];
  } catch (error) {
    warnings.push(`${name}: gagal membaca values (${error.message})`);
  }

  const fileName = `${name.replace(/[^a-zA-Z0-9._-]+/g, "_")}.json`;
  const payload = JSON.stringify(
    {
      title: name,
      range,
      rows: values.length,
      values,
    },
    null,
    2,
  );
  await fs.writeFile(path.join(outDir, fileName), payload, "utf8");
  manifest.sheets.push({
    title: name,
    rows: values.length,
    file: fileName,
    sha256: createHash("sha256").update(payload).digest("hex"),
  });
}

try {
  const token = await auth.getAccessToken();
  if (!token) throw new Error("access token kosong");
  const response = await fetch(
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=xlsx`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(path.join(outDir, "spreadsheet.xlsx"), buffer);
  manifest.xlsx = "spreadsheet.xlsx";
} catch (error) {
  warnings.push(
    `Export XLSX gagal, backup JSON tetap dibuat (${error.message}).`,
  );
}

await fs.writeFile(
  path.join(outDir, "manifest.json"),
  JSON.stringify(manifest, null, 2),
  "utf8",
);

console.log(`Backup ${target}: ${title}`);
console.log(`Folder: ${outDir}`);
console.log(`Tab: ${manifest.sheets.length}, XLSX: ${manifest.xlsx ?? "tidak ada"}`);
for (const sheet of manifest.sheets) {
  console.log(`- ${sheet.title}: ${sheet.rows} baris`);
}
for (const warning of warnings) console.log(`WARN: ${warning}`);
