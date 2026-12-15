# Logistech

Aplikasi web untuk input nota permintaan (KELUAR), penerimaan barang (MASUK), dan pemantauan stok per PO. Google Sheets `TRANSAKSI` tetap menjadi buku besar.

## Status

- **Staging write aktif** — aman untuk uji input/edit/hapus tanpa menyentuh production.
- **Production read-only** tersedia lewat env terpisah.
- **Google OAuth + Postgres** aktif untuk login, user, dan audit.
- Production write belum diaktifkan; menunggu backup + persetujuan supervisor.

## Fitur

- Dashboard KPI, Data Health, aktivitas 7 hari, 10 transaksi terakhir.
- Transaksi KELUAR/MASUK: seluruh riwayat, filter tanggal/tujuan/supplier/PO/petugas, pencarian, pagination angka, edit/hapus.
- Stok per PO: grup per item/PO, filter status, sisa 0 di bawah, pagination angka, bucket Tanpa PO.
- Input KELUAR: alokasi lanjut PO terakhir, PO setelahnya, shortfall tanpa PO, edit alokasi, nomor urut khusus item NOMOR URUT.
- Input MASUK: batch multi-baris, supplier autofill, konversi satuan, info penerimaan sebelumnya.
- Light/dark, responsive, command palette `Ctrl/Cmd+K`, tombol **Ambil data terbaru**.

## Jalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Untuk build produksi lokal:

```bash
npm run build
npm run start
```

## Environment

Copy `.env.example` ke `.env.local`, lalu isi:

```env
DATA_SOURCE=sheets
APP_ENV=staging
SHEETS_WRITE=true
GOOGLE_SHEET_ID=<staging-sheet-id>
GOOGLE_APPLICATION_CREDENTIALS=./logistech-*.json

AUTH_SECRET=<random-32-byte>
AUTH_GOOGLE_ID=<google-oauth-client-id>
AUTH_GOOGLE_SECRET=<google-oauth-client-secret>
DATABASE_URL=<postgres-pooler-url>
```

Jangan commit `.env.local`, service account JSON, atau secret lain.

## Deploy ke Vercel

Vercel adalah target yang disarankan karena aplikasi ini Next.js 16.

1. Import repo `logistech-app` di Vercel.
2. Tambahkan environment variables di **Production** (dan Preview bila perlu):

```env
DATA_SOURCE=sheets
APP_ENV=production
GOOGLE_SHEET_ID=<sheet-id>
GOOGLE_SERVICE_ACCOUNT_JSON=<raw JSON atau base64 service account>
SHEETS_WRITE=false
PRODUCTION_WRITE_APPROVED=false

AUTH_SECRET=<random-32-byte>
AUTH_GOOGLE_ID=<google-oauth-client-id>
AUTH_GOOGLE_SECRET=<google-oauth-client-secret>
AUTH_URL=https://<domain-vercel>
DATABASE_URL=<postgres-pooler-url>
```

`GOOGLE_SERVICE_ACCOUNT_JSON` boleh berupa JSON mentah atau base64. Di Vercel, base64 lebih aman untuk nilai multi-baris.

3. Di Google Cloud OAuth client, tambahkan redirect URI:
   `https://<domain-vercel>/api/auth/callback/google`
4. Deploy, lalu buka `/api/health`. Semua `issues` harus kosong.
5. Login, cek halaman read-only, dan pastikan user ada di tabel `users` dengan `is_active=true`.
6. Baru aktifkan write setelah backup production dan persetujuan:

```env
SHEETS_WRITE=true
PRODUCTION_WRITE_APPROVED=true
```

Redeploy setelah mengubah env. Jangan pernah mengaktifkan write sebelum auth, database, dan sheet production diverifikasi.

Catatan keamanan:

- Service account hanya diberi akses ke spreadsheet yang dipakai.
- OAuth consent sebaiknya **Internal** (Google Workspace) atau dibatasi test users.
- Jangan membagikan link aplikasi ke publik; user tetap harus login dan aktif.
- Vercel serverless memakai beberapa instance, jadi cache in-memory tidak dibagi. Jika traffic naik, pertimbangkan Redis untuk cache dan rate limit.
- Netlify bisa dipakai, tetapi dukungan Next.js 16 dan timeout function lebih terbatas. Vercel lebih aman untuk versi ini.

## Database & Auth

```bash
npm run db:check
npm run db:migrate
npm run user:add -- --email=supervisor@domain.com --name="Supervisor" --admin
```

Pengguna bisa mendaftar lewat `/register` menggunakan Google. Akun baru
tersimpan dengan status `pending` dan belum bisa masuk sampai admin menyetujui
atau menolak pendaftaran di `/users`. Login hanya mengizinkan akun dengan
`status='active'` dan `is_active=true`.

## Google Sheets

Cek akses, backup, dan health:

```bash
node scripts/check-sheets.mjs
npm run backup:sheet -- --env=staging
npm run backup:sheet -- --env=production
curl http://localhost:3000/api/health
```

Backup disimpan di `backups/` (gitignored) dalam bentuk XLSX + JSON + manifest SHA-256.

## Mode staging vs production

Satu instance hanya membaca satu spreadsheet.

| Mode | Env | Efek |
|---|---|---|
| Staging write | `APP_ENV=staging`, `SHEETS_WRITE=true` | Input/edit/hapus staging aktif. |
| Production read-only | `APP_ENV=production`, `SHEETS_WRITE=false` | Hanya baca production; write ditolak. |
| Production write | `APP_ENV=production`, `SHEETS_WRITE=true`, `PRODUCTION_WRITE_APPROVED=true` | Hanya setelah backup + approval. |

Guard production write juga aktif berdasarkan `GOOGLE_SHEET_ID_PRODUCTION`.

## Testing

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Struktur

- `src/app` — halaman App Router dan route auth/health.
- `src/components` — shell, tabel, form, pagination, stock explorer.
- `src/lib` — data, Sheets, PO/stok, auth, codec transaksi, format.
- `src/db` — schema Drizzle dan koneksi Postgres.
- `drizzle/` — migration SQL.
- `scripts/` — backup sheet, cek database, cek sheets, tambah user.
- `data/` — fallback lokal (gitignored).
- `backups/` — backup sheet (gitignored).
