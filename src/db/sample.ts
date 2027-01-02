import { and, eq, inArray, like, sql } from "drizzle-orm";
import { priceCart } from "@/lib/cart-logic";
import { queryCatalogue } from "@/lib/catalogue-query";
import type { Market } from "@/lib/markets";
import type { OrderStatus } from "@/lib/order";
import { deliveryFee } from "@/lib/order";
import { createOrder, payOrder } from "./orders";
import { addresses, customers, orderEvents, orders, stockBatches, stockMovements } from "./schema";
import type { Db } from "./types";

/** People who don't exist. example.com belongs to nobody, the phone numbers can't be called, and nobody can sign in as them. */
type Person = { name: string; market: Market; address: Record<string, string> };
const kw = (name: string, area: string, block: string, street: string, building: string): Person => ({ name, market: "kw", address: { area, block, street, building } });
const india = (name: string, line: string, city: string, state: string, pin: string): Person => ({ name, market: "in", address: { line, city, state, pin } });
export const PEOPLE: Person[] = [
  india("Asha Gupta", "Sample House 1, Lake Road", "Pune", "Maharashtra", "411001"), india("Vikas Pandit", "Sample House 2, Hill View", "Mumbai", "Maharashtra", "400001"),
  india("Priya Nair", "Sample House 3, Garden Lane", "Kochi", "Kerala", "682001"), india("Rohan Deshmukh", "Sample House 4, Station Road", "Nagpur", "Maharashtra", "440001"),
  india("Sneha Kulkarni", "Sample House 5, Temple Street", "Bengaluru", "Karnataka", "560001"), india("Arjun Mehta", "Sample House 6, Ring Road", "Ahmedabad", "Gujarat", "380001"),
  kw("Noor Al-Mutairi", "Salmiya", "1", "10", "Sample 1"), kw("Yousef Al-Rashid", "Hawally", "2", "20", "Sample 2"), kw("Maryam Hassan", "Jabriya", "3", "30", "Sample 3"), kw("Khalid Al-Enezi", "Mishref", "4", "40", "Sample 4"),
];
export const sampleEmail = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
const MAILS = PEOPLE.map((p) => sampleEmail(p.name));

const SKU = { mango: "VEY-MANGO-40", apple: "VEY-APPLE-50", kiwi: "VEY-KIWI-20", pine: "VEY-PINEAPPLE-50", banana: "VEY-BANANA-50", mixed: "VEY-MIXED-50", family: "VEY-FAMILY-5", trial: "VEY-TRIAL-5" };
/** Who, how many days ago, where the order is now, and what was in it. */
const ORDERS: [number, number, OrderStatus, Partial<Record<keyof typeof SKU, number>>][] = [
  [0, 27, "delivered", { mango: 2, kiwi: 1 }], [6, 26, "delivered", { trial: 1 }], [1, 24, "delivered", { family: 1 }], [7, 22, "delivered", { mango: 1, pine: 2 }], [2, 21, "delivered", { trial: 1 }],
  [3, 19, "delivered", { apple: 3 }], [8, 18, "delivered", { family: 1, mixed: 1 }], [4, 16, "delivered", { mixed: 2, banana: 1 }], [0, 13, "delivered", { family: 1 }], [9, 13, "cancelled", { banana: 2 }],
  [5, 12, "delivered", { mango: 2, apple: 1 }], [6, 11, "delivered", { kiwi: 2, mango: 2 }], [2, 10, "delivered", { family: 1, mango: 1 }], [1, 9, "delivered", { pine: 2 }], [8, 7, "delivered", { mango: 3 }],
  [4, 6, "delivered", { trial: 1, mixed: 1 }], [9, 5, "on_the_way", { family: 1 }], [3, 4, "on_the_way", { kiwi: 2, banana: 2 }], [7, 3, "on_the_way", { mixed: 2 }], [5, 2, "packed", { family: 1, pine: 1 }],
  [0, 2, "packed", { mango: 3 }], [6, 1, "packed", { apple: 2, mango: 1 }], [1, 1, "paid", { mixed: 1, kiwi: 1 }], [9, 0, "paid", { mango: 2 }], [2, 0, "paid", { trial: 2 }],
];
const PATH: OrderStatus[] = ["paid", "packed", "on_the_way", "delivered"], HOURS = [0, 5, 22, 70];

/** Goes through the same code as a real order, then moves the dates back. Running it twice adds nothing twice. */
export async function addSamples(db: Db) {
  for (const p of PEOPLE) {
    const email = sampleEmail(p.name);
    await db.insert(customers).values({ email, name: p.name, createdAt: sql`now() - interval '28 days'` }).onConflictDoNothing();
    const [{ id }] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email));
    await db.insert(addresses).values({ customerId: id, market: p.market, phone: "0000000000", fields: p.address }).onConflictDoNothing();
  }
  const items = await queryCatalogue(db);
  let added = 0;
  for (const [n, [who, days, status, wanted]] of ORDERS.entries()) {
    const p = PEOPLE[who], bag = Object.entries(wanted).map(([k, quantity]) => ({ sku: SKU[k as keyof typeof SKU], quantity: quantity! })).filter((l) => items.some((i) => i.sku === l.sku)), requestId = `sample-${n}`;
    const [known] = await db.select({ id: orders.id }).from(orders).where(eq(orders.requestId, requestId));
    if (known || !bag.length) continue;
    const { subtotal } = priceCart(bag, items, p.market);
    // A phone number of its own for each order keeps the "5 orders an hour" rule out of the way.
    const made = await createOrder(db, { requestId, market: p.market, bag, total: subtotal + deliveryFee(subtotal, p.market), form: { name: p.name, email: sampleEmail(p.name), phone: `00000${String(n).padStart(5, "0")}`, ...p.address } });
    if ("problem" in made) { console.warn(`Sample order ${n + 1} skipped: ${made.problem}`); continue; }
    await payOrder(db, made.order.number, "sample");
    const hours = days * 24 + 2 + (n % 5), at = (after: number) => sql`now() - make_interval(hours => ${Math.max(hours - after, 0)}, mins => ${7 * (n % 8) + 3})`;
    const [{ id }] = await db.select({ id: orders.id }).from(orders).where(eq(orders.number, made.order.number));
    const steps = status === "cancelled" ? (["paid", "cancelled"] as const) : PATH.slice(0, PATH.indexOf(status) + 1);
    await db.delete(orderEvents).where(eq(orderEvents.orderId, id));
    for (const [i, s] of steps.entries()) await db.insert(orderEvents).values({ orderId: id, status: s, createdAt: at(HOURS[i]), mailedAt: at(HOURS[i]) });
    await db.update(orders).set({ status, createdAt: at(0), paidAt: at(0), phone: "0000000000", ...(steps.length > 2 && { courier: p.market === "kw" ? "Sample Courier" : "Sample Post", trackingCode: `SAMPLE-${1000 + n}` }) }).where(eq(orders.id, id));
    await db.update(stockMovements).set({ createdAt: at(0) }).where(eq(stockMovements.note, made.order.number));
    if (status === "cancelled") await putBack(db, made.order.number);
    added++;
  }
  return added;
}

/** Undoes what an order took from the shelf, as if it had never happened. */
async function putBack(db: Db, number: string) {
  const moves = await db.select().from(stockMovements).where(and(eq(stockMovements.note, number), inArray(stockMovements.reason, ["sold", "returned"])));
  for (const m of moves) await db.update(stockBatches).set({ onHand: sql`${stockBatches.onHand} - ${m.change}` }).where(eq(stockBatches.id, m.batchId));
  await db.delete(stockMovements).where(inArray(stockMovements.id, moves.map((m) => m.id).concat(0)));
}

/** Takes out the sample people and orders, and nothing else. */
export async function removeSamples(db: Db) {
  const rows = await db.select({ id: orders.id, number: orders.number }).from(orders).where(and(eq(orders.paidWith, "sample"), like(orders.requestId, "sample-%")));
  for (const o of rows) await db.transaction(async (tx) => { await putBack(tx, o.number); await tx.delete(orders).where(eq(orders.id, o.id)); });
  await db.delete(customers).where(inArray(customers.email, MAILS));
  return rows.length;
}
