import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gt, lt, notInArray, sql } from "drizzle-orm";
import type { Market } from "@/lib/markets";
import { ADDRESS, type Me } from "@/lib/order";
import { listOrders } from "./orders";
import { addresses, customers, loginCodes, sessions } from "./schema";
import type { Db } from "./types";

export const CODE_MINUTES = 10, SESSION_DAYS = 30, MAX_TRIES = 5;
/** Codes sent per email in 15 minutes and per day, per connection per hour, and for the whole shop per day (Brevo's free plan allows 300). */
export const LIMITS = { email15: 3, emailDay: 8, fromHour: 12, shopDay: 250 };

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const token = () => randomBytes(32).toString("base64url");
export const tidyEmail = (email: string) => email.trim().toLowerCase();

/** Makes a code, unless too many were asked for. The code is returned once, to be emailed, and only its fingerprint is saved. */
export async function makeCode(db: Db, typed: string, from: string): Promise<{ code: string; attempt: string } | null> {
  const email = tidyEmail(typed), who = hash(from).slice(0, 24);
  await db.delete(loginCodes).where(lt(loginCodes.createdAt, sql`now() - interval '1 day'`));
  await db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
  const [n] = await db.select({
    shop: sql<number>`count(*)::int`,
    day: sql<number>`(count(*) filter (where ${loginCodes.email} = ${email}))::int`,
    quarter: sql<number>`(count(*) filter (where ${loginCodes.email} = ${email} and ${loginCodes.createdAt} > now() - interval '15 minutes'))::int`,
    from: sql<number>`(count(*) filter (where ${loginCodes.from} = ${who} and ${loginCodes.createdAt} > now() - interval '1 hour'))::int`,
  }).from(loginCodes);
  if (n.shop >= LIMITS.shopDay || n.day >= LIMITS.emailDay || n.quarter >= LIMITS.email15 || n.from >= LIMITS.fromHour) return null;
  const code = String(randomInt(1_000_000)).padStart(6, "0"), attempt = token();
  await db.insert(loginCodes).values({ tryHash: hash(attempt), email, codeHash: hash(`${attempt}.${code}`), from: who, expiresAt: sql`now() + make_interval(mins => ${CODE_MINUTES})` });
  return { code, attempt };
}

/** Checks a code. Every guess is counted before it is compared, so guessing in parallel does not help. */
export async function useCode(db: Db, attempt: string, code: string): Promise<{ session: string } | "wrong" | "expired"> {
  const [row] = await db.update(loginCodes).set({ tries: sql`${loginCodes.tries} + 1` })
    .where(and(eq(loginCodes.tryHash, hash(attempt)), eq(loginCodes.used, false), lt(loginCodes.tries, MAX_TRIES), gt(loginCodes.expiresAt, sql`now()`))).returning();
  if (!row) return "expired";
  if (row.codeHash !== hash(`${attempt}.${code}`)) return row.tries >= MAX_TRIES ? "expired" : "wrong";
  return db.transaction(async (tx) => {
    const [mine] = await tx.update(loginCodes).set({ used: true }).where(and(eq(loginCodes.tryHash, row.tryHash), eq(loginCodes.used, false))).returning({ email: loginCodes.email });
    if (!mine) return "expired" as const;
    await tx.insert(customers).values({ email: mine.email }).onConflictDoNothing();
    const [{ id }] = await tx.select({ id: customers.id }).from(customers).where(eq(customers.email, mine.email)), session = token();
    await tx.insert(sessions).values({ tokenHash: hash(session), customerId: id, expiresAt: sql`now() + make_interval(days => ${SESSION_DAYS})` });
    // Ten devices are plenty. The oldest sign-ins make room.
    const keep = tx.select({ t: sessions.tokenHash }).from(sessions).where(eq(sessions.customerId, id)).orderBy(desc(sessions.expiresAt)).limit(10);
    await tx.delete(sessions).where(and(eq(sessions.customerId, id), notInArray(sessions.tokenHash, keep)));
    return { session };
  });
}

export async function whoIs(db: Db, session: string) {
  const [row] = await db.select({ id: customers.id, email: customers.email, name: customers.name }).from(sessions)
    .innerJoin(customers, eq(sessions.customerId, customers.id)).where(and(eq(sessions.tokenHash, hash(session)), gt(sessions.expiresAt, sql`now()`)));
  return row ?? null;
}
export type Customer = NonNullable<Awaited<ReturnType<typeof whoIs>>>;

export async function readMe(db: Db, who: Customer): Promise<Me> {
  const saved = await db.select().from(addresses).where(eq(addresses.customerId, who.id));
  return { email: who.email, name: who.name, saved: Object.fromEntries(saved.map((a) => [a.market, { ...a.fields, phone: a.phone }])), orders: await listOrders(db, who.email) };
}

/** `form` has already been checked. Only the fields this country uses are kept. */
export async function saveDetails(db: Db, id: number, market: Market, form: Record<string, string | undefined>) {
  const fields = Object.fromEntries(ADDRESS[market].flatMap((f) => (form[f.name] ? [[f.name, form[f.name]!]] : []))), phone = form.phone ?? "";
  await db.transaction(async (tx) => {
    await tx.update(customers).set({ name: form.name ?? "" }).where(eq(customers.id, id));
    await tx.insert(addresses).values({ customerId: id, market, phone, fields }).onConflictDoUpdate({ target: [addresses.customerId, addresses.market], set: { phone, fields, updatedAt: sql`now()` } });
  });
}

export const endSession = (db: Db, session: string) => db.delete(sessions).where(eq(sessions.tokenHash, hash(session)));
/** Takes the saved details and every sign-in with it. Orders stay, because the shop needs them. */
export const forget = (db: Db, id: number) => db.delete(customers).where(eq(customers.id, id));
