import { TransactionRollbackError, and, asc, desc, eq, gt, ilike, inArray, isNotNull, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { formatMoney, MARKET_CODES, type Market } from "@/lib/markets";
import { STEPS, type OrderStatus } from "@/lib/order";
import { readPayment, refund } from "@/lib/razorpay";
import { adminLog, bundleItems, customers, messages, orderEvents, orderItems, orders, payments, photos, prices, products, reviews, stockBatches, stockMovements, subscribers, variants, warehouses } from "./schema";
import type { Db } from "./types";

/** Days in the dashboard start at midnight in India, where the shop is run from. */
export const SHOP_TIME = "Asia/Kolkata";
export const LOW = 20, SOON_DAYS = 60, PER_PAGE = 25;

/** Every change ends with one line here, inside the same transaction, so nothing can change without a trace. */
const note = (tx: Db, what: string) => tx.insert(adminLog).values({ what: what.slice(0, 300) });
export type Done = "ok" | "changed" | "missing" | "stock" | "taken";

/* ---------- Dashboard ---------- */

const sold = and(isNotNull(orders.paidAt), ne(orders.status, "cancelled"));
const localDay = sql`(${orders.paidAt} at time zone ${sql.raw(`'${SHOP_TIME}'`)})::date`, today = sql`(now() at time zone ${sql.raw(`'${SHOP_TIME}'`)})::date`;

export async function readDashboard(db: Db) {
  const [byDay, todo, stock, soon, best, letters, log] = await Promise.all([
    db.select({ market: orders.market, day: sql<string>`${localDay}::text`, ago: sql<number>`(${today} - ${localDay})::int`, orders: sql<number>`count(*)::int`, money: sql<number>`sum(${orders.total})::int` })
      .from(orders).where(and(sold, sql`${localDay} > ${today} - 30`)).groupBy(orders.market, localDay),
    db.select({ status: orders.status, n: sql<number>`count(*)::int` }).from(orders).where(and(sold, ne(orders.status, "delivered"))).groupBy(orders.status),
    readStock(db),
    db.select({ name: products.name, label: variants.label, market: warehouses.market, lot: stockBatches.lot, expiresOn: stockBatches.expiresOn, onHand: stockBatches.onHand, expired: sql<boolean>`${stockBatches.expiresOn} <= current_date` })
      .from(stockBatches).innerJoin(variants, eq(stockBatches.variantId, variants.id)).innerJoin(products, eq(variants.productId, products.id)).innerJoin(warehouses, eq(stockBatches.warehouseId, warehouses.id))
      .where(and(gt(stockBatches.onHand, 0), lte(stockBatches.expiresOn, sql`current_date + ${sql.raw(String(SOON_DAYS))}`))).orderBy(asc(stockBatches.expiresOn)).limit(12),
    db.select({ name: orderItems.name, n: sql<number>`sum(${orderItems.quantity})::int` }).from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(sold, sql`${orders.paidAt} > now() - interval '30 days'`)).groupBy(orderItems.name).orderBy(desc(sql`sum(${orderItems.quantity})`)).limit(6),
    db.select({ n: sql<number>`count(*)::int` }).from(messages).where(isNull(messages.doneAt)),
    db.select().from(adminLog).orderBy(desc(adminLog.id)).limit(8),
  ]);
  const [[{ sample }], [{ opinions }]] = await Promise.all([
    db.select({ sample: sql<number>`count(*)::int` }).from(orders).where(eq(orders.paidWith, "sample")),
    db.select({ opinions: sql<number>`count(*)::int` }).from(reviews).where(eq(reviews.status, "waiting")),
  ]);
  const [{ due }] = await db.select({ due: sql<number>`count(*)::int` }).from(payments).where(eq(payments.status, "refund_due"));
  const count = (status: OrderStatus) => todo.find((t) => t.status === status)?.n ?? 0;
  const sum = (market: Market, days: number) => byDay.filter((d) => d.market === market && d.ago < days).reduce((t, d) => ({ orders: t.orders + d.orders, money: t.money + d.money }), { orders: 0, money: 0 });
  return {
    toPack: count("paid"), toSend: count("packed"), onTheWay: count("on_the_way"), refundsDue: due, unread: letters[0].n, opinions, sample,
    // Dinars and rupees are never added together.
    markets: MARKET_CODES.map((market) => ({ market, today: sum(market, 1), week: sum(market, 7), month: sum(market, 30),
      days: Array.from({ length: 14 }, (_, i) => { const d = byDay.find((x) => x.market === market && x.ago === 13 - i); return { ago: 13 - i, money: d?.money ?? 0, orders: d?.orders ?? 0 }; }) })),
    low: stock.flatMap((s) => MARKET_CODES.filter((m) => s.good[m] <= LOW).map((market) => ({ name: s.name, label: s.label, market, left: s.good[market] }))).sort((a, b) => a.left - b.left),
    soon, best, log,
  };
}

/* ---------- Orders ---------- */

export const ORDER_TABS = ["todo", "paid", "packed", "on_the_way", "delivered", "cancelled", "refund", "unpaid", "all"] as const;
export type OrderTab = (typeof ORDER_TABS)[number];
const inTab = (tab: OrderTab): SQL | undefined => tab === "all" ? isNotNull(orders.paidAt)
  : tab === "todo" ? and(isNotNull(orders.paidAt), inArray(orders.status, ["paid", "packed", "on_the_way"]))
  : tab === "refund" ? eq(payments.status, "refund_due") : tab === "unpaid" ? isNull(orders.paidAt) : and(isNotNull(orders.paidAt), eq(orders.status, tab));

export async function searchOrders(db: Db, { tab, q, market, page }: { tab: OrderTab; q: string; market?: Market; page: number }) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`, digits = q.replace(/\D/g, "");
  const where = and(inTab(tab), market && eq(orders.market, market), q ? or(ilike(orders.number, like), ilike(orders.name, like), ilike(orders.email, like), digits.length >= 4 ? ilike(orders.phone, `%${digits}%`) : undefined) : undefined);
  const [rows, [{ n }]] = await Promise.all([
    db.select({ number: orders.number, market: orders.market, status: orders.status, name: orders.name, total: orders.total, createdAt: orders.createdAt, payment: payments.status,
      items: sql<number>`(select coalesce(sum(i.quantity), 0)::int from order_items i where i.order_id = "orders"."id")` })
      .from(orders).leftJoin(payments, eq(payments.orderId, orders.id)).where(where).orderBy(tab === "todo" ? asc(orders.createdAt) : desc(orders.createdAt), desc(orders.id)).limit(PER_PAGE).offset(PER_PAGE * (page - 1)),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).leftJoin(payments, eq(payments.orderId, orders.id)).where(where),
  ]);
  return { rows, total: n, pages: Math.max(1, Math.ceil(n / PER_PAGE)) };
}

export async function readOrder(db: Db, number: string) {
  const [order] = await db.select().from(orders).where(eq(orders.number, number));
  if (!order) return null;
  const [lines, events, [payment], taken, [{ others }]] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.id)),
    db.select().from(payments).where(eq(payments.orderId, order.id)),
    db.select({ name: products.name, label: variants.label, lot: stockBatches.lot, warehouse: warehouses.code, expiresOn: stockBatches.expiresOn, quantity: sql<number>`(-sum(${stockMovements.change}))::int` })
      .from(stockMovements).innerJoin(stockBatches, eq(stockMovements.batchId, stockBatches.id)).innerJoin(variants, eq(stockBatches.variantId, variants.id)).innerJoin(products, eq(variants.productId, products.id)).innerJoin(warehouses, eq(stockBatches.warehouseId, warehouses.id))
      .where(and(eq(stockMovements.note, number), eq(stockMovements.reason, "sold"))).groupBy(products.name, variants.label, stockBatches.lot, warehouses.code, stockBatches.expiresOn),
    db.select({ others: sql<number>`count(*)::int` }).from(orders).where(and(sql`lower(${orders.email}) = ${order.email.toLowerCase()}`, ne(orders.id, order.id), isNotNull(orders.paidAt))),
  ]);
  return { order, lines, events, payment: payment ?? null, taken, others };
}
export type AdminOrder = NonNullable<Awaited<ReturnType<typeof readOrder>>>;

const PATH = STEPS.map((s) => s.status) as OrderStatus[];

/** Moves an order one step forward, or one back when a button was pressed by mistake. `from` is what the page showed, so two open tabs cannot skip a step. */
export async function moveOrder(db: Db, number: string, from: OrderStatus, back: boolean, parcel: { courier?: string; trackingCode?: string } = {}): Promise<Done> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.number, number)).for("update");
    if (!order) return "missing";
    const to = PATH[PATH.indexOf(from) + (back ? -1 : 1)];
    if (order.status !== from || !PATH.includes(from) || !to) return "changed";
    const leaving = to === "on_the_way" && !back;
    await tx.update(orders).set({ status: to, ...(leaving ? { courier: parcel.courier || null, trackingCode: parcel.trackingCode || null } : back && from === "on_the_way" ? { courier: null, trackingCode: null } : {}) }).where(eq(orders.id, order.id));
    if (back) await tx.delete(orderEvents).where(and(eq(orderEvents.orderId, order.id), eq(orderEvents.status, from)));
    else await tx.insert(orderEvents).values({ orderId: order.id, status: to });
    await note(tx, `${number}: ${back ? "back to " : ""}${to.replaceAll("_", " ")}`);
    return "ok";
  });
}

/** Cancels a paid order. The money is marked as owed in the same transaction, so a refund can never be forgotten. */
export async function cancelOrder(db: Db, number: string, from: OrderStatus, restock: boolean): Promise<Done> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.number, number)).for("update");
    if (!order) return "missing";
    if (order.status !== from || !PATH.includes(from)) return "changed";
    if (restock) {
      const took = await tx.select({ batchId: stockMovements.batchId, change: stockMovements.change }).from(stockMovements).where(and(eq(stockMovements.note, number), eq(stockMovements.reason, "sold"))).orderBy(asc(stockMovements.batchId));
      for (const t of took) await tx.update(stockBatches).set({ onHand: sql`${stockBatches.onHand} + ${-t.change}` }).where(eq(stockBatches.id, t.batchId));
      if (took.length) await tx.insert(stockMovements).values(took.map((t) => ({ batchId: t.batchId, change: -t.change, reason: "returned" as const, note: number })));
    }
    await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "cancelled" });
    await tx.update(payments).set({ status: "refund_due", problem: "Cancelled in the dashboard", updatedAt: sql`now()` }).where(and(eq(payments.orderId, order.id), eq(payments.status, "paid")));
    await note(tx, `${number}: cancelled${restock ? ", pouches back on the shelf" : ""}`);
    return "ok";
  });
}

/** Sends the money back for an order that is owed it. Asks Razorpay first, so a refund that already went through is never made twice. */
export async function refundOrder(db: Db, number: string): Promise<"refunded" | "nothing" | "failed"> {
  const [row] = await db.select({ id: payments.id, gatewayPayment: payments.gatewayPayment }).from(payments).innerJoin(orders, eq(payments.orderId, orders.id)).where(and(eq(orders.number, number), eq(payments.status, "refund_due")));
  if (!row?.gatewayPayment) return "nothing";
  const [mine] = await db.update(payments).set({ status: "refunding", updatedAt: sql`now()` }).where(and(eq(payments.id, row.id), eq(payments.status, "refund_due"))).returning({ id: payments.id });
  if (!mine) return "nothing"; // someone else pressed the button a moment earlier
  try {
    const p = await readPayment(row.gatewayPayment), already = p.status === "refunded" || (p.amount_refunded ?? 0) >= p.amount;
    const made = already ? { status: "processed" } : await refund(row.gatewayPayment);
    // "refunding" waits for Razorpay's webhook to say that the money has arrived.
    if (made.status === "processed") await db.update(payments).set({ status: "refunded", updatedAt: sql`now()` }).where(eq(payments.id, row.id));
    await note(db, `${number}: refund sent`);
    return "refunded";
  } catch (error) {
    console.error("Refund failed", number, error);
    await db.update(payments).set({ status: "refund_due", problem: (error instanceof Error ? error.message : "Refund failed").slice(0, 300), updatedAt: sql`now()` }).where(eq(payments.id, row.id));
    return "failed";
  }
}

/** Takes the person out of a finished order. The items and amounts stay, because the numbers need them. */
export async function eraseOrder(db: Db, number: string): Promise<Done> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.number, number)).for("update");
    if (!order) return "missing";
    if (order.paidAt && !["delivered", "cancelled"].includes(order.status)) return "changed";
    await tx.update(orders).set({ name: "Removed", phone: "", email: "", address: "Removed", addressFields: {} }).where(eq(orders.id, order.id));
    await note(tx, `${number}: customer details removed`);
    return "ok";
  });
}

/* ---------- Products and prices ---------- */

export async function readProducts(db: Db) {
  const [rows, all, stock] = await Promise.all([
    db.select().from(products).innerJoin(variants, eq(variants.productId, products.id)).where(ne(products.kind, "sample")).orderBy(asc(products.sort), asc(variants.id)),
    db.select().from(prices), readStock(db),
  ]);
  const inside = await db.select().from(bundleItems), left = (id: number, m: Market) => stock.find((s) => s.variantId === id)?.good[m] ?? 0;
  return rows.map(({ products: p, variants: v }) => {
    const parts = inside.filter((b) => b.bundleId === v.id), per = <T,>(f: (m: Market) => T) => ({ kw: f("kw"), in: f("in") });
    return { ...p, variantId: v.id, sku: v.sku, label: v.label, price: per((m) => all.find((a) => a.variantId === v.id && a.market === m)?.amount ?? 0),
      left: per((m) => (p.kind === "bundle" ? (parts.length ? Math.min(...parts.map((b) => Math.floor(left(b.itemId, m) / b.quantity))) : 0) : left(v.id, m))) };
  });
}
export type AdminProduct = Awaited<ReturnType<typeof readProducts>>[number];
export type Photo = { type: string; data: Uint8Array };
export type ProductChange = { name: string; shortName: string; tagline: string; description: string; active: boolean; price: Record<Market, number>; photo?: Photo };
export type NewProduct = Omit<ProductChange, "photo"> & { photo: Photo; ingredients: string; grams: number; colour: string };

async function keepPhoto(tx: Db, photo: Photo) {
  const id = crypto.randomUUID();
  await tx.insert(photos).values({ id, ...photo });
  return `/api/photo/${id}`;
}
/** "Freeze-Dried Dragon Fruit" becomes "dragon-fruit". */
export const slugOf = (name: string) => name.normalize("NFKD").toLowerCase().replace(/freeze-?\s?dried/g, "").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
/** Dark or light text, whichever is easier to read on the colour. */
export const inkOn = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#052C1F" : "#FFFFFF"; };

/** A new pouch. It has no 3D model, so the shop shows its photo, and no stock until a delivery is added. */
export async function addProduct(db: Db, p: NewProduct): Promise<Done | "name"> {
  const slug = slugOf(p.name);
  if (!slug) return "name";
  return db.transaction(async (tx) => {
    const sku = `VEY-${slug.toUpperCase()}-${p.grams}`;
    const [[{ sort }], image] = [await tx.select({ sort: sql<number>`coalesce(max(${products.sort}), 0)::int` }).from(products).where(ne(products.kind, "sample")), await keepPhoto(tx, p.photo)];
    const [made] = await tx.insert(products).values({ slug, kind: "single", name: p.name, shortName: p.shortName, tagline: p.tagline, description: p.description, ingredients: p.ingredients, colour: p.colour, ink: inkOn(p.colour), image, sort: sort + 1, active: p.active }).onConflictDoNothing().returning({ id: products.id });
    if (!made) { tx.rollback(); }
    const [v] = await tx.insert(variants).values({ productId: made.id, sku, label: `${p.grams} g`, weightG: p.grams }).returning({ id: variants.id });
    await tx.insert(prices).values(MARKET_CODES.map((market) => ({ variantId: v.id, market, amount: p.price[market] })));
    await note(tx, `${p.name}: added to the shop`);
    return "ok" as const;
  }).catch((error) => { if (error instanceof TransactionRollbackError) return "name" as const; throw error; });
}

export async function saveProduct(db: Db, id: number, next: ProductChange): Promise<Done> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(products).innerJoin(variants, eq(variants.productId, products.id)).where(and(eq(products.id, id), ne(products.kind, "sample"))).for("update", { of: products });
    if (!row) return "missing";
    const { price, photo, ...words } = next, old = await tx.select().from(prices).where(eq(prices.variantId, row.variants.id));
    // A product with a 3D pouch keeps its picture, because the two have to match.
    const image = photo && row.products.kind === "single" && !row.products.model ? await keepPhoto(tx, photo) : undefined;
    await tx.update(products).set({ ...words, ...(image && { image }) }).where(eq(products.id, id));
    const changes: string[] = row.products.active !== next.active ? [next.active ? "shown in the shop" : "hidden from the shop"] : [];
    for (const market of MARKET_CODES) {
      const was = old.find((o) => o.market === market)?.amount;
      if (was === price[market]) continue;
      await tx.insert(prices).values({ variantId: row.variants.id, market, amount: price[market] }).onConflictDoUpdate({ target: [prices.variantId, prices.market], set: { amount: price[market] } });
      changes.push(`${was ? formatMoney(was, market) : "no price"} to ${formatMoney(price[market], market)}`);
    }
    await note(tx, `${next.name}: ${changes.join(", ") || "text changed"}`);
    return "ok";
  });
}

/* ---------- Stock ---------- */

/** Everything that sits on a shelf, with its batches. `good` leaves out what has expired. */
export async function readStock(db: Db) {
  const rows = await db.select({ variantId: variants.id, name: products.name, label: variants.label, image: products.image, sort: products.sort, batchId: stockBatches.id, market: warehouses.market, warehouse: warehouses.name, lot: stockBatches.lot, expiresOn: stockBatches.expiresOn, onHand: stockBatches.onHand, expired: sql<boolean>`${stockBatches.expiresOn} <= current_date`, days: sql<number>`(${stockBatches.expiresOn} - current_date)::int` })
    .from(variants).innerJoin(products, eq(variants.productId, products.id)).leftJoin(stockBatches, eq(stockBatches.variantId, variants.id)).leftJoin(warehouses, eq(stockBatches.warehouseId, warehouses.id))
    .where(ne(products.kind, "bundle")).orderBy(asc(products.sort), asc(variants.id), asc(stockBatches.expiresOn), asc(stockBatches.id));
  const ids = [...new Set(rows.map((r) => r.variantId))];
  return ids.map((variantId) => {
    const mine = rows.filter((r) => r.variantId === variantId), batches = mine.filter((r) => r.batchId !== null).map((r) => ({ id: r.batchId!, market: r.market!, warehouse: r.warehouse!, lot: r.lot!, expiresOn: r.expiresOn!, onHand: r.onHand!, expired: r.expired, days: r.days }));
    const good = (m: Market) => batches.filter((b) => b.market === m && !b.expired).reduce((n, b) => n + b.onHand, 0);
    return { variantId, name: mine[0].name, label: mine[0].label, image: mine[0].image, batches, good: { kw: good("kw"), in: good("in") } };
  });
}
export type StockRow = Awaited<ReturnType<typeof readStock>>[number];

export async function addBatch(db: Db, b: { variantId: number; market: Market; lot: string; expiresOn: string; quantity: number }): Promise<Done> {
  return db.transaction(async (tx) => {
    const [item] = await tx.select({ name: products.name, label: variants.label }).from(variants).innerJoin(products, eq(variants.productId, products.id)).where(and(eq(variants.id, b.variantId), ne(products.kind, "bundle")));
    const [place] = await tx.select().from(warehouses).where(eq(warehouses.market, b.market)).orderBy(asc(warehouses.id)).limit(1);
    if (!item || !place) return "missing";
    const [batch] = await tx.insert(stockBatches).values({ variantId: b.variantId, warehouseId: place.id, lot: b.lot, expiresOn: b.expiresOn, onHand: b.quantity }).onConflictDoNothing().returning({ id: stockBatches.id });
    if (!batch) return "taken";
    await tx.insert(stockMovements).values({ batchId: batch.id, change: b.quantity, reason: "received" });
    await note(tx, `${item.name} ${item.label}: ${b.quantity} received in ${place.name}, batch ${b.lot}`);
    return "ok";
  });
}

export const STOCK_REASONS = ["received", "returned", "damaged", "expired", "correction"] as const;
export type StockReason = (typeof STOCK_REASONS)[number];
export async function changeStock(db: Db, batchId: number, change: number, reason: StockReason, why: string): Promise<Done> {
  return db.transaction(async (tx) => {
    const [batch] = await tx.select().from(stockBatches).where(eq(stockBatches.id, batchId)).for("update");
    if (!batch) return "missing";
    if (batch.onHand + change < 0) return "stock";
    const [item] = await tx.select({ name: products.name, label: variants.label }).from(variants).innerJoin(products, eq(variants.productId, products.id)).where(eq(variants.id, batch.variantId));
    await tx.update(stockBatches).set({ onHand: batch.onHand + change }).where(eq(stockBatches.id, batchId));
    await tx.insert(stockMovements).values({ batchId, change, reason, note: why || null });
    await note(tx, `${item.name} ${item.label}, batch ${batch.lot}: ${change > 0 ? "+" : ""}${change} (${reason})`);
    return "ok";
  });
}
export const readMovements = (db: Db) => db.select({ id: stockMovements.id, name: products.name, label: variants.label, market: warehouses.market, lot: stockBatches.lot, change: stockMovements.change, reason: stockMovements.reason, note: stockMovements.note, at: stockMovements.createdAt })
  .from(stockMovements).innerJoin(stockBatches, eq(stockMovements.batchId, stockBatches.id)).innerJoin(variants, eq(stockBatches.variantId, variants.id)).innerJoin(products, eq(variants.productId, products.id)).innerJoin(warehouses, eq(stockBatches.warehouseId, warehouses.id))
  .orderBy(desc(stockMovements.id)).limit(40);

/* ---------- Customers, messages, email list ---------- */

/** Guests and people with an account, joined by email. */
export async function readCustomers(db: Db) {
  const [guests, accounts] = await Promise.all([
    db.select({ email: sql<string>`lower(${orders.email})`, name: sql<string>`(array_agg(${orders.name} order by ${orders.id} desc))[1]`, last: sql<string>`(array_agg(${orders.number} order by ${orders.id} desc))[1]`, lastAt: sql<string>`max(${orders.createdAt})`,
      n: sql<number>`(count(*) filter (where ${orders.status} <> 'cancelled'))::int`, kw: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.market} = 'kw' and ${orders.status} <> 'cancelled'), 0)::int`, in: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.market} = 'in' and ${orders.status} <> 'cancelled'), 0)::int` })
      .from(orders).where(and(isNotNull(orders.paidAt), ne(orders.email, ""))).groupBy(sql`lower(${orders.email})`).orderBy(desc(sql`max(${orders.id})`)).limit(300),
    db.select({ email: customers.email, name: customers.name, since: customers.createdAt }).from(customers).orderBy(desc(customers.id)).limit(300),
  ]);
  return [
    ...guests.map((g) => { const a = accounts.find((x) => x.email === g.email); return { ...g, name: a?.name || g.name, account: Boolean(a), lastAt: new Date(g.lastAt) }; }),
    ...accounts.filter((a) => !guests.some((g) => g.email === a.email)).map((a) => ({ email: a.email, name: a.name, last: null, lastAt: a.since, n: 0, kw: 0, in: 0, account: true })),
  ];
}
/** All orders of whoever placed this one. The address of the page then holds an order number, not a person's email. */
export async function ordersLike(db: Db, number: string) {
  const [one] = await db.select().from(orders).where(eq(orders.number, number));
  if (!one?.email) return null;
  return { name: one.name, email: one.email, phone: one.phone, market: one.market, rows: await db.select().from(orders).where(and(sql`lower(${orders.email}) = ${one.email.toLowerCase()}`, isNotNull(orders.paidAt))).orderBy(desc(orders.id)).limit(100) };
}

export const readMessages = (db: Db) => db.select().from(messages).orderBy(sql`${messages.doneAt} is not null`, desc(messages.id)).limit(200);
export const readSubscribers = (db: Db) => db.select().from(subscribers).orderBy(desc(subscribers.id)).limit(1000);
export const markMessage = (db: Db, id: number, done: boolean) => db.update(messages).set({ doneAt: done ? sql`now()` : null }).where(eq(messages.id, id));
export async function dropMessage(db: Db, id: number) { await db.delete(messages).where(eq(messages.id, id)); await note(db, "A message was deleted"); }
export async function dropSubscriber(db: Db, id: number) { await db.delete(subscribers).where(eq(subscribers.id, id)); await note(db, "Someone was taken off the email list"); }
