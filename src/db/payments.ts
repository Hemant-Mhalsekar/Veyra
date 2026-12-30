import { and, eq, inArray, sql } from "drizzle-orm";
import type { Order } from "@/lib/order";
import { capture, charge, inRupees, makeGatewayOrder, RazorpayError, readPayment, refund, type Charge, type Payment } from "@/lib/razorpay";
import { payOrder } from "./orders";
import { orders, payments } from "./schema";
import type { Db } from "./types";

/** Opens a payment for an order, or returns the one it already has. */
export async function startPayment(db: Db, order: Order): Promise<Charge & { gatewayOrder: string }> {
  const [{ id }] = await db.select({ id: orders.id }).from(orders).where(eq(orders.number, order.number));
  const existing = async () => (await db.select().from(payments).where(eq(payments.orderId, id)))[0];
  const known = await existing();
  if (known) return known;
  let c = charge(order.total, order.market), made: { id: string };
  try {
    made = await makeGatewayOrder(c, order.number);
  } catch (error) {
    // An account without international payments refuses dinars. Charge the same amount in rupees instead.
    if (!(error instanceof RazorpayError && error.status === 400 && order.market === "kw")) throw error;
    console.warn("Razorpay refused KWD, using INR:", error.message);
    c = inRupees(order.total);
    made = await makeGatewayOrder(c, order.number);
  }
  await db.insert(payments).values({ orderId: id, gatewayOrder: made.id, ...c }).onConflictDoNothing();
  return (await existing())!;
}

export const gatewayOrderOf = async (db: Db, number: string) =>
  (await db.select({ gatewayOrder: payments.gatewayOrder }).from(payments).innerJoin(orders, eq(payments.orderId, orders.id)).where(eq(orders.number, number)))[0]?.gatewayOrder;

export type Settled = "paid" | "refunded" | "waiting" | "ignored";

/**
 * Finishes a payment. Called by the browser and by the webhook, in any order and any number of times.
 * The payment is always read back from Razorpay, so a message alone can never mark an order as paid.
 */
export async function settle(db: Db, paymentId: string): Promise<Settled> {
  let p: Payment = await readPayment(paymentId);
  if (!p.order_id) return "ignored";
  const [row] = await db.select().from(payments).where(eq(payments.gatewayOrder, p.order_id));
  if (!row) return "ignored"; // another shop on the same Razorpay account
  if (p.amount !== row.amount || p.currency !== row.currency) { console.error("Payment does not match its order", p.id); return "ignored"; }
  if (p.status === "refunded") return "refunded";
  if (p.status === "authorized") p = await capture(p);
  if (p.status !== "captured") return "waiting";
  if (row.gatewayPayment && row.gatewayPayment !== p.id) { await refund(p.id); return "refunded"; } // paid twice: give the second one back

  const [{ number }] = await db.select({ number: orders.number }).from(orders).where(eq(orders.id, row.orderId));
  const result = await payOrder(db, number, "razorpay");
  if (result === "paid" || result === "already") {
    await db.update(payments).set({ status: "paid", gatewayPayment: p.id, problem: null, updatedAt: sql`now()` }).where(and(eq(payments.id, row.id), inArray(payments.status, ["created", "failed"])));
    return "paid";
  }
  // Too late and sold out, or the order was replaced: the money goes back. Only one caller gets to make the refund.
  const [mine] = await db.update(payments).set({ status: "refunding", gatewayPayment: p.id, problem: "Paid after the pouches were gone", updatedAt: sql`now()` })
    .where(and(eq(payments.id, row.id), inArray(payments.status, ["created", "failed", "refund_due"]))).returning({ id: payments.id });
  if (!mine) return "refunded";
  await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, row.orderId));
  try {
    await refund(p.id);
  } catch (error) {
    await db.update(payments).set({ status: "refund_due" }).where(eq(payments.id, row.id));
    throw error; // the webhook then answers with an error, and Razorpay asks again later
  }
  return "refunded";
}

export async function noteFailure(db: Db, gatewayOrder: string, why: string) {
  await db.update(payments).set({ status: "failed", problem: why.slice(0, 300), updatedAt: sql`now()` }).where(and(eq(payments.gatewayOrder, gatewayOrder), inArray(payments.status, ["created", "failed"])));
}
export async function noteRefund(db: Db, paymentId: string, worked: boolean) {
  await db.update(payments).set({ status: worked ? "refunded" : "refund_due", updatedAt: sql`now()` }).where(eq(payments.gatewayPayment, paymentId));
}
