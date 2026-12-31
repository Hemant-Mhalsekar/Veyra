import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addBatch, cancelOrder, changeStock, eraseOrder, moveOrder, readCustomers, readDashboard, readOrder, readProducts, readStock, refundOrder, saveProduct, searchOrders } from "@/db/admin";
import { checkSignIn, finishAdmin, finishCode, makeCode, whoIs } from "@/db/customers";
import { createLocalDb } from "@/db/local";
import { createOrder, findOrder, listOrders, payOrder, readProgress } from "@/db/orders";
import { settle, startPayment } from "@/db/payments";
import { adminLog, customers, orders, payments } from "@/db/schema";
import type { Db } from "@/db/types";
import { moneyInput, parseMoney } from "@/lib/markets";
import { hashPassword } from "@/lib/password";

let db: Db, n = 0;
let gate: { refunds: number; works: boolean; already: boolean };
beforeEach(async () => {
  db = await createLocalDb(); gate = { refunds: 0, works: true, already: false };
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_abc"); vi.stubEnv("RAZORPAY_KEY_SECRET", "s"); vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", async (url: string) => {
    const id = url.split("/")[5], reply = (d: object, status = 200) => new Response(JSON.stringify(d), { status });
    if (url.endsWith("/orders")) return reply({ id: `order_${++n}` });
    if (url.endsWith("/refund")) { if (!gate.works) return reply({ error: { description: "Balance too low" } }, 400); gate.refunds++; return reply({ id: "rfnd", status: "processed" }); }
    const [p] = await db.select().from(payments).where(eq(payments.gatewayOrder, id.replace("pay_", "")));
    return reply({ id, order_id: p.gatewayOrder, amount: p.amount, currency: p.currency, status: "captured", amount_refunded: gate.already ? p.amount : 0 });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const place = async (quantity = 2, email = "noura@example.com", pay: "demo" | "razorpay" | null = "razorpay") => {
  const total = 2250 * quantity + (2250 * quantity >= 10000 ? 0 : 1000);
  const r = await createOrder(db, { requestId: `a${++n}`, market: "kw", bag: [{ sku: "VEY-MANGO-40", quantity }], total, form: { name: "Noura", phone: String(51000000 + n), email, area: "Salmiya", block: "4", street: "12", building: "7" } });
  if ("problem" in r) throw new Error(r.problem);
  if (pay === "razorpay") await settle(db, `pay_${(await startPayment(db, r.order)).gatewayOrder}`);
  if (pay === "demo") await payOrder(db, r.order.number, "demo");
  return r.order.number;
};
const mango = async () => (await readStock(db)).find((s) => s.name === "Freeze-Dried Mango" && s.label === "40 g")!;
const status = async (number: string) => (await readOrder(db, number))!;

describe("moving orders", () => {
  it("walks through every step, and the customer sees it with its time", async () => {
    const o = await place();
    expect(await moveOrder(db, o, "paid", false)).toBe("ok");
    expect(await moveOrder(db, o, "packed", false, { courier: "Aramex", trackingCode: "77" })).toBe("ok");
    expect(await moveOrder(db, o, "on_the_way", false)).toBe("ok");
    const p = (await readProgress(db, [o]))[o];
    expect(p).toMatchObject({ status: "delivered", courier: "Aramex", trackingCode: "77" });
    expect(p.steps.map((s) => s.status)).toEqual(["paid", "packed", "on_the_way", "delivered"]);
    expect(JSON.stringify(p)).not.toMatch(/Noura|Salmiya|example/);
    expect(await moveOrder(db, o, "delivered", false)).toBe("changed");
  });
  it("cannot skip a step from two open tabs, and can go back", async () => {
    const o = await place();
    expect(await Promise.all([moveOrder(db, o, "paid", false), moveOrder(db, o, "paid", false)])).toEqual(expect.arrayContaining(["ok", "changed"]));
    await moveOrder(db, o, "packed", false, { courier: "Aramex" });
    expect(await moveOrder(db, o, "on_the_way", true)).toBe("ok");
    const { order, events } = await status(o);
    expect(order).toMatchObject({ status: "packed", courier: null });
    expect(events.map((e) => e.status)).toEqual(["paid", "packed"]);
    expect(await moveOrder(db, o, "paid", true)).toBe("changed");
  });
  it("never moves an order that was not paid", async () => {
    const o = await place(1, "a@example.com", null);
    expect(await moveOrder(db, o, "awaiting_payment", false)).toBe("changed");
    expect(await cancelOrder(db, o, "awaiting_payment", true)).toBe("changed");
    expect(await readProgress(db, [o])).toEqual({});
  });
});

describe("cancelling", () => {
  it("puts the same pouches back and refunds once", async () => {
    const before = await mango(), o = await place(3);
    expect((await mango()).good.kw).toBe(before.good.kw - 3);
    expect(await cancelOrder(db, o, "paid", true)).toBe("ok");
    expect((await mango()).batches).toEqual(before.batches);
    expect(await Promise.all([refundOrder(db, o), refundOrder(db, o)])).toEqual(expect.arrayContaining(["refunded", "nothing"]));
    expect(gate.refunds).toBe(1);
    expect((await status(o)).payment?.status).toBe("refunded");
    expect(await cancelOrder(db, o, "paid", true)).toBe("changed");
    expect(await findOrder(db, o, "noura@example.com")).toMatchObject({ status: "cancelled" });
    expect((await listOrders(db, "noura@example.com"))).toHaveLength(1);
  });
  it("remembers a refund that failed, and does not repeat one that already happened", async () => {
    const o = await place();
    await moveOrder(db, o, "paid", false);
    const left = (await mango()).good.kw;
    await cancelOrder(db, o, "packed", false);
    expect((await mango()).good.kw).toBe(left); // not put back
    gate.works = false;
    expect(await refundOrder(db, o)).toBe("failed");
    expect((await status(o)).payment).toMatchObject({ status: "refund_due", problem: "Balance too low" });
    expect((await readDashboard(db)).refundsDue).toBe(1);
    expect((await searchOrders(db, { tab: "refund", q: "", page: 1 })).rows.map((r) => r.number)).toEqual([o]);
    gate.already = true;
    expect(await refundOrder(db, o)).toBe("refunded");
    expect(gate.refunds).toBe(0);
  });
  it("has nothing to refund for a demo order", async () => {
    const o = await place(1, "a@example.com", "demo");
    await cancelOrder(db, o, "paid", true);
    expect(await refundOrder(db, o)).toBe("nothing");
  });
});

describe("numbers and lists", () => {
  it("counts sales per country, without cancelled or unpaid orders", async () => {
    await place(2); const gone = await place(2, "b@example.com"); await cancelOrder(db, gone, "paid", true); await place(1, "c@example.com", null);
    const d = await readDashboard(db);
    expect(d).toMatchObject({ toPack: 1, toSend: 0, refundsDue: 1 });
    expect(d.markets.find((m) => m.market === "kw")).toMatchObject({ today: { orders: 1, money: 5500 }, month: { orders: 1, money: 5500 } });
    expect(d.markets.find((m) => m.market === "in")?.month).toEqual({ orders: 0, money: 0 });
    expect(d.markets[0].days).toHaveLength(14);
    expect(d.markets[0].days.at(-1)).toMatchObject({ ago: 0, money: 5500 });
    expect(d.best).toEqual([{ name: "Freeze-Dried Mango", n: 2 }]);
  });
  it("finds orders by number, name, email and phone, and takes % literally", async () => {
    const o = await place(), find = async (q: string) => (await searchOrders(db, { tab: "all", q, page: 1 })).rows.map((r) => r.number);
    for (const q of [o.slice(3).toLowerCase(), "nour", "NOURA@", "5100"]) expect(await find(q)).toEqual([o]);
    expect(await find("%")).toEqual([]);
    expect((await searchOrders(db, { tab: "todo", q: "", page: 1 })).rows[0]).toMatchObject({ items: 2, payment: "paid" });
  });
  it("joins guests and accounts by email", async () => {
    await place(2, "Noura@example.com"); await db.insert(customers).values([{ email: "noura@example.com", name: "Noura A" }, { email: "new@example.com" }]);
    const people = await readCustomers(db);
    expect(people.map((p) => [p.email, p.n, p.kw, p.account])).toEqual([["noura@example.com", 1, 5500, true], ["new@example.com", 0, 0, true]]);
  });
  it("removes a person from a finished order only", async () => {
    const o = await place();
    expect(await eraseOrder(db, o)).toBe("changed");
    await cancelOrder(db, o, "paid", true);
    expect(await eraseOrder(db, o)).toBe("ok");
    expect(JSON.stringify((await db.select().from(orders)))).not.toMatch(/Noura|noura|Salmiya/);
    expect(await readCustomers(db)).toEqual([]);
  });
});

describe("products and stock", () => {
  it("changes prices and words, hides a product, and writes it down", async () => {
    const p = (await readProducts(db)).find((x) => x.slug === "mango")!, words = { name: p.name, shortName: p.shortName, tagline: "New words.", description: p.description };
    expect(await saveProduct(db, p.id, { ...words, active: true, price: { kw: 2500, in: 62000 } })).toBe("ok");
    expect((await readProducts(db)).find((x) => x.slug === "mango")).toMatchObject({ tagline: "New words.", price: { kw: 2500, in: 62000 } });
    expect((await db.select().from(adminLog)).at(-1)?.what).toContain("2.250 KWD to 2.500 KWD");
    await expect(place(1)).rejects.toThrow("price"); // the old price no longer works
    await saveProduct(db, p.id, { ...words, active: false, price: { kw: 2500, in: 62000 } });
    await expect(place(1)).rejects.toThrow("gone");
  });
  it("adds batches and never takes more than there is", async () => {
    const m = await mango(), b = { variantId: m.variantId, market: "kw" as const, lot: "KWI-C", expiresOn: "2099-01-01", quantity: 10 };
    expect(await addBatch(db, b)).toBe("ok");
    expect(await addBatch(db, b)).toBe("taken");
    const batch = (await mango()).batches.find((x) => x.lot === "KWI-C")!;
    expect(await changeStock(db, batch.id, -11, "damaged", "")).toBe("stock");
    expect(await changeStock(db, batch.id, -4, "damaged", "Torn box")).toBe("ok");
    expect((await mango()).good.kw).toBe(m.good.kw + 6);
    const all = await db.execute(sql`select count(*)::int as n from stock_batches b where on_hand <> (select sum(change) from stock_movements m where m.batch_id = b.id)`) as unknown as { rows: { n: number }[] };
    expect(all.rows[0].n).toBe(0); // every number on the shelf can be explained
  });
  it("reads prices exactly", () => {
    expect([parseMoney("2.250", "kw"), parseMoney("2.5", "kw"), parseMoney("620", "in"), parseMoney("1,299.50", "in")]).toEqual([2250, 2500, 62000, 129950]);
    for (const bad of ["", "0", "-5", "2.2505", "abc", "1e3", "2,"]) expect(parseMoney(bad, "kw")).toBe(bad === "2," ? 2000 : null);
    expect([moneyInput(2250, "kw"), moneyInput(62000, "in"), moneyInput(62050, "in")]).toEqual(["2.250", "620", "620.50"]);
  });
});

describe("the dashboard door", () => {
  it("needs its own code, and opens nothing else", async () => {
    const email = "owner@example.com";
    await db.insert(customers).values({ email, passwordHash: await hashPassword("crunchy mango 7") });
    expect(await checkSignIn(db, email, "wrong", "1")).toBe("wrong");
    const m = (await makeCode(db, email, "1", { purpose: "admin" }))!;
    expect(await finishCode(db, m.attempt, m.code, "reset", "brand new kiwi")).toBe("wrong");
    const r = await finishAdmin(db, m.attempt, m.code) as { session: string };
    expect(await whoIs(db, r.session)).toBeNull(); // not a customer sign-in
    expect(await whoIs(db, r.session, true)).toMatchObject({ email });
    expect(await finishAdmin(db, m.attempt, m.code)).toBe("expired");
    const s = (await makeCode(db, email, "1", { purpose: "reset" }))!;
    expect(await finishAdmin(db, s.attempt, s.code)).toBe("expired"); // a reset code cannot open the dashboard
  });
});
