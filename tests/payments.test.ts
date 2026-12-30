import { createHmac } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLocalDb } from "@/db/local";
import { createOrder, type NewOrder, type Saved } from "@/db/orders";
import { noteFailure, noteRefund, settle, startPayment } from "@/db/payments";
import { orders, payments, stockBatches } from "@/db/schema";
import type { Db } from "@/db/types";
import { checkPayment, checkWebhook, paymentsOn } from "@/lib/razorpay";

let db: Db, n = 0;
/** A pretend Razorpay. */
let gate: { orders: { id: string; amount: number; currency: string }[]; payments: Record<string, { id: string; order_id: string; amount: number; currency: string; status: string }>; refunds: string[]; dinars: boolean; refundsWork: boolean };
const reply = (data: object, status = 200) => new Response(JSON.stringify(data), { status });

beforeEach(async () => {
  db = await createLocalDb();
  gate = { orders: [], payments: {}, refunds: [], dinars: true, refundsWork: true };
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_abc"); vi.stubEnv("RAZORPAY_KEY_SECRET", "key-secret"); vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "hook-secret");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = url.replace("https://api.razorpay.com/v1", ""), body = init?.body ? JSON.parse(String(init.body)) : null, [, , id, act] = path.split("/");
    if (path === "/orders") {
      if (body.currency === "KWD" && !gate.dinars) return reply({ error: { description: "Currency is not supported" } }, 400);
      const made = { id: `order_${++n}`, amount: body.amount, currency: body.currency }; gate.orders.push(made); return reply(made);
    }
    if (act === "capture") { gate.payments[id].status = "captured"; return reply(gate.payments[id]); }
    if (act === "refund") { if (!gate.refundsWork) return reply({ error: { description: "Not now" } }, 500); gate.refunds.push(id); return reply({ id: "rfnd_1", status: "processed" }); }
    return gate.payments[id] ? reply(gate.payments[id]) : reply({ error: { description: "No such payment" } }, 400);
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const input = (more: Partial<NewOrder> = {}): NewOrder => ({ requestId: `p${++n}`, market: "kw", bag: [{ sku: "VEY-MANGO-40", quantity: 2 }], total: 5500, form: { name: "Noura", phone: String(51000000 + n), email: `p${n}@example.com`, area: "Salmiya", block: "4", street: "12", building: "7" }, ...more });
const place = async (more?: Partial<NewOrder>) => { const s = await createOrder(db, input(more)); if ("problem" in s) throw new Error(s.problem); return s as Saved; };
const pay = (gatewayOrder: string, more: object = {}) => { const o = gate.orders.find((x) => x.id === gatewayOrder)!, id = `pay_${++n}`; gate.payments[id] = { id, order_id: o.id, amount: o.amount, currency: o.currency, status: "captured", ...more }; return id; };
const order = async (number: string) => (await db.select().from(orders).where(eq(orders.number, number)))[0];
const payment = async () => (await db.select().from(payments))[0];
const mangoLeft = async () => (await db.execute(sql`select sum(b.on_hand)::int as n from stock_batches b join variants v on v.id = b.variant_id where v.sku = 'VEY-MANGO-40' and b.lot like 'KWI%'`) as unknown as { rows: { n: number }[] }).rows[0].n;

describe("Razorpay", () => {
  it("charges dinars in fils, once per order", async () => {
    const { order: o } = await place(), a = await startPayment(db, o), b = await startPayment(db, o);
    expect(a).toMatchObject({ currency: "KWD", amount: 5500 });
    expect(b.gatewayOrder).toBe(a.gatewayOrder);
    expect(gate.orders).toHaveLength(1);
  });
  it("falls back to rupees when the account cannot take dinars", async () => {
    gate.dinars = false;
    expect(await startPayment(db, (await place()).order)).toMatchObject({ currency: "INR", amount: 156750 }); // 5.500 x 285
  });
  it("pays an order once, however many times it is told", async () => {
    const { order: o } = await place(), id = pay((await startPayment(db, o)).gatewayOrder);
    expect(await Promise.all([settle(db, id), settle(db, id)])).toEqual(["paid", "paid"]);
    expect(await settle(db, id)).toBe("paid");
    expect(await order(o.number)).toMatchObject({ status: "paid", paidWith: "razorpay" });
    expect(await payment()).toMatchObject({ status: "paid", gatewayPayment: id });
    expect(await mangoLeft()).toBe(118);
  });
  it("captures a payment that was only authorised, and waits for one that failed", async () => {
    const { order: o } = await place(), g = (await startPayment(db, o)).gatewayOrder;
    expect(await settle(db, pay(g, { status: "failed" }))).toBe("waiting");
    await noteFailure(db, g, "Card declined");
    expect(await payment()).toMatchObject({ status: "failed", problem: "Card declined" });
    expect(await settle(db, pay(g, { status: "authorized" }))).toBe("paid"); // the second card worked
    expect((await payment()).status).toBe("paid");
  });
  it("ignores the wrong amount and other shops on the same account", async () => {
    const { order: o } = await place(), g = (await startPayment(db, o)).gatewayOrder;
    expect(await settle(db, pay(g, { amount: 100 }))).toBe("ignored");
    gate.payments.pay_books = { id: "pay_books", order_id: "order_books", amount: 5500, currency: "KWD", status: "captured" };
    expect(await settle(db, "pay_books")).toBe("ignored");
    expect((await order(o.number)).status).toBe("awaiting_payment");
  });
  it("refunds a payment that came too late, and tries again if the refund fails", async () => {
    const { order: o } = await place(), id = pay((await startPayment(db, o)).gatewayOrder);
    await db.update(stockBatches).set({ onHand: 0 });
    gate.refundsWork = false;
    await expect(settle(db, id)).rejects.toThrow();
    expect((await payment()).status).toBe("refund_due");
    gate.refundsWork = true;
    expect(await settle(db, id)).toBe("refunded");
    expect(await settle(db, id)).toBe("refunded");
    expect(gate.refunds).toEqual([id]); // the money goes back exactly once
    expect((await order(o.number)).status).toBe("cancelled");
    await noteRefund(db, id, true);
    expect((await payment()).status).toBe("refunded");
  });
  it("lets go of the first try when the bag changes, and refunds it if it is paid anyway", async () => {
    const first = input(), a = await createOrder(db, first) as Saved, g = (await startPayment(db, a.order)).gatewayOrder;
    await db.update(stockBatches).set({ onHand: 1 });
    const b = await place({ bag: [{ sku: "VEY-MANGO-40", quantity: 2 }], replaces: first.requestId }); // 1 + 1 left, which the first try was holding
    expect((await order(a.order.number)).status).toBe("cancelled");
    expect(await createOrder(db, first)).toEqual({ problem: "late" });
    expect(await settle(db, pay(g))).toBe("refunded");
    expect(b.status).toBe("awaiting_payment");
  });
  it("starts over when the 15 minutes are gone", async () => {
    const i = input(), a = await createOrder(db, i) as Saved;
    await db.update(orders).set({ holdUntil: new Date(Date.now() - 1000) }).where(eq(orders.number, a.order.number));
    expect(await createOrder(db, i)).toEqual({ problem: "late" });
  });
  it("only believes messages signed by Razorpay, and refuses live keys", () => {
    const sign = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");
    expect(checkPayment("order_1", "pay_1", sign("key-secret", "order_1|pay_1"))).toBe(true);
    expect(checkPayment("order_1", "pay_2", sign("key-secret", "order_1|pay_1"))).toBe(false);
    expect(checkWebhook("{}", sign("hook-secret", "{}"))).toBe(true);
    expect(checkWebhook("{} ", sign("hook-secret", "{}"))).toBe(false);
    expect(checkWebhook("{}", "")).toBe(false);
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    expect(checkWebhook("{}", sign("", "{}"))).toBe(false);
    expect(paymentsOn()).toBe(true);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_abc");
    expect(paymentsOn()).toBe(false);
  });
});
