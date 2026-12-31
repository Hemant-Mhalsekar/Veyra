import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { ADMIN_HOURS, endSession, tidyEmail, whoIs } from "@/db/customers";
import type { Db } from "@/db/types";

const COOKIE = "veyra_admin", options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin" } as const;

/** The one email that may open the dashboard. It lives in the server's settings, so nothing on the site or in the database can change it. */
export const adminEmail = () => tidyEmail(process.env.ADMIN_EMAIL ?? "") || null;

export const startAdmin = async (token: string) => { (await cookies()).set(COOKIE, token, { ...options, maxAge: ADMIN_HOURS * 3600 }); };
export async function endAdmin() {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (token) await endSession(await getDb(), token);
  jar.set(COOKIE, "", { ...options, maxAge: 0 });
}

/** The database, but only for the shop's owner. Every dashboard page and action gets it from here, so none can forget to check. */
export async function adminDb(): Promise<Db | null> {
  const token = (await cookies()).get(COOKIE)?.value, owner = adminEmail();
  if (!token || !owner) return null;
  const db = await getDb(), who = await whoIs(db, token, true);
  return who?.email === owner ? db : null;
}
export async function adminPage(): Promise<Db> {
  return (await adminDb()) ?? redirect("/admin/login");
}
