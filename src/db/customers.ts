import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gt, isNull, lt, ne, notInArray, sql } from "drizzle-orm";
import type { Market } from "@/lib/markets";
import { ADDRESS, type Me } from "@/lib/order";
import { checkPassword, hashPassword } from "@/lib/password";
import { listOrders } from "./orders";
import { reviewedBy } from "./reviews";
import { addresses, customers, loginCodes, sessions, signInTries } from "./schema";
import type { Db } from "./types";

export const CODE_MINUTES = 10, SESSION_DAYS = 30, ADMIN_HOURS = 12, MAX_TRIES = 5;
/** Codes sent per email in 15 minutes and per day, per connection per hour, and for the whole shop per day (Brevo's free plan allows 300, and order emails need some). Then wrong passwords per email and per connection. */
export const LIMITS = { email15: 3, emailDay: 8, fromHour: 12, shopDay: 180, wrong15: 8, wrongFromHour: 40 };

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const token = () => randomBytes(32).toString("base64url");
const fingerprint = (from: string) => hash(from).slice(0, 24);
export const tidyEmail = (email: string) => email.trim().toLowerCase();

type Waiting = { purpose: "signup"; name: string; passwordHash: string } | { purpose: "reset" } | { purpose: "admin" };
export type Made = { code: string; attempt: string; /** False when no code should go out for this email. */ send: boolean };

/**
 * Makes a code, unless too many were asked for. It is returned once, to be emailed, and only its fingerprint is saved.
 * Signing up with a known email, or resetting an unknown one, looks the same from outside but makes a code that opens nothing.
 */
export async function makeCode(db: Db, typed: string, from: string, waiting: Waiting): Promise<Made | null> {
  const email = tidyEmail(typed), who = fingerprint(from);
  await db.delete(loginCodes).where(lt(loginCodes.createdAt, sql`now() - interval '1 day'`));
  await db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
  const [n] = await db.select({
    shop: sql<number>`count(*)::int`,
    day: sql<number>`(count(*) filter (where ${loginCodes.email} = ${email}))::int`,
    quarter: sql<number>`(count(*) filter (where ${loginCodes.email} = ${email} and ${loginCodes.createdAt} > now() - interval '15 minutes'))::int`,
    from: sql<number>`(count(*) filter (where ${loginCodes.from} = ${who} and ${loginCodes.createdAt} > now() - interval '1 hour'))::int`,
  }).from(loginCodes);
  if (n.shop >= LIMITS.shopDay || n.day >= LIMITS.emailDay || n.quarter >= LIMITS.email15 || n.from >= LIMITS.fromHour) return null;
  const [known] = await db.select({ passwordHash: customers.passwordHash }).from(customers).where(eq(customers.email, email));
  const send = waiting.purpose === "signup" ? !known?.passwordHash : Boolean(known);
  const code = String(randomInt(1_000_000)).padStart(6, "0"), attempt = token();
  await db.insert(loginCodes).values({
    tryHash: hash(attempt), email, codeHash: hash(`${attempt}.${code}`), from: who, expiresAt: sql`now() + make_interval(mins => ${CODE_MINUTES})`,
    ...(send ? waiting : { purpose: "nothing" as const }),
  });
  return { code, attempt, send };
}

async function openSession(tx: Db, id: number, days: number, admin = false) {
  const session = token();
  await tx.insert(sessions).values({ tokenHash: hash(session), customerId: id, admin, expiresAt: sql`now() + make_interval(hours => ${days * 24})` });
  // Ten devices are plenty. The oldest sign-ins make room.
  const keep = tx.select({ t: sessions.tokenHash }).from(sessions).where(eq(sessions.customerId, id)).orderBy(desc(sessions.expiresAt)).limit(10);
  await tx.delete(sessions).where(and(eq(sessions.customerId, id), notInArray(sessions.tokenHash, keep)));
  return session;
}

/** Checks a code and finishes what it was for. Every guess is counted before it is compared, so guessing in parallel does not help. */
export async function finishCode(db: Db, attempt: string, code: string, purpose: "signup" | "reset", newPassword?: string): Promise<{ session: string } | "wrong" | "expired"> {
  const [row] = await db.update(loginCodes).set({ tries: sql`${loginCodes.tries} + 1` })
    .where(and(eq(loginCodes.tryHash, hash(attempt)), eq(loginCodes.used, false), lt(loginCodes.tries, MAX_TRIES), gt(loginCodes.expiresAt, sql`now()`))).returning();
  if (!row) return "expired";
  if (row.purpose !== purpose || row.codeHash !== hash(`${attempt}.${code}`)) return row.tries >= MAX_TRIES ? "expired" : "wrong";
  const passwordHash = purpose === "signup" ? row.passwordHash : newPassword ? await hashPassword(newPassword) : null;
  if (!passwordHash) return "expired";
  return db.transaction(async (tx) => {
    const [mine] = await tx.update(loginCodes).set({ used: true }).where(and(eq(loginCodes.tryHash, row.tryHash), eq(loginCodes.used, false))).returning({ email: loginCodes.email });
    if (!mine) return "expired" as const;
    const [account] = purpose === "signup"
      ? await tx.insert(customers).values({ email: mine.email, name: row.name ?? "", passwordHash })
        .onConflictDoUpdate({ target: customers.email, set: { name: row.name ?? "", passwordHash }, setWhere: isNull(customers.passwordHash) }).returning({ id: customers.id })
      : await tx.update(customers).set({ passwordHash }).where(eq(customers.email, mine.email)).returning({ id: customers.id });
    if (!account) return "expired" as const;
    await tx.delete(sessions).where(eq(sessions.customerId, account.id)); // a new password signs out every other device
    await tx.delete(signInTries).where(eq(signInTries.email, mine.email));
    return { session: await openSession(tx, account.id, SESSION_DAYS) };
  });
}

/** Second half of opening the dashboard: the password was right, and now the emailed code is too. */
export async function finishAdmin(db: Db, attempt: string, code: string): Promise<{ session: string } | "wrong" | "expired"> {
  const [row] = await db.update(loginCodes).set({ tries: sql`${loginCodes.tries} + 1` })
    .where(and(eq(loginCodes.tryHash, hash(attempt)), eq(loginCodes.purpose, "admin"), eq(loginCodes.used, false), lt(loginCodes.tries, MAX_TRIES), gt(loginCodes.expiresAt, sql`now()`))).returning();
  if (!row) return "expired";
  if (row.codeHash !== hash(`${attempt}.${code}`)) return row.tries >= MAX_TRIES ? "expired" : "wrong";
  const [mine] = await db.update(loginCodes).set({ used: true }).where(and(eq(loginCodes.tryHash, row.tryHash), eq(loginCodes.used, false))).returning({ email: loginCodes.email });
  const [who] = mine ? await db.select({ id: customers.id }).from(customers).where(eq(customers.email, mine.email)) : [];
  return who ? { session: await openSession(db, who.id, ADMIN_HOURS / 24, true) } : "expired";
}

/** Compared when the email is unknown, so that takes just as long as a wrong password. */
let decoy: Promise<string> | null = null;

/** The guess is written down before the password is compared, and removed again if it was right. */
async function guess(db: Db, email: string, from: string, check: () => Promise<boolean>): Promise<"right" | "wrong" | "slow"> {
  const who = fingerprint(from);
  await db.delete(signInTries).where(lt(signInTries.createdAt, sql`now() - interval '1 day'`));
  const [mine] = await db.insert(signInTries).values({ email, from: who }).returning({ id: signInTries.id });
  const [n] = await db.select({
    email: sql<number>`(count(*) filter (where ${signInTries.email} = ${email} and ${signInTries.createdAt} > now() - interval '15 minutes'))::int`,
    from: sql<number>`(count(*) filter (where ${signInTries.from} = ${who} and ${signInTries.createdAt} > now() - interval '1 hour'))::int`,
  }).from(signInTries);
  const forget = () => db.delete(signInTries).where(eq(signInTries.id, mine.id));
  if (n.email > LIMITS.wrong15 || n.from > LIMITS.wrongFromHour) { await forget(); return "slow"; }
  if (!(await check())) return "wrong";
  await forget();
  return "right";
}

/** Checks an email and password without signing in. */
export async function checkSignIn(db: Db, typed: string, password: string, from: string): Promise<{ id: number } | "wrong" | "slow"> {
  const email = tidyEmail(typed);
  const [who] = await db.select({ id: customers.id, passwordHash: customers.passwordHash }).from(customers).where(eq(customers.email, email));
  const answer = await guess(db, email, from, async () => (await checkPassword(password, who?.passwordHash ?? await (decoy ??= hashPassword(token())))) && Boolean(who?.passwordHash));
  if (answer !== "right") return answer;
  return { id: who.id };
}
export async function signIn(db: Db, typed: string, password: string, from: string, keep: boolean): Promise<{ session: string } | "wrong" | "slow"> {
  const who = await checkSignIn(db, typed, password, from);
  return typeof who === "string" ? who : { session: await openSession(db, who.id, keep ? SESSION_DAYS : 1) };
}

/** Someone holding an unlocked phone is signed in too, so changing the password or deleting the account asks for the password again. */
export async function confirmPassword(db: Db, who: Customer, password: string, from: string) {
  const [row] = await db.select({ passwordHash: customers.passwordHash }).from(customers).where(eq(customers.id, who.id));
  return guess(db, who.email, from, async () => Boolean(row?.passwordHash) && checkPassword(password, row.passwordHash!));
}
/** Keeps this device signed in and signs out all others. */
export async function changePassword(db: Db, id: number, session: string, password: string) {
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.update(customers).set({ passwordHash }).where(eq(customers.id, id));
    await tx.delete(sessions).where(and(eq(sessions.customerId, id), ne(sessions.tokenHash, hash(session))));
  });
}

export async function whoIs(db: Db, session: string, admin = false) {
  const [row] = await db.select({ id: customers.id, email: customers.email, name: customers.name }).from(sessions)
    .innerJoin(customers, eq(sessions.customerId, customers.id)).where(and(eq(sessions.tokenHash, hash(session)), eq(sessions.admin, admin), gt(sessions.expiresAt, sql`now()`)));
  return row ?? null;
}
export type Customer = NonNullable<Awaited<ReturnType<typeof whoIs>>>;

export async function readMe(db: Db, who: Customer): Promise<Me> {
  const saved = await db.select().from(addresses).where(eq(addresses.customerId, who.id));
  return { email: who.email, name: who.name, saved: Object.fromEntries(saved.map((a) => [a.market, { ...a.fields, phone: a.phone }])), orders: await listOrders(db, who.email), reviewed: await reviewedBy(db, who.id) };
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
