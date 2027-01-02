"use server";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase } from "@/db";
import { saveDetails } from "@/db/customers";
import { createOrder, findOrder, payOrder, readProgress, type Problem } from "@/db/orders";
import { gatewayOrderOf, settle, startPayment } from "@/db/payments";
import { mailCustomers } from "@/db/mail";
import { messages, subscribers } from "@/db/schema";
import { copy } from "@/content/en";
import type { Db } from "@/db/types";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { MARKET_CODES } from "@/lib/markets";
import { checkoutSchema, placeShape, tidyNumber, type Order, type PlaceInput, type PlaceResult, type Progress } from "@/lib/order";
import { checkPayment, keyId, paymentsOn } from "@/lib/razorpay";
import { currentCustomer } from "@/lib/session";

export type FormState = { ok: boolean; text: string; fields?: string[] } | null;

const email = z.email().max(200).transform((v) => v.trim());
const market = z.enum(MARKET_CODES as ["kw", "in"]).catch("kw");
const signup = z.object({ email, market });
const contact = z.object({ name: z.string().trim().min(1).max(100), email, body: z.string().trim().min(1).max(3000), market });

/** People never see the "leave_empty" field, so only bots fill it in. */
const isBot = (form: FormData) => Boolean(form.get("leave_empty"));
/** Without a real database, messages would vanish on the next restart, so say so instead of pretending. */
const closed = () => process.env.NODE_ENV === "production" && !hasDatabase();

/** Far more than a small shop gets in an hour. Beyond that it is a robot, and the real messages would drown. */
const flooded = async (table: typeof messages | typeof subscribers, most: number, address?: string) => {
  const [n] = await (await getDb()).select({ all: sql<number>`count(*)::int` }).from(table).where(sql`${table.createdAt} > now() - interval '1 hour' ${address ? sql`and ${eq(table.email, address)}` : sql``}`);
  return n.all >= most;
};

export async function joinList(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true, text: copy.signup.done };
  const data = signup.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, text: copy.form.email, fields: ["email"] };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    if (await flooded(subscribers, 60)) return { ok: false, text: copy.form.slow };
    await (await getDb()).insert(subscribers).values(data.data).onConflictDoNothing();
    return { ok: true, text: copy.signup.done }; // same answer for new and known addresses, so nobody can test who is on the list
  } catch (error) {
    console.error("Sign-up failed", error);
    return { ok: false, text: copy.form.failed };
  }
}

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true, text: copy.contact.done };
  const data = contact.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, text: copy.form.invalid, fields: data.error.issues.map((i) => String(i.path[0])) };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    if (await flooded(messages, 40) || await flooded(messages, 4, data.data.email)) return { ok: false, text: copy.form.slow };
    await (await getDb()).insert(messages).values(data.data);
    return { ok: true, text: copy.contact.done };
  } catch (error) {
    console.error("Contact message failed", error);
    return { ok: false, text: copy.form.failed };
  }
}

const why = (p: Problem) => {
  const c = copy.checkout.problem;
  return p.problem !== "short" ? c[p.problem] : (p.left ? c.short : c.out).replace("{name}", p.name).replace("{n}", String(p.left));
};

/** Runs after the answer has been sent, so an email can never slow down or break an order. */
const tellCustomers = (db: Db) => mailCustomers(db).catch((error) => console.error("Order emails failed", error));

/** Checks everything again on the server, saves the order and holds its pouches. Nothing the browser says about money is trusted. */
export async function placeOrder(input: PlaceInput): Promise<PlaceResult> {
  const sent = placeShape.safeParse(input);
  if (!sent.success) return { ok: false, text: copy.form.failed };
  const { market, form, bag, total, requestId, replaces, save } = sent.data, checked = checkoutSchema(market).safeParse(form);
  if (!checked.success) return { ok: false, text: copy.checkout.fix, fields: Object.fromEntries(checked.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()) };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    const db = await getDb(), saved = await createOrder(db, { requestId, market, form: checked.data, bag, total, replaces });
    if ("problem" in saved) {
      updateTag(CATALOGUE_TAG); // the page was showing an old price or stock number
      return { ok: false, late: saved.problem === "late", text: why(saved) };
    }
    if (save) {
      // A profile that cannot be saved must never stop an order.
      try { const who = await currentCustomer(); if (who) await saveDetails(db, who.id, market, checked.data); } catch (error) { console.error("Could not save details from checkout", error); }
    }
    if (saved.status !== "awaiting_payment") return { ok: true, order: saved.order }; // paid already, and the browser missed the answer
    if (paymentsOn()) {
      const p = await startPayment(db, saved.order);
      return { ok: true, order: saved.order, pay: { key: keyId(), gatewayOrder: p.gatewayOrder, amount: p.amount, currency: p.currency, number: saved.order.number, seconds: Math.floor((saved.holdUntil.getTime() - Date.now()) / 1000) } };
    }
    // No Razorpay keys on this computer: count the order as paid, so the shop can still be tried.
    const paid = await payOrder(db, saved.order.number, "demo");
    if (paid === "short" || paid === "unknown") return { ok: false, text: copy.form.failed };
    updateTag(CATALOGUE_TAG);
    after(() => tellCustomers(db));
    return { ok: true, order: saved.order };
  } catch (error) {
    console.error("Order failed", error);
    return { ok: false, text: copy.form.failed };
  }
}

const receipt = z.object({ number: z.string().max(20), paymentId: z.string().max(60), signature: z.string().max(200) });
/** The browser says it paid. Razorpay's signature proves it, and the payment itself is read back from Razorpay. */
export async function confirmPayment(input: z.infer<typeof receipt>): Promise<"paid" | "refunded" | "waiting"> {
  const data = receipt.safeParse(input);
  if (!data.success) return "waiting";
  try {
    const db = await getDb(), gatewayOrder = await gatewayOrderOf(db, data.data.number);
    if (!gatewayOrder || !checkPayment(gatewayOrder, data.data.paymentId, data.data.signature)) return "waiting";
    const result = await settle(db, data.data.paymentId);
    if (result === "paid") { updateTag(CATALOGUE_TAG); after(() => tellCustomers(db)); }
    return result === "ignored" ? "waiting" : result;
  } catch (error) {
    console.error("Payment check failed", error); // the webhook will finish it
    return "waiting";
  }
}

/** Asked again every few seconds while someone watches the tracking page. */
export async function orderProgress(numbers: string[]): Promise<Record<string, Progress>> {
  const data = z.array(z.string().regex(/^VY-[A-Z0-9]{6}$/)).max(10).safeParse(numbers);
  if (!data.success) return {};
  try { return await readProgress(await getDb(), data.data); } catch (error) { console.error("Could not read progress", error); return {}; }
}

const lookup = z.object({ number: z.string().max(20), email });
export async function lookUpOrder(number: string, typed: string): Promise<{ order: Order } | { text: string }> {
  const data = lookup.safeParse({ number, email: typed });
  if (!data.success) return { text: copy.form.email };
  try {
    const order = await findOrder(await getDb(), tidyNumber(data.data.number), data.data.email);
    return order ? { order } : { text: copy.track.missing };
  } catch (error) {
    console.error("Order lookup failed", error);
    return { text: copy.form.failed };
  }
}
