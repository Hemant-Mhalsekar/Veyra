import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createLocalDb } from "@/db/local";
import { createOrder, findOrder, payOrder, type NewOrder } from "@/db/orders";
import * as schema from "@/db/schema";
import { seed } from "@/db/seed";
import type { Db } from "@/db/types";
import { queryCatalogue } from "@/lib/catalogue-query";
import type { CartLine } from "@/lib/cart-logic";

const { orders, orderItems, stockBatches, stockHolds, stockMovements, variants } = schema;
// Set TEST_DATABASE_URL to an EMPTY throwaway Postgres to also race real connections against each other.
const url = process.env.TEST_DATABASE_URL, pool = url ? new Pool({ connectionString: url, max: 12 }) : null;
let db: Db, n = 0;

beforeEach(async () => {
  if (!pool) { db = await createLocalDb(); return; }
  await pool.query("drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public");
  db = drizzle(pool, { schema });
  await migrate(drizzle(pool, { schema }), { migrationsFolder: "drizzle" });
  await seed(db);
});
afterAll(() => pool?.end());

const buy = async (bag: CartLine[], more: Partial<NewOrder> = {}): Promise<NewOrder> => {
  const items = await queryCatalogue(db), subtotal = bag.reduce((t, l) => t + (items.find((i) => i.sku === l.sku)?.price.kw ?? 0) * l.quantity, 0);
  n++;
  return { requestId: `r${n}`, market: "kw", bag, total: subtotal + (subtotal >= 10000 ? 0 : 1000), ...more,
    form: { name: "Noura", phone: String(51000000 + n), email: `N${n}@example.com`, area: "Salmiya", block: "4", street: "12", building: "7", ...more.form } };
};
const mango = (quantity: number) => [{ sku: "VEY-MANGO-40", quantity }];
const placed = async (input: NewOrder) => { const r = await createOrder(db, input); if (!("order" in r)) throw new Error(r.problem); return r.order; };
const shelf = async (sku: string) => (await db.select({ lot: stockBatches.lot, onHand: stockBatches.onHand }).from(stockBatches)
  .innerJoin(variants, eq(stockBatches.variantId, variants.id)).where(sql`${variants.sku} = ${sku} and ${stockBatches.lot} like 'KWI%'`).orderBy(stockBatches.lot)).map((b) => b.onHand);
const stock = (sku: string, lot: string, onHand: number) => db.execute(sql`update stock_batches b set on_hand = ${onHand} from variants v where v.id = b.variant_id and v.sku = ${sku} and b.lot = ${lot}`);

describe("real orders", () => {
  it("keeps the customer, the address and the lines", async () => {
    const order = await placed(await buy(mango(2)));
    expect(order).toMatchObject({ subtotal: 4500, delivery: 1000, total: 5500, address: "Salmiya, Block 4, Street 12, 7" });
    const [row] = await db.select().from(orders);
    expect(row).toMatchObject({ number: order.number, status: "awaiting_payment", email: `n${n}@example.com`, addressFields: { area: "Salmiya", block: "4", street: "12", building: "7" } });
    expect(row.holdUntil.getTime() - row.createdAt.getTime()).toBe(15 * 60_000);
    expect(await db.select().from(orderItems)).toHaveLength(1);
    expect(await shelf("VEY-MANGO-40")).toEqual([48, 72]); // held, not sold
  });

  it("sells the pouches that expire first, and writes down why stock changed", async () => {
    await stock("VEY-MANGO-40", "KWI-A", 3);
    const order = await placed(await buy(mango(5)));
    expect(await payOrder(db, order.number, "demo")).toBe("paid");
    expect(await shelf("VEY-MANGO-40")).toEqual([0, 70]);
    expect((await db.select().from(stockMovements).where(eq(stockMovements.note, order.number))).map((m) => m.change).sort()).toEqual([-2, -3]);
    expect(await db.select().from(stockHolds)).toEqual([]);
    expect(await payOrder(db, order.number, "demo")).toBe("already"); // told twice, sold once
    expect(await shelf("VEY-MANGO-40")).toEqual([0, 70]);
  });

  it("takes a bundle as the pouches inside it, together with single pouches", async () => {
    await stock("VEY-MANGO-40", "KWI-A", 0); await stock("VEY-MANGO-40", "KWI-B", 3);
    const bag = [{ sku: "VEY-FAMILY-5", quantity: 2 }, ...mango(1)];
    const order = await placed(await buy(bag));
    await payOrder(db, order.number, "demo");
    expect(await shelf("VEY-MANGO-40")).toEqual([0, 0]);
    expect((await shelf("VEY-KIWI-20"))[0]).toBe(34);
    expect(await createOrder(db, await buy([{ sku: "VEY-FAMILY-5", quantity: 1 }]))).toMatchObject({ problem: "short", left: 0 });
  });

  it("holds the last pouches for 15 minutes, then frees them", async () => {
    await stock("VEY-MANGO-40", "KWI-A", 2); await stock("VEY-MANGO-40", "KWI-B", 0);
    const slow = await placed(await buy(mango(2)));
    expect(await createOrder(db, await buy(mango(1)))).toEqual({ problem: "short", name: "Freeze-Dried Mango", left: 0 });
    expect(await db.select().from(orders)).toHaveLength(1); // a refused order leaves nothing behind
    await db.update(orders).set({ holdUntil: new Date(Date.now() - 1000) }).where(eq(orders.number, slow.number));
    const quick = await placed(await buy(mango(1)));
    expect(await payOrder(db, quick.number, "demo")).toBe("paid");
    expect(await payOrder(db, slow.number, "demo")).toBe("short"); // paid too late, and only one is left
    expect(await shelf("VEY-MANGO-40")).toEqual([1, 0]);
  });

  it("never sells expired stock or the other country's stock", async () => {
    await db.execute(sql`update stock_batches set expires_on = current_date where lot like 'KWI%'`);
    expect(await createOrder(db, await buy(mango(1)))).toMatchObject({ problem: "short", left: 0 });
  });

  it("makes one order from a repeated request", async () => {
    const input = await buy(mango(1)), [a, b] = [await placed(input), await placed(input)];
    expect(b.number).toBe(a.number);
    expect(await db.select().from(orders)).toHaveLength(1);
  });

  it("refuses an old price, a product we don't sell and too many orders", async () => {
    expect(await createOrder(db, { ...(await buy(mango(1))), total: 1 })).toEqual({ problem: "price" });
    expect(await createOrder(db, await buy([{ sku: "VEY-MANGO-12", quantity: 1 }]))).toEqual({ problem: "gone" });
    const form = { email: "same@example.com" };
    for (let i = 0; i < 5; i++) await placed(await buy(mango(1), { form }));
    expect(await createOrder(db, await buy(mango(1), { form: { email: "SAME@example.com" } }))).toEqual({ problem: "busy" });
  });

  it("shows an order only to someone who knows its number and its email", async () => {
    const order = await placed(await buy(mango(1))), email = `n${n}@EXAMPLE.com`;
    expect(await findOrder(db, order.number, email)).toBeNull(); // not paid yet
    await payOrder(db, order.number, "demo");
    expect(await findOrder(db, order.number, email)).toMatchObject({ number: order.number, total: 3250 });
    expect(await findOrder(db, order.number, "someone@example.com")).toBeNull();
  });

  it.runIf(url)("lets only as many people buy as there are pouches", async () => {
    await stock("VEY-MANGO-40", "KWI-A", 2); await stock("VEY-MANGO-40", "KWI-B", 1);
    const inputs = [];
    for (let i = 0; i < 12; i++) inputs.push(await buy(i % 2 ? mango(1) : [{ sku: "VEY-FAMILY-5", quantity: 1 }]));
    const results = await Promise.all(inputs.map(async (i) => { const r = await createOrder(db, i); return "order" in r ? payOrder(db, r.order.number, "demo") : r.problem; }));
    expect(results.filter((r) => r === "paid")).toHaveLength(3);
    expect(results.filter((r) => r === "short")).toHaveLength(9);
    expect(await shelf("VEY-MANGO-40")).toEqual([0, 0]);
    const twin = await buy([{ sku: "VEY-KIWI-20", quantity: 1 }]), same = await Promise.all(Array.from({ length: 6 }, () => placed(twin)));
    expect(new Set(same.map((o) => o.number)).size).toBe(1);
    expect((await Promise.all(Array.from({ length: 6 }, () => payOrder(db, same[0].number, "demo")))).filter((r) => r === "paid")).toHaveLength(1);
  });
});
