import { formatISO, subDays } from "date-fns";
import type { Item, Transaction, User } from "./types";
import { userId } from "./user-id";

const today = new Date();
const iso = (d: Date) => formatISO(d, { representation: "date" });
const at = (daysAgo: number) => iso(subDays(today, Math.max(0, daysAgo)));

const ITEM_DEFS: Omit<Item, "minStock">[] = [
  {
    code: "B040120001",
    name: "STRAPPING BAND 600 X 15 X 1,5 BIRU",
    unit: "pcs",
    units: [
      { unit: "pcs", factor: 1 },
      { unit: "roll", factor: 600 },
    ],
  },
  {
    code: "B040120003",
    name: "STRAPPING BAND 600 X 15 X 1,5 HITAM",
    unit: "pcs",
    units: [
      { unit: "pcs", factor: 1 },
      { unit: "roll", factor: 600 },
    ],
  },
  {
    code: "B040120005",
    name: "STRAPPING BAND 600 X 15 X 1,5 MERAH",
    unit: "pcs",
    units: [
      { unit: "pcs", factor: 1 },
      { unit: "roll", factor: 600 },
    ],
  },
  {
    code: "B040010052",
    name: "MC GOLDEN HILL 360 x 300 x 195 HITAM SW",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040010010",
    name: "MC BLANGKO KECIL 350 X 285 X 190 COKELAT SW",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040010113",
    name: "MC CENSEA RPND 5X2Lbs /NORTBROOK 395 X 280 X 135 DW",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040030004",
    name: "POLYBAG 03 X 25 X 50 CM NATURAL HD",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040030030",
    name: "POLYBAG VACUUM 0,75 X 23 X 34 CM",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040050004",
    name: "STYROFOAM LONG BRIDGE TGP-15 18 X 27,5 CM",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040080011",
    name: "STICKER FIVE STAR WHITE 9 X 11CM 1,8KG",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040090002",
    name: "BARCODE KPL 2050/2 YELLOW",
    unit: "pcs",
    units: [
      { unit: "pcs", factor: 1 },
      { unit: "roll", factor: 5000 },
    ],
  },
  {
    code: "B010070017",
    name: "SARUNG TANGAN NITRIL STANDART SIZE M",
    unit: "pcs",
    units: [
      { unit: "pcs", factor: 1 },
      { unit: "pasang", factor: 1 },
      { unit: "dos", factor: 500 },
    ],
  },
  {
    code: "B090030001",
    name: "ALCOHOL 70%",
    unit: "liter",
    units: [{ unit: "liter", factor: 1 }],
  },
  {
    code: "B040020071",
    name: "IC GOLDEN HILL 290 x 190 x 55 mm HITAM",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
  {
    code: "B040060196",
    name: "LABEL SIZE 9,5 X 4,0 BIRU 8-12 MIKA",
    unit: "pcs",
    units: [{ unit: "pcs", factor: 1 }],
  },
];

const MIN_STOCK: Record<string, number | null> = {
  B040120001: 50,
  B040120003: 20000,
  B040120005: 500,
  B040010052: 5000,
  B040010010: 1000,
  B040010113: 1000,
  B040030004: 20000,
  B040030030: 10000,
  B040050004: 1000,
  B040080011: 500,
  B040090002: 500,
  B010070017: 15000,
  B090030001: 50,
  B040020071: 20000,
  B040060196: 2000,
};

export const items: Item[] = ITEM_DEFS.map((item) => ({
  ...item,
  minStock: MIN_STOCK[item.code] ?? null,
}));

interface PoSeed {
  code: string;
  po: string;
  supplier: string;
  received: number;
  issued: number;
  firstDaysAgo: number;
  tujuan: string;
  petugas: string;
}

const PO_SEEDS: PoSeed[] = [
  {
    code: "B040120001",
    po: "260001056",
    supplier: "Tirta Segara, UD",
    received: 50400,
    issued: 50340,
    firstDaysAgo: 28,
    tujuan: "PACKING (Produksi)",
    petugas: "Wisnawati",
  },
  {
    code: "B040120001",
    po: "260003302",
    supplier: "Tirta Segara, UD",
    received: 30000,
    issued: 29960,
    firstDaysAgo: 12,
    tujuan: "PACKING (Produksi)",
    petugas: "Farida",
  },
  {
    code: "B040120003",
    po: "260003979",
    supplier: "Tirta Segara, UD",
    received: 30000,
    issued: 12000,
    firstDaysAgo: 20,
    tujuan: "NOBASHI (Produksi)",
    petugas: "Nunu",
  },
  {
    code: "B040120005",
    po: "260004866",
    supplier: "Tirta Segara, UD",
    received: 1200,
    issued: 1100,
    firstDaysAgo: 7,
    tujuan: "PACKING (Produksi)",
    petugas: "Nunu",
  },
  {
    code: "B040010052",
    po: "260006341",
    supplier: "Sumber Anugerah, CV",
    received: 20000,
    issued: 14000,
    firstDaysAgo: 18,
    tujuan: "IQF (Produksi)",
    petugas: "Nisma",
  },
  {
    code: "B040010052",
    po: "260006342",
    supplier: "Sumber Anugerah, CV",
    received: 5000,
    issued: 0,
    firstDaysAgo: 0,
    tujuan: "Gudang Logistik",
    petugas: "Nirwandy",
  },
  {
    code: "B040010010",
    po: "260001867",
    supplier: "Sumber Anugerah, CV",
    received: 10000,
    issued: 9500,
    firstDaysAgo: 24,
    tujuan: "PACKING (Produksi)",
    petugas: "Wisnawati",
  },
  {
    code: "B040010113",
    po: "260001557",
    supplier: "Surabaya Mekabox, PT",
    received: 6000,
    issued: 5000,
    firstDaysAgo: 11,
    tujuan: "NOBASHI (Produksi)",
    petugas: "Farida",
  },
  {
    code: "B040030004",
    po: "260000618",
    supplier: "Mutiaracahaya Plastindo, PT",
    received: 100000,
    issued: 61000,
    firstDaysAgo: 30,
    tujuan: "PACKING (Produksi)",
    petugas: "Farida",
  },
  {
    code: "B040030004",
    po: "260006343",
    supplier: "Mutiaracahaya Plastindo, PT",
    received: 20000,
    issued: 0,
    firstDaysAgo: 0,
    tujuan: "Gudang Logistik",
    petugas: "Nirwandy",
  },
  {
    code: "B040030030",
    po: "260003696",
    supplier: "Dwipa Megah Lestari",
    received: 50000,
    issued: 35000,
    firstDaysAgo: 9,
    tujuan: "IQF (Produksi)",
    petugas: "Wisnawati",
  },
  {
    code: "B040050004",
    po: "260004758",
    supplier: "Dwipa Megah Lestari",
    received: 50000,
    issued: 10000,
    firstDaysAgo: 5,
    tujuan: "PACKING (Produksi)",
    petugas: "Nisma",
  },
  {
    code: "B040080011",
    po: "240002756",
    supplier: "Star Print .1",
    received: 5000,
    issued: 4800,
    firstDaysAgo: 22,
    tujuan: "SUSUNAN (Produksi)",
    petugas: "Nunu",
  },
  {
    code: "B040090002",
    po: "260005528",
    supplier: "Star Print .1",
    received: 125000,
    issued: 125020,
    firstDaysAgo: 14,
    tujuan: "PACKING (Produksi)",
    petugas: "Nunu",
  },
  {
    code: "B010070017",
    po: "260004995",
    supplier: "Hayuda Byantara Sejahtera, PT",
    received: 20000,
    issued: 12950,
    firstDaysAgo: 15,
    tujuan: "PACKING (Produksi)",
    petugas: "Nisma",
  },
  {
    code: "B090030001",
    po: "260005697",
    supplier: "Hayuda Byantara Sejahtera, PT",
    received: 500,
    issued: 498,
    firstDaysAgo: 10,
    tujuan: "IQF (Produksi)",
    petugas: "Nova",
  },
  {
    code: "B040020071",
    po: "260004737",
    supplier: "Sumber Anugerah, CV",
    received: 50000,
    issued: 20000,
    firstDaysAgo: 8,
    tujuan: "PACKING (Produksi)",
    petugas: "Wisnawati",
  },
  {
    code: "B040060196",
    po: "260006275",
    supplier: "Star Print .1",
    received: 20000,
    issued: 19000,
    firstDaysAgo: 6,
    tujuan: "NOBASHI (Produksi)",
    petugas: "Farida",
  },
];

let idCounter = 0x10000000;
const nextId = () => (idCounter++).toString(16).padStart(8, "0");
const byCode = new Map(items.map((item) => [item.code, item]));

const generated: Transaction[] = [];

for (const seed of PO_SEEDS) {
  const item = byCode.get(seed.code);
  if (!item) continue;

  generated.push({
    id: nextId(),
    tanggal: at(seed.firstDaysAgo),
    namaItem: item.name,
    code: seed.code,
    jumlah: seed.received,
    po: seed.po,
    supplier: seed.supplier,
    status: "MASUK",
    tujuan: "Gudang Logistik",
    keterangan: "Nirwandy",
  });

  if (seed.issued <= 0) continue;

  const first = Math.round(seed.issued * 0.6);
  const second = seed.issued - first;
  const parts = second > 0 ? [first, second] : [seed.issued];

  const seedIndex = PO_SEEDS.indexOf(seed);
  const secondDaysAgo =
    seedIndex % 4 === 0 ? 0 : Math.max(1, seed.firstDaysAgo - 9);

  parts.forEach((jumlah, index) => {
    const daysAgo =
      index === 0 ? Math.max(1, seed.firstDaysAgo - 4) : secondDaysAgo;
    generated.push({
      id: nextId(),
      tanggal: at(daysAgo),
      namaItem: item.name,
      code: seed.code,
      jumlah,
      po: seed.po,
      supplier: seed.supplier,
      status: "KELUAR",
      tujuan: seed.tujuan,
      keterangan: seed.petugas,
    });
  });
}

// A real "Tanpa PO" bucket: old rows with no PO reference.
const styro = byCode.get("B040050004");
if (styro) {
  generated.push(
    {
      id: nextId(),
      tanggal: at(4),
      namaItem: styro.name,
      code: styro.code,
      jumlah: 2000,
      po: null,
      supplier: null,
      status: "MASUK",
      tujuan: "Gudang Logistik",
      keterangan: "Nirwandy",
    },
    {
      id: nextId(),
      tanggal: at(2),
      namaItem: styro.name,
      code: styro.code,
      jumlah: 1500,
      po: null,
      supplier: null,
      status: "KELUAR",
      tujuan: "PACKING (Produksi)",
      keterangan: "Wisnawati",
    },
  );
}

export const transactions: Transaction[] = generated.sort((a, b) => {
  if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
  return b.id.localeCompare(a.id);
});

const seedUsers: Omit<User, "id">[] = [
  { email: "nirwandy.rifqy@gmail.com", name: "Nirwandy", isAdmin: true, isActive: true },
  { email: "wisnawatilogistik@gmail.com", name: "Wisnawati", isAdmin: false, isActive: true },
  { email: "nuriatisuparman07@gmail.com", name: "Nuria", isAdmin: false, isActive: true },
  { email: "skalogistictrk@gmail.com", name: "SKA Logistik", isAdmin: false, isActive: true },
  { email: "kuntorowibisono133@gmail.com", name: "Kuntoro", isAdmin: false, isActive: true },
  { email: "thiswan616@gmail.com", name: "Iswan", isAdmin: false, isActive: true },
  { email: "nuriatisuparmann@gmail.com", name: "Nuria", isAdmin: false, isActive: true },
  { email: "idahrahmasarideni@gmail.com", name: "Idah", isAdmin: false, isActive: true },
  { email: "wisnawatid13@gmail.com", name: "Wisnawati D", isAdmin: false, isActive: true },
];

export const users: User[] = seedUsers.map((user) => ({
  ...user,
  id: userId(user.email),
}));

export const currentUser = users[0];

export const tujuanOptions = [
  "PACKING (Produksi)",
  "NOBASHI (Produksi)",
  "IQF (Produksi)",
  "SUSUNAN (Produksi)",
  "SOAKING (Produksi)",
  "LAUNDRY (Produksi)",
  "KANTOR PRODUKSI (Produksi)",
  "Gudang Logistik",
];

export const supplierOptions = Array.from(
  new Set(PO_SEEDS.map((seed) => seed.supplier)),
).sort((a, b) => a.localeCompare(b));

export const todayISO = () => iso(today);
