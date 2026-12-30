"use server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb, hasDatabase } from "@/db";
import { createOrder, findOrder, payOrder, type Problem } from "@/db/orders";
import { messages, subscribers } from "@/db/schema";
import { copy } from "@/content/en";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { MARKET_CODES } from "@/lib/markets";
import { checkoutSchema, placeShape, tidyNumber, type Order, type PlaceInput, type PlaceResult } from "@/lib/order";

export type FormState = { ok: boolean; text: string; fields?: string[] } | null;

const email = z.email().max(200).transform((v) => v.trim());
const market = z.enum(MARKET_CODES as ["kw", "in"]).catch("kw");
const signup = z.object({ email, market });
const contact = z.object({ name: z.string().trim().min(1).max(100), email, body: z.string().trim().min(1).max(3000), market });

/** People never see the "website" field, so only bots fill it in. */
const isBot = (form: FormData) => Boolean(form.get("website"));
/** Without a real database, messages would vanish on the next restart, so say so instead of pretending. */
const closed = () => process.env.NODE_ENV === "production" && !hasDatabase();

export async function joinList(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true, text: copy.signup.done };
  const data = signup.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, text: copy.form.email, fields: ["email"] };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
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

/** Checks everything again on the server, saves the order and holds its pouches. Nothing the browser says about money is trusted. */
export async function placeOrder(input: PlaceInput): Promise<PlaceResult> {
  const sent = placeShape.safeParse(input);
  if (!sent.success || sent.data.website) return { ok: false, text: copy.form.failed };
  const { market, form, bag, total, requestId } = sent.data, checked = checkoutSchema(market).safeParse(form);
  if (!checked.success) return { ok: false, text: copy.checkout.fix, fields: Object.fromEntries(checked.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()) };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    const db = await getDb(), saved = await createOrder(db, { requestId, market, form: checked.data, bag, total });
    if ("problem" in saved) {
      updateTag(CATALOGUE_TAG); // the page was showing an old price or stock number
      return { ok: false, text: why(saved) };
    }
    // Razorpay goes here. Until then every order counts as paid, and no money moves.
    const paid = await payOrder(db, saved.order.number, "demo");
    if (paid === "short" || paid === "unknown") return { ok: false, text: copy.form.failed };
    updateTag(CATALOGUE_TAG);
    return { ok: true, order: saved.order };
  } catch (error) {
    console.error("Order failed", error);
    return { ok: false, text: copy.form.failed };
  }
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
