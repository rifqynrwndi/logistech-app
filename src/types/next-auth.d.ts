import type { DefaultSession } from "next-auth";
import type { UserStatus } from "@/lib/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      isAdmin: boolean;
      isActive: boolean;
      status?: UserStatus;
    } & DefaultSession["user"];
  }

  interface User {
    isAdmin?: boolean;
    isActive?: boolean;
    status?: UserStatus;
  }
}
