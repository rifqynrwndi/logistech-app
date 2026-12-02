import { authConfigured } from "./auth-enabled";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isActive: boolean;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!authConfigured()) return null;

  const { auth } = await import("@/auth");
  const session = await auth();
  if (!session?.user?.email || !session.user.isActive) return null;

  return {
    id: session.user.id,
    email: session.user.email.toLowerCase(),
    name: session.user.name ?? session.user.email,
    isAdmin: Boolean(session.user.isAdmin),
    isActive: Boolean(session.user.isActive),
  };
}
