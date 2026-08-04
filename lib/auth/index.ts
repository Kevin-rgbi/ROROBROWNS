import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, getAdminEmails } from "@/lib/auth/options";

export function isAuthConfigured() {
  return Boolean(
    process.env.AUTH_SECRET &&
      getAdminEmails().size &&
      (process.env.ADMIN_PASSWORD_HASH || (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)),
  );
}

export async function getAdminSession() {
  if (!isAuthConfigured()) return null;
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  return email && getAdminEmails().has(email) ? session : null;
}

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  return session;
}
