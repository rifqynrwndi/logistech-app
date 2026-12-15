import type { User, UserStatus } from "@/lib/types";

export type AccountStatusKey =
  | "pending"
  | "active"
  | "inactive"
  | "rejected";

export function accountStatusOf(
  user: Pick<User, "status" | "isActive">,
): AccountStatusKey {
  if (user.status === "pending") return "pending";
  if (user.status === "rejected") return "rejected";
  return user.isActive ? "active" : "inactive";
}

export const accountStatusLabel: Record<AccountStatusKey, string> = {
  pending: "Menunggu",
  active: "Aktif",
  inactive: "Nonaktif",
  rejected: "Ditolak",
};

export function statusAfterAccessEdit(
  current: UserStatus,
  isActive: boolean,
): UserStatus {
  return isActive && current !== "active" ? "active" : current;
}
