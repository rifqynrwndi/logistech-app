export type Status = "KELUAR" | "MASUK";

export interface Transaction {
  id: string;
  tanggal: string; // YYYY-MM-DD
  namaItem: string;
  code: string;
  jumlah: number;
  po: string | null;
  supplier: string | null;
  status: Status;
  tujuan: string;
  keterangan: string;
}

export interface UnitOption {
  unit: string;
  factor: number;
}

export interface Item {
  code: string;
  name: string;
  unit: string;
  minStock: number | null;
  units: UnitOption[];
}

export interface ItemWithStock extends Item {
  stock: number;
}

export interface PoBalance {
  itemCode: string;
  po: string;
  supplier: string;
  received: number;
  issued: number;
  balance: number;
  firstReceived: string;
  lastReceived: string;
}

export interface Allocation {
  po: string;
  supplier: string;
  qty: number;
  balance: number;
  shortfall?: boolean;
  manual?: boolean;
}

export interface StockRow {
  key: string;
  itemCode: string;
  itemName: string;
  po: string | null;
  supplier: string | null;
  received: number;
  issued: number;
  balance: number;
  minStock: number | null;
  unit: string;
  kind: "item" | "po" | "no-po";
  firstReceived: string | null;
  lastReceived: string | null;
}

export interface DashboardData {
  todayCount: number;
  todayKeluar: number;
  todayMasuk: number;
  totalCount: number;
  perluCek: number;
  perluCekItems: number;
  perluCekPos: number;
  perluCekRows: StockRow[];
  noPoCount: number;
  negativePoCount: number;
  belowMinCount: number;
  recent: Transaction[];
  activity: { date: string; label: string; keluar: number; masuk: number }[];
}

export interface SheetCommentReply {
  id: string;
  author: string;
  content: string;
  createdTime: string;
  action?: string;
}

export interface SheetCommentThread {
  id: string;
  content: string;
  author: string;
  createdTime: string;
  status: "OPEN" | "RESOLVED";
  quote: string | null;
  column: string | null;
  replies: SheetCommentReply[];
}

export type UserStatus = "pending" | "active" | "rejected";

export interface User {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isActive: boolean;
  status: UserStatus;
  createdAt?: string;
}
