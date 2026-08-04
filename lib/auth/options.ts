import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { getDb, hasDatabase } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { verifyAdminPassword } from "@/lib/auth/password";

export function getAdminEmails() {
  return new Set((process.env.ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
}

const providers: NextAuthOptions["providers"] = [];

if (process.env.ADMIN_PASSWORD_HASH) {
  providers.push(CredentialsProvider({
    name: "Administrator password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;
      if (!email || !password) return null;
      const passwordValid = verifyAdminPassword(password, process.env.ADMIN_PASSWORD_HASH);
      if (!passwordValid || !getAdminEmails().has(email)) return null;
      return { id: email, email, name: "Administrator" };
    },
  }));
}

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(GoogleProvider({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET }));
}

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers,
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      return Boolean(email && getAdminEmails().has(email));
    },
    async session({ session }) {
      if (session.user?.email) session.user.email = session.user.email.toLowerCase();
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.email || !hasDatabase()) return;
      await getDb().insert(adminUsers).values({ email: user.email.toLowerCase(), name: user.name, image: user.image, lastLoginAt: new Date() }).onConflictDoUpdate({
        target: adminUsers.email,
        set: { name: user.name, image: user.image, lastLoginAt: new Date(), updatedAt: new Date() },
      });
    },
  },
};
