import "server-only";

import { format, subDays } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { redirect } from "next/navigation";
import {
  currentUser,
  items,
  supplierOptions,
  tujuanOptions,
  transactions as fixtureTransactions,
} from "@/lib/fixtures";
import { authConfigured } from "@/lib/auth-enabled";
import { getSessionUser } from "@/lib/auth-session";
import { parseISODate, todayISO } from "@/lib/format";
import { buildCatalogModel, type CatalogModel } from "@/lib/catalog";
import { buildPoSupplierNotes } from "@/lib/nota";
import { computeRawPoBalancesFromRows } from "@/lib/po";
import { serialPoMap, type SerialPo } from "@/lib/serial";
import {
  buildSerialStockBreakdowns,
  type SerialStockBreakdown,
} from "@/lib/serial-stock";
import { stockStatusOf } from "@/lib/stock-status";
import {
  invalidateSheetsCache,
  readSheetComments,
  readSheetItemList,
  readSheetStockItems,
  readSheetTransactionIds,
  readSheetTransactions,
  isSheetsMode,
} from "@/lib/sheets";
import { readLocalTransactions } from "@/lib/store/local";
import {
  getUserByEmail as readUserByEmail,
  getUserById as readUserById,
  readUsers,
} from "@/lib/store/users";
import type {
  DashboardData,
  Item,
  ItemWithStock,
  PoBalance,
  SheetCommentThread,
  StockRow,
  Transaction,
  User,
} from "@/lib/types";

const DATA_TTL = 30_000;

let catalogCache: { at: number; model: CatalogModel } | null = null;
let catalogRequest: Promise<CatalogModel> | null = null;
let dashboardCache: { at: number; data: DashboardData } | null = null;

export function invalidateDataCache() {
  catalogCache = null;
  catalogRequest = null;
  dashboardCache = null;
  invalidateSheetsCache();
}


export async function getTransactionIds(): Promise<string[]> {
  if (isSheetsMode()) return readSheetTransactionIds();

  const local = await readLocalTransactions();
  return [...local, ...fixtureTransactions].map((tx) => tx.id);
}

export async function getAllTransactions(): Promise<Transaction[]> {
  if (isSheetsMode()) return readSheetTransactions();

  const local = await readLocalTransactions();
  return [...local, ...fixtureTransactions].sort((a, b) => {
    if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
    return b.id.localeCompare(a.id);
  });
}

async function loadCatalog(): Promise<CatalogModel> {
  const [products, stockItems, transactions] = await Promise.all([
    isSheetsMode() ? readSheetItemList() : Promise.resolve(items),
    isSheetsMode() ? readSheetStockItems() : Promise.resolve(items),
    getAllTransactions(),
  ]);
  const model = buildCatalogModel({
    products,
    stockItems,
    transactions,
  });
  catalogCache = { at: Date.now(), model };
  return model;
}

async function getCatalog(): Promise<CatalogModel> {
  if (catalogCache && Date.now() - catalogCache.at < DATA_TTL) {
    return catalogCache.model;
  }
  if (catalogRequest) return catalogRequest;

  const request = loadCatalog().finally(() => {
    if (catalogRequest === request) catalogRequest = null;
  });
  catalogRequest = request;
  return request;
}

export async function getItemDefinitions(): Promise<Item[]> {
  if (isSheetsMode()) return readSheetItemList();
  return items;
}

export async function getItemList(): Promise<ItemWithStock[]> {
  return (await getCatalog()).products;
}

export async function getPoBalancesForItem(code: string): Promise<PoBalance[]> {
  return (await getCatalog()).poByCode[code] ?? [];
}

export async function getLastIssuedPoMap(): Promise<Record<string, string | null>> {
  return (await getCatalog()).lastIssuedPoByCode;
}

export async function getPoBalancesMap(): Promise<
  Record<string, PoBalance[]>
> {
  return (await getCatalog()).poByCode;
}

export async function getSerialPoMap(
  code: string,
): Promise<Record<string, SerialPo>> {
  return serialPoMap(await getAllTransactions(), code);
}

export async function getRawPoBalancesForItem(
  code: string,
): Promise<PoBalance[]> {
  if (!isSheetsMode()) return [];
  return computeRawPoBalancesFromRows(await getAllTransactions(), code);
}

export async function getSerialStockBreakdowns(): Promise<
  SerialStockBreakdown[]
> {
  return buildSerialStockBreakdowns(await getAllTransactions());
}

export async function getPoSupplierNotes(): Promise<Record<string, string>> {
  if (!isSheetsMode()) return {};
  return buildPoSupplierNotes(await getAllTransactions());
}

export async function getCommentsByTransaction(): Promise<
  Record<string, SheetCommentThread[]>
> {
  if (!isSheetsMode()) return {};
  return readSheetComments();
}

export async function getStockRows(): Promise<StockRow[]> {
  return (await getCatalog()).stockRows;
}

export async function getTransactionById(id: string): Promise<Transaction | null> {
  const all = await getAllTransactions();
  return all.find((tx) => tx.id === id) ?? null;
}

export async function getDashboardData(): Promise<DashboardData> {
  if (dashboardCache && Date.now() - dashboardCache.at < DATA_TTL) {
    return dashboardCache.data;
  }
  const stockRows = await getStockRows();
  const all = await getAllTransactions();
  const today = todayISO();
  const todayRows = all.filter((tx) => tx.tanggal === today);
  const todayKeluar = todayRows.filter((tx) => tx.status === "KELUAR").length;
  const todayMasuk = todayRows.filter((tx) => tx.status === "MASUK").length;

  const belowMin = stockRows.filter(
    (row) => row.kind === "item" && stockStatusOf(row).key === "below-min",
  );
  const negativePos = stockRows.filter(
    (row) => row.kind === "po" && stockStatusOf(row).key === "minus",
  );
  const itemIssues = new Set<string>([
    ...belowMin.map((row) => row.itemCode),
    ...negativePos.map((row) => row.itemCode),
  ]);

  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = subDays(parseISODate(today), 6 - index);
    const iso = format(date, "yyyy-MM-dd");
    const rows = all.filter((tx) => tx.tanggal === iso);
    return {
      date: iso,
      label: format(date, "EEE", { locale: localeId }),
      keluar: rows.filter((tx) => tx.status === "KELUAR").length,
      masuk: rows.filter((tx) => tx.status === "MASUK").length,
    };
  });

  const data: DashboardData = {
    todayCount: todayRows.length,
    todayKeluar,
    todayMasuk,
    totalCount: all.length,
    perluCek: itemIssues.size + negativePos.length,
    perluCekItems: itemIssues.size,
    perluCekPos: negativePos.length,
    perluCekRows: [...negativePos, ...belowMin].slice(0, 5),
    noPoCount: all.filter((tx) => !tx.po).length,
    negativePoCount: negativePos.length,
    belowMinCount: belowMin.length,
    recent: all.slice(0, 10),
    activity,
  };
  dashboardCache = { at: Date.now(), data };
  return data;
}

export async function getCurrentUser(): Promise<User> {
  if (authConfigured()) {
    try {
      const sessionUser = await getSessionUser();
      if (sessionUser) return sessionUser;
    } catch (error) {
      console.error("Gagal membaca session:", error);
    }
    redirect("/login");
  }
  const user = await readUserByEmail(currentUser.email);
  return user ?? currentUser;
}

export async function getWriteUser(): Promise<User> {
  const sessionUser = await getSessionUser();
  if (sessionUser) return sessionUser;
  if (authConfigured()) {
    throw new Error("Silakan login ulang untuk melanjutkan.");
  }
  const user = await readUserByEmail(currentUser.email);
  return user ?? currentUser;
}

export async function getAdminUser(): Promise<User> {
  const user = await getWriteUser();
  if (!user.isAdmin) {
    throw new Error("Hanya admin yang boleh mengubah pengguna.");
  }
  return user;
}

export async function getUsers(): Promise<User[]> {
  return readUsers();
}

export async function getUserByEmail(email: string): Promise<User | null> {
  return readUserByEmail(email);
}

export async function getUserById(id: string): Promise<User | null> {
  return readUserById(id);
}

export async function getTujuanOptions(): Promise<string[]> {
  if (!isSheetsMode()) return tujuanOptions;
  const all = await getAllTransactions();
  return Array.from(
    new Set(all.map((tx) => tx.tujuan).filter((value) => value.trim().length > 0)),
  ).sort();
}

export async function getSupplierOptions(): Promise<string[]> {
  if (!isSheetsMode()) return supplierOptions;
  const all = await getAllTransactions();
  return Array.from(
    new Set(
      all
        .map((tx) => tx.supplier)
        .filter((value): value is string => Boolean(value?.trim())),
    ),
  ).sort();
}
