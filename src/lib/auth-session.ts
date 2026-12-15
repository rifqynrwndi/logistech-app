import { cache } from "react";
import { authConfigured } from "./auth-enabled";
import type { UserStatus } from "./types";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isActive: boolean;
  status: UserStatus;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!authConfigured()) return null;

  const { auth } = await import("@/auth");
  const session = await auth();
  const status: UserStatus = session?.user?.status ?? "active";
  if (
    !session?.user?.email ||
    !session.user.isActive ||
    status !== "active"
  ) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email.toLowerCase(),
    name: session.user.name ?? session.user.email,
    isAdmin: Boolean(session.user.isAdmin),
    isActive: Boolean(session.user.isActive),
    status,
  };
});
