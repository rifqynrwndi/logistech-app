import type { User, UserStatus } from "@/lib/types";

type SignInRecord = Pick<
  User,
  "id" | "name" | "isAdmin" | "isActive" | "status"
>;

export type SignInDecision =
  | {
      type: "allow";
      patch: {
        id: string;
        name: string;
        isAdmin: boolean;
        isActive: boolean;
        status: UserStatus;
      };
    }
  | { type: "redirect"; to: string };

export function decideSignIn(record: SignInRecord | null): SignInDecision {
  if (!record) {
    return { type: "redirect", to: "/register?status=pending" };
  }
  if (record.status === "pending") {
    return { type: "redirect", to: "/register?status=pending-existing" };
  }
  if (record.status === "rejected") {
    return { type: "redirect", to: "/register?status=rejected" };
  }
  if (!record.isActive) {
    return { type: "redirect", to: "/register?status=inactive" };
  }
  return {
    type: "allow",
    patch: {
      id: record.id,
      name: record.name,
      isAdmin: record.isAdmin,
      isActive: record.isActive,
      status: record.status,
    },
  };
}
