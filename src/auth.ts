import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { decideSignIn } from "@/lib/auth-signin";
import { createPendingUser, getUserByEmail } from "@/lib/store/users";

const db = getDb();

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: db
    ? DrizzleAdapter(db, {
        usersTable: users,
        accountsTable: accounts,
        sessionsTable: sessions,
        verificationTokensTable: verificationTokens,
      })
    : undefined,
  providers:
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : [],
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: db ? "database" : "jwt" },
  pages: { signIn: "/login", error: "/auth/error" },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const email = user.email.toLowerCase();

      try {
        const record = await getUserByEmail(email);
        const decision = decideSignIn(record);
        if (decision.type === "redirect") {
          if (!record) {
            await createPendingUser(email, user.name);
          }
          return decision.to;
        }

        user.id = decision.patch.id;
        user.name = decision.patch.name ?? user.name;
        user.isAdmin = decision.patch.isAdmin;
        user.isActive = decision.patch.isActive;
        user.status = decision.patch.status;
        return true;
      } catch (error) {
        console.error("Gagal memproses pendaftaran Google:", error);
        return false;
      }
    },
  },
});
