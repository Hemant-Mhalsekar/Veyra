import { and, asc, desc, eq, sql } from "drizzle-orm";
import { adminLog, customers, orderItems, orders, products, reviews } from "./schema";
import type { Customer } from "./customers";
import type { Db } from "./types";

export type PublicReview = { id: number; slug: string; product: string; name: string; stars: number; body: string; at: number };

/** "Asha Gupta" becomes "Asha G.", so a public review never gives a full name away. */
export const publicName = (name: string) => { const [first, ...rest] = name.trim().split(/\s+/), last = rest.at(-1); return first ? `${first}${last ? ` ${[...last][0].toUpperCase()}.` : ""}` : "A customer"; };

/** Everything the owner has approved, newest first. */
export async function readShown(db: Db): Promise<PublicReview[]> {
  const rows = await db.select({ id: reviews.id, slug: products.slug, product: products.shortName, name: reviews.name, stars: reviews.stars, body: reviews.body, at: reviews.createdAt })
    .from(reviews).innerJoin(products, eq(reviews.productId, products.id)).where(and(eq(reviews.status, "shown"), eq(products.active, true))).orderBy(desc(reviews.id)).limit(500);
  return rows.map((r) => ({ ...r, at: r.at.getTime() }));
}

/** Only for something this customer bought and received. */
export async function addReview(db: Db, who: Customer, r: { number: string; slug: string; stars: number; body: string }): Promise<"ok" | "no" | "twice"> {
  const [found] = await db.select({ orderId: orders.id, productId: products.id, name: orders.name }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).innerJoin(products, eq(products.slug, orderItems.slug))
    .where(and(eq(orders.number, r.number), eq(orders.status, "delivered"), sql`lower(${orders.email}) = ${who.email}`, eq(products.slug, r.slug)));
  if (!found) return "no";
  const made = await db.insert(reviews).values({ productId: found.productId, orderId: found.orderId, customerId: who.id, name: publicName(who.name || found.name), stars: r.stars, body: r.body }).onConflictDoNothing().returning({ id: reviews.id });
  return made.length ? "ok" : "twice";
}
/** "VY-ABC123/mango" for everything this customer has already reviewed. */
export async function reviewedBy(db: Db, customerId: number) {
  const rows = await db.select({ number: orders.number, slug: products.slug }).from(reviews).innerJoin(orders, eq(reviews.orderId, orders.id)).innerJoin(products, eq(reviews.productId, products.id)).where(eq(reviews.customerId, customerId));
  return rows.map((r) => `${r.number}/${r.slug}`);
}

/* For the dashboard */
export const readReviews = (db: Db) => db.select({ id: reviews.id, name: reviews.name, stars: reviews.stars, body: reviews.body, status: reviews.status, at: reviews.createdAt, product: products.name, number: orders.number, email: customers.email })
  .from(reviews).innerJoin(products, eq(reviews.productId, products.id)).innerJoin(orders, eq(reviews.orderId, orders.id)).innerJoin(customers, eq(reviews.customerId, customers.id)).orderBy(asc(reviews.status), desc(reviews.id)).limit(300);
export async function judgeReview(db: Db, id: number, status: "shown" | "hidden") {
  return db.transaction(async (tx) => {
    const [r] = await tx.update(reviews).set({ status }).where(eq(reviews.id, id)).returning();
    if (!r) return "missing" as const;
    await tx.insert(adminLog).values({ what: `Review by ${r.name}: ${status}` });
    return "ok" as const;
  });
}
