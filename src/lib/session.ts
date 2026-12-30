import "server-only";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { SESSION_DAYS, whoIs, type Customer } from "@/db/customers";
import { SIGNED_IN } from "./markets";

const SESSION = "veyra_session", ATTEMPT = "veyra_attempt";
const safe = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" } as const;

export const sessionToken = async () => (await cookies()).get(SESSION)?.value;
export async function startSession(token: string, keep = true) {
  const jar = await cookies(), maxAge = keep ? SESSION_DAYS * 86_400 : undefined; // without an age, closing the browser signs out
  jar.set(SESSION, token, { ...safe, maxAge });
  jar.set(SIGNED_IN, "1", { ...safe, httpOnly: false, maxAge }); // says only "ask the server who this is"
  jar.delete(ATTEMPT);
}
export async function clearSession() { const jar = await cookies(); jar.delete(SESSION); jar.delete(SIGNED_IN); }

export const attemptToken = async () => (await cookies()).get(ATTEMPT)?.value;
export const startAttempt = async (token: string, minutes: number) => { (await cookies()).set(ATTEMPT, token, { ...safe, maxAge: minutes * 60 }); };

/** Who is signed in, or null. Visitors without the cookie never wake the database. */
export async function currentCustomer(): Promise<Customer | null> {
  const token = await sessionToken();
  return token ? whoIs(await getDb(), token) : null;
}
