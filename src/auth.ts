import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";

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
      if (!db || !user.email) return false;
      const email = user.email.toLowerCase();
      const [record] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      // Users must be provisioned first (npm run user:add) and active.
      // Unknown emails are rejected before the adapter creates a row.
      if (!record || !record.isActive) return false;

      user.id = record.id;
      user.name = record.name ?? user.name;
      user.isAdmin = record.isAdmin;
      user.isActive = record.isActive;
      return true;
    },
    async session({ session }) {
      if (session.user?.email) {
        const email = session.user.email.toLowerCase();
        const [record] = await db!
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (record) {
          session.user.id = record.id;
          session.user.isAdmin = record.isAdmin;
          session.user.isActive = record.isActive;
        }
      }
      return session;
    },
  },
});
