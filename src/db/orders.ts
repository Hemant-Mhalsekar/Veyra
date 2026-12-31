import { and, asc, desc, eq, gt, inArray, isNotNull, ne, or, sql, type SQL } from "drizzle-orm";
import { priceCart, type CartLine } from "@/lib/cart-logic";
import { queryCatalogue } from "@/lib/catalogue-query";
import type { Market } from "@/lib/markets";
import { ADDRESS, makeOrder, orderNumber, type Order, type Progress } from "@/lib/order";
import { bundleItems, orderEvents, orderItems, orders, stockBatches, stockHolds, stockMovements, variants, warehouses } from "./schema";
import type { Db } from "./types";

export const HOLD_MINUTES = 15;
/** Enough for a real customer, and stops one person from emptying the shelves of a demo shop. */
export const MAX_PER_HOUR = 5;

export type NewOrder = { requestId: string; market: Market; form: Record<string, string | undefined>; bag: CartLine[]; total: number; replaces?: string };
export type Saved = { order: Order; status: (typeof orders.$inferSelect)["status"]; holdUntil: Date };
export type Problem = { problem: "gone" | "price" | "busy" | "late" } | { problem: "short"; name: string; left: number };
type Need = Map<number, number>;
/** Thrown inside a transaction so that everything in it is undone. */
class Stop extends Error { constructor(readonly why: Problem) { super(why.problem); } }

/** Pouches to take from the shelf. A bundle is taken as the pouches inside it. */
async function pouches(tx: Db, lines: { variantId: number; quantity: number }[]): Promise<Need> {
  const inside = await tx.select().from(bundleItems).where(inArray(bundleItems.bundleId, lines.map((l) => l.variantId)));
  const need: Need = new Map(), add = (id: number, n: number) => need.set(id, (need.get(id) ?? 0) + n);
  for (const l of lines) {
    const parts = inside.filter((b) => b.bundleId === l.variantId);
    if (parts.length) for (const b of parts) add(b.itemId, b.quantity * l.quantity);
    else add(l.variantId, l.quantity);
  }
  return need;
}

/**
 * Picks batches for an order, soonest to expire first. The batches stay locked until the transaction ends, so two people
 * buying the last pouch are served one after the other. Returns null for `picks` when a pouch runs short.
 */
async function pick(tx: Db, need: Need, market: Market, orderId: number) {
  const shelf = await tx.select({ id: stockBatches.id, variantId: stockBatches.variantId, onHand: stockBatches.onHand, expiresOn: stockBatches.expiresOn })
    .from(stockBatches)
    .where(and(inArray(stockBatches.variantId, [...need.keys()]), gt(stockBatches.expiresOn, sql`current_date`),
      inArray(stockBatches.warehouseId, tx.select({ id: warehouses.id }).from(warehouses).where(eq(warehouses.market, market)))))
    .orderBy(asc(stockBatches.id)).for("update"); // always locked in the same order, so two orders can never block each other
  const held = shelf.length ? await tx.select({ batchId: stockHolds.batchId, orderId: stockHolds.orderId, quantity: stockHolds.quantity })
    .from(stockHolds).innerJoin(orders, eq(stockHolds.orderId, orders.id))
    .where(and(inArray(stockHolds.batchId, shelf.map((b) => b.id)), eq(orders.status, "awaiting_payment"), sql`${orders.holdUntil} > clock_timestamp()`)) : [];
  const free = shelf.map((b) => ({ ...b, free: b.onHand - held.filter((h) => h.batchId === b.id && h.orderId !== orderId).reduce((n, h) => n + h.quantity, 0) }))
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn) || a.id - b.id);
  const picks: { batchId: number; quantity: number }[] = [];
  const left = new Map<number, number>();
  let short = false;
  for (const [variantId, wanted] of need) {
    let missing = wanted;
    for (const b of free.filter((f) => f.variantId === variantId)) {
      const take = Math.min(missing, Math.max(0, b.free));
      if (take) picks.push({ batchId: b.id, quantity: take });
      missing -= take;
    }
    left.set(variantId, wanted - missing);
    if (missing) short = true;
  }
  return { picks: short ? null : picks, left };
}

type Row = typeof orders.$inferSelect;
const progress = (o: Pick<Row, "id" | "status" | "courier" | "trackingCode">, events: (typeof orderEvents.$inferSelect)[]): Progress => ({
  status: o.status, courier: o.courier, trackingCode: o.trackingCode, steps: events.filter((e) => e.orderId === o.id).map((e) => ({ status: e.status, at: e.createdAt.getTime() })),
});
const eventsOf = (db: Db, ids: number[]) => db.select().from(orderEvents).where(inArray(orderEvents.orderId, ids)).orderBy(asc(orderEvents.id));
/** Orders that were really bought. A paid order that was cancelled later still counts, an abandoned one never does. */
const bought = isNotNull(orders.paidAt);

const toOrder = (o: Row, lines: (typeof orderItems.$inferSelect)[], events: (typeof orderEvents.$inferSelect)[]): Order => ({
  ...progress(o, events),
  number: o.number, market: o.market, placedAt: o.createdAt.getTime(), name: o.name, phone: o.phone, address: o.address,
  subtotal: o.subtotal, delivery: o.delivery, total: o.total,
  lines: lines.map((l) => ({ sku: l.sku, slug: l.slug, name: l.name, label: l.label, image: l.image, model: l.model, quantity: l.quantity, total: l.total })),
});
async function load(db: Db, where: SQL | undefined) {
  const [row] = await db.select().from(orders).where(where);
  if (!row) return null;
  return { row, order: toOrder(row, await db.select().from(orderItems).where(eq(orderItems.orderId, row.id)).orderBy(asc(orderItems.id)), await eventsOf(db, [row.id])) };
}

/** Saves an unpaid order and holds its pouches for 15 minutes. Prices and stock are read fresh from the database. */
export async function createOrder(db: Db, input: NewOrder): Promise<Saved | Problem> {
  const { requestId, market, form, bag } = input;
  const known = await load(db, eq(orders.requestId, requestId));
  const again = (k: NonNullable<typeof known>): Saved | Problem => k.row.status === "cancelled" || (k.row.status === "awaiting_payment" && k.row.holdUntil.getTime() <= Date.now())
    ? { problem: "late" } : { order: k.order, status: k.row.status, holdUntil: k.row.holdUntil };
  if (known) return again(known);
  try {
    const saved = await db.transaction(async (tx): Promise<Saved | null> => {
      // The customer closed the payment window and changed something: let go of what the earlier try was holding.
      if (input.replaces) await tx.update(orders).set({ status: "cancelled" }).where(and(eq(orders.requestId, input.replaces), eq(orders.status, "awaiting_payment")));
      const email = (form.email ?? "").toLowerCase(), phone = form.phone ?? "";
      const [{ recent }] = await tx.select({ recent: sql<number>`count(*)::int` }).from(orders)
        .where(and(or(sql`lower(${orders.email}) = ${email}`, eq(orders.phone, phone)), ne(orders.status, "cancelled"), sql`${orders.createdAt} > now() - interval '1 hour'`));
      if (recent >= MAX_PER_HOUR) throw new Stop({ problem: "busy" });

      const items = await queryCatalogue(tx), { rows } = priceCart(bag, items, market);
      if (rows.length !== bag.length) throw new Stop({ problem: "gone" });
      const made = makeOrder(form, bag, items, market, orderNumber(), 0);
      if (made.total !== input.total) throw new Stop({ problem: "price" });

      const addressFields = Object.fromEntries(ADDRESS[market].flatMap((f) => (form[f.name] ? [[f.name, form[f.name]!]] : [])));
      const [row] = await tx.insert(orders).values({
        number: made.number, requestId, market, name: made.name, phone, email, addressFields, address: made.address,
        subtotal: made.subtotal, delivery: made.delivery, total: made.total, holdUntil: sql`now() + make_interval(mins => ${HOLD_MINUTES})`,
      }).onConflictDoNothing().returning();
      if (!row) return null; // the same request got here a moment earlier

      const ids = await tx.select({ id: variants.id, sku: variants.sku }).from(variants).where(inArray(variants.sku, bag.map((l) => l.sku)));
      const lines = made.lines.map((l) => ({ ...l, orderId: row.id, variantId: ids.find((v) => v.sku === l.sku)!.id }));
      const { picks, left } = await pick(tx, await pouches(tx, lines), market, row.id);
      if (!picks) {
        // Name the first line that cannot be filled on its own, or the last one if only the mix is too much.
        for (const l of lines) {
          const one = await pouches(tx, [{ variantId: l.variantId, quantity: 1 }]);
          const can = Math.min(...[...one].map(([id, n]) => Math.floor((left.get(id) ?? 0) / n)));
          if (can < l.quantity) throw new Stop({ problem: "short", name: l.name, left: can });
        }
        throw new Stop({ problem: "short", name: lines.at(-1)!.name, left: 0 });
      }
      await tx.insert(orderItems).values(lines);
      await tx.insert(stockHolds).values(picks.map((p) => ({ ...p, orderId: row.id })));
      return { order: { ...made, placedAt: row.createdAt.getTime() }, status: row.status, holdUntil: row.holdUntil };
    });
    if (saved) return saved;
  } catch (error) {
    if (error instanceof Stop) return error.why;
    throw error;
  }
  const twin = await load(db, eq(orders.requestId, requestId));
  if (!twin) throw new Error("The order could not be saved.");
  return again(twin);
}

/**
 * Marks an order as paid and takes its pouches off the shelf. Safe to call twice (the browser and the payment company may
 * both report the same payment). A payment that arrives after the 15 minutes still works if the pouches are there;
 * "short" means they are not, and the money has to go back.
 */
export async function payOrder(db: Db, number: string, paidWith: string): Promise<"paid" | "already" | "short" | "unknown"> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.number, number)).for("update");
    if (!order || order.status === "cancelled") return "unknown";
    if (order.status !== "awaiting_payment") return "already";
    const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const { picks } = await pick(tx, await pouches(tx, lines), order.market, order.id);
    if (!picks) return "short";
    for (const p of picks) await tx.update(stockBatches).set({ onHand: sql`${stockBatches.onHand} - ${p.quantity}` }).where(eq(stockBatches.id, p.batchId));
    await tx.insert(stockMovements).values(picks.map((p) => ({ batchId: p.batchId, change: -p.quantity, reason: "sold" as const, note: number })));
    await tx.delete(stockHolds).where(eq(stockHolds.orderId, order.id));
    await tx.update(orders).set({ status: "paid", paidWith, paidAt: sql`now()` }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "paid" });
    return "paid";
  });
}

/** Everything bought with one email, newest first. Only for someone who proved that the email is theirs. */
export async function listOrders(db: Db, email: string): Promise<Order[]> {
  const rows = await db.select().from(orders).where(and(sql`lower(${orders.email}) = ${email.toLowerCase()}`, bought)).orderBy(desc(orders.createdAt), desc(orders.id)).limit(30);
  if (!rows.length) return [];
  const lines = await db.select().from(orderItems).where(inArray(orderItems.orderId, rows.map((r) => r.id))).orderBy(asc(orderItems.id));
  const events = await eventsOf(db, rows.map((r) => r.id));
  return rows.map((r) => toOrder(r, lines.filter((l) => l.orderId === r.id), events));
}

/** For someone on another device: the order number and the email it was placed with must both match. */
export async function findOrder(db: Db, number: string, email: string) {
  const found = await load(db, and(eq(orders.number, number), sql`lower(${orders.email}) = ${email.trim().toLowerCase()}`));
  return found?.row.paidAt ? found.order : null;
}

/** Only the steps, for a page that already knows its order. Nothing here says who bought what. */
export async function readProgress(db: Db, numbers: string[]): Promise<Record<string, Progress>> {
  const rows = numbers.length ? await db.select({ id: orders.id, number: orders.number, status: orders.status, courier: orders.courier, trackingCode: orders.trackingCode }).from(orders).where(and(inArray(orders.number, numbers), bought)) : [];
  if (!rows.length) return {};
  const events = await eventsOf(db, rows.map((r) => r.id));
  return Object.fromEntries(rows.map((r) => [r.number, progress(r, events)]));
}
