import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { emailOn, sendOrderMail } from "@/lib/email";
import { orderEvents, orderItems, orders, payments } from "./schema";
import type { Db } from "./types";

/** Order emails per day, for the whole shop and per address. Brevo's free plan allows 300 a day, and sign-in codes need their share. */
export const MAIL_LIMITS = { shop: 100, person: 8 }, MAIL_TRIES = 3;
const TOLD = ["paid", "on_the_way", "delivered", "cancelled"] as const;

/**
 * Emails customers about steps they have not heard of yet. Safe to call at any time and from several places: each step is
 * claimed first, so it is sent once. One that fails is tried again the next time anything happens in the shop.
 */
export async function mailCustomers(db: Db) {
  if (!emailOn()) return;
  const due = db.select({ id: orderEvents.id }).from(orderEvents)
    .where(and(isNull(orderEvents.mailedAt), inArray(orderEvents.status, [...TOLD]), lt(orderEvents.mailTries, MAIL_TRIES), gt(orderEvents.createdAt, sql`now() - interval '1 day'`)))
    .orderBy(asc(orderEvents.id)).limit(10).for("update", { skipLocked: true });
  const mine = await db.update(orderEvents).set({ mailedAt: sql`now()`, mailTries: sql`${orderEvents.mailTries} + 1` }).where(inArray(orderEvents.id, due)).returning();
  for (const e of mine.sort((a, b) => a.id - b.id)) {
    const [o] = await db.select().from(orders).where(eq(orders.id, e.orderId));
    // example.com belongs to nobody: sample customers and tests use it.
    if (!o?.email || /@example\.(com|org|net)$/i.test(o.email)) continue;
    const [sent] = await db.select({ shop: sql<number>`count(*)::int`, person: sql<number>`(count(*) filter (where lower(${orders.email}) = ${o.email.toLowerCase()}))::int` })
      .from(orderEvents).innerJoin(orders, eq(orderEvents.orderId, orders.id)).where(and(isNotNull(orderEvents.mailedAt), gt(orderEvents.mailedAt, sql`now() - interval '1 day'`), inArray(orderEvents.status, [...TOLD])));
    if (sent.shop > MAIL_LIMITS.shop || sent.person > MAIL_LIMITS.person) { console.warn("Too many order emails today, skipped one"); continue; }
    try {
      const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.id)), [pay] = await db.select({ id: payments.id }).from(payments).where(eq(payments.orderId, o.id));
      await sendOrderMail(o.email, e.status as (typeof TOLD)[number], { ...o, lines, refund: Boolean(pay) });
    } catch (error) {
      console.error("Order email failed", o.number, e.status, error);
      await db.update(orderEvents).set({ mailedAt: null }).where(eq(orderEvents.id, e.id));
    }
  }
}
