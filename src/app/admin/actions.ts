"use server";
import { refresh, updateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { hasDatabase, getDb } from "@/db";
import { addBatch, addProduct, cancelOrder, changeStock, dropMessage, dropSubscriber, eraseOrder, markMessage, moveOrder, refundOrder, saveProduct, STOCK_REASONS, type Done, type Photo } from "@/db/admin";
import { checkSignIn, CODE_MINUTES, finishAdmin, makeCode, tidyEmail } from "@/db/customers";
import { judgeReview } from "@/db/reviews";
import { reviews } from "@/db/schema";
import { mailCustomers } from "@/db/mail";
import type { Db } from "@/db/types";
import { adminDb, adminEmail, endAdmin, startAdmin } from "@/lib/admin";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { emailOn, sendCode } from "@/lib/email";
import { parseMoney } from "@/lib/markets";
import { ORDER_STATUS } from "@/lib/order";
import { REVIEWS_TAG } from "@/lib/reviews";

export type Said = { ok: boolean; text: string };
const no = (text: string): Said => ({ ok: false, text }), yes = (text: string): Said => ({ ok: true, text });
const WHY: Record<Exclude<Done, "ok">, string> = { changed: "This changed a moment ago. The page now shows the latest.", missing: "That no longer exists.", stock: "There aren't that many on the shelf.", taken: "That batch name is already used for this product." };

/** Runs a change for the owner only, and shows the new state afterwards. */
async function change(run: (db: Db) => Promise<Said | Done | void>, done: string, shop = false): Promise<Said> {
  const db = await adminDb();
  if (!db) return no("You've been signed out. Reload the page and sign in again.");
  try {
    const r = await run(db), said = !r || r === "ok" ? yes(done) : typeof r === "string" ? no(WHY[r]) : r;
    if (shop && said.ok) updateTag(CATALOGUE_TAG);
    refresh();
    after(() => mailCustomers(db).catch((error) => console.error("Order emails failed", error)));
    return said;
  } catch (error) {
    console.error("Dashboard change failed", error);
    return no("Something went wrong. Nothing was changed.");
  }
}
const read = (form: FormData) => Object.fromEntries([...form].map(([k, v]) => [k, String(v)]));
const bad = (error: z.ZodError) => no(error.issues[0].message);

/* ---------- Getting in ---------- */

const ATTEMPT = "veyra_admin_attempt", attemptCookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin" } as const;
const NO_MATCH = "That email and password don't match.";

export async function adminPassword(form: FormData): Promise<Said> {
  const d = read(form), owner = adminEmail();
  if (!owner) return no("The dashboard isn't set up yet. Add ADMIN_EMAIL to the server's settings.");
  if (process.env.NODE_ENV === "production" && !hasDatabase()) return no("No database is connected.");
  if (!emailOn()) return no("Email isn't set up, so the code can't be sent.");
  try {
    const h = await headers(), from = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown", db = await getDb();
    const who = await checkSignIn(db, d.email ?? "", (d.password ?? "").slice(0, 200), from);
    if (who === "slow") return no("Too many tries. Please wait 15 minutes.");
    // A customer with a correct password hears the same as anyone else.
    if (who === "wrong" || tidyEmail(d.email) !== owner) return no(NO_MATCH);
    const made = await makeCode(db, owner, from, { purpose: "admin" });
    if (!made) return no("That's a lot of codes. Please wait 15 minutes.");
    await sendCode(owner, made.code, CODE_MINUTES, "admin");
    (await cookies()).set(ATTEMPT, made.attempt, { ...attemptCookie, maxAge: CODE_MINUTES * 60 });
    return yes("We emailed you a code.");
  } catch (error) { console.error("Admin sign-in failed", error); return no("Something went wrong. Please try again."); }
}
export async function adminCode(form: FormData): Promise<Said> {
  const jar = await cookies(), attempt = jar.get(ATTEMPT)?.value, code = String(form.get("code")).replace(/\D/g, "");
  if (!attempt) return no("That code no longer works. Go back and ask for a new one.");
  const result = await finishAdmin(await getDb(), attempt, code);
  if (typeof result === "string") return no(result === "wrong" ? "That code isn't right." : "That code no longer works. Go back and ask for a new one.");
  await startAdmin(result.session);
  jar.set(ATTEMPT, "", { ...attemptCookie, maxAge: 0 });
  redirect("/admin");
}
export async function adminLeave() { await endAdmin(); redirect("/admin/login"); }

/* ---------- Orders ---------- */

const orderForm = z.object({ number: z.string().regex(/^VY-[A-Z0-9]{6}$/), from: z.enum(ORDER_STATUS) });
const words = (max: number) => z.string().trim().max(max, `Please keep it under ${max} characters.`).optional();

export async function stepOrder(form: FormData): Promise<Said> {
  const d = orderForm.extend({ back: z.string().optional(), courier: words(60), trackingCode: words(60) }).safeParse(read(form));
  if (!d.success) return bad(d.error);
  return change((db) => moveOrder(db, d.data.number, d.data.from, d.data.back === "1", d.data), d.data.back === "1" ? "Moved back." : "Moved on. The customer sees it now, and hears about the important steps by email.");
}
export async function stopOrder(form: FormData): Promise<Said> {
  const d = orderForm.extend({ restock: z.string().optional() }).safeParse(read(form));
  if (!d.success) return bad(d.error);
  return change(async (db) => {
    const r = await cancelOrder(db, d.data.number, d.data.from, d.data.restock === "on");
    if (r !== "ok") return r;
    const money = await refundOrder(db, d.data.number);
    return money === "failed" ? no("Cancelled, but Razorpay didn't take the refund. Press “Send the refund” to try again.") : yes(money === "refunded" ? "Cancelled, and the refund is on its way." : "Cancelled. There was no payment to refund.");
  }, "", true);
}
export async function payBack(form: FormData): Promise<Said> {
  const d = orderForm.pick({ number: true }).safeParse(read(form));
  if (!d.success) return bad(d.error);
  return change(async (db) => { const r = await refundOrder(db, d.data.number); return r === "failed" ? no("Razorpay still refused. The reason is shown next to the payment.") : yes(r === "refunded" ? "The refund is on its way." : "Nothing left to refund."); }, "");
}
export async function erase(form: FormData): Promise<Said> {
  const d = orderForm.pick({ number: true }).safeParse(read(form));
  return d.success ? change((db) => eraseOrder(db, d.data.number), "The customer's details are gone.") : bad(d.error);
}

/* ---------- Products and stock ---------- */

const id = z.coerce.number().int().positive(), line = (what: string, max: number) => z.string().trim().min(1, `${what} can't be empty.`).max(max, `${what} is too long.`);
const productForm = z.object({ id, name: line("The name", 80), shortName: line("The short name", 30), tagline: line("The tagline", 90), description: line("The description", 400), kw: z.string(), in: z.string(), active: z.string().optional(), photo: z.string().max(900_000, "That photo is too big.").optional() });

/** Looks at the first bytes, not at what the browser claims. SVG is left out on purpose: it can carry scripts. */
function readPhoto(sent: string | undefined): Photo | null {
  const data = Buffer.from((sent ?? "").split(",")[1] ?? "", "base64"), starts = (hex: string) => data.subarray(0, hex.length / 2).toString("hex") === hex;
  const type = starts("89504e470d0a1a0a") ? "image/png" : starts("ffd8ff") ? "image/jpeg" : starts("52494646") && data.subarray(8, 12).toString("latin1") === "WEBP" ? "image/webp" : null;
  return type && data.length <= 650_000 ? { type, data } : null;
}
const freshForm = productForm.omit({ id: true }).extend({ ingredients: line("The ingredients", 200), grams: z.coerce.number("Type the weight.").int("Type a whole number of grams.").min(1, "Type the weight.").max(5000, "That's too heavy."), colour: z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a colour.") });
export async function newProduct(form: FormData): Promise<Said> {
  const d = freshForm.safeParse(read(form));
  if (!d.success) return bad(d.error);
  const kw = parseMoney(d.data.kw, "kw"), rupees = parseMoney(d.data.in, "in"), photo = readPhoto(d.data.photo);
  if (!kw) return no("Write the Kuwait price like 2.250.");
  if (!rupees) return no("Write the India price like 620.");
  if (!photo) return no("Choose a photo first, as JPG, PNG or WebP.");
  const { name, shortName, tagline, description, ingredients, grams, colour, active } = d.data;
  return change(async (db) => { const r = await addProduct(db, { name, shortName, tagline, description, ingredients, grams, colour, photo, active: active === "on", price: { kw, in: rupees } }); return r === "name" ? no("There's already a product with that name. Choose another.") : r; }, "Added. Now add a delivery on the Stock page.", true);
}
export async function editProduct(form: FormData): Promise<Said> {
  const d = productForm.safeParse(read(form));
  if (!d.success) return bad(d.error);
  const kw = parseMoney(d.data.kw, "kw"), rupees = parseMoney(d.data.in, "in");
  if (!kw) return no("Write the Kuwait price like 2.250.");
  if (!rupees) return no("Write the India price like 620.");
  const { name, shortName, tagline, description, active } = d.data, photo = d.data.photo ? readPhoto(d.data.photo) : undefined;
  if (photo === null) return no("That photo can't be used. Choose a JPG, PNG or WebP.");
  return change((db) => saveProduct(db, d.data.id, { photo, name, shortName, tagline, description, active: active === "on", price: { kw, in: rupees } }), "Saved. The shop shows it now.", true);
}

const batchForm = z.object({ variantId: id, market: z.enum(["kw", "in"]), lot: line("The batch name", 30), expiresOn: z.iso.date("Choose the expiry date."), quantity: z.coerce.number("Type how many came in.").int("Type a whole number.").min(1, "Type how many came in.").max(100_000, "That's too many.") });
export async function newBatch(form: FormData): Promise<Said> {
  const d = batchForm.safeParse(read(form));
  if (!d.success) return bad(d.error);
  if (d.data.expiresOn <= new Date().toISOString().slice(0, 10)) return no("That expiry date has already passed.");
  return change((db) => addBatch(db, d.data), "Added to the shelf.", true);
}
const stockForm = z.object({ batchId: id, direction: z.enum(["add", "take"]), quantity: z.coerce.number("Type a number.").int("Type a whole number.").min(1, "Type a number above 0.").max(100_000, "That's too many."), reason: z.enum(STOCK_REASONS), why: words(120) });
export async function countStock(form: FormData): Promise<Said> {
  const d = stockForm.safeParse(read(form));
  if (!d.success) return bad(d.error);
  const { batchId, direction, quantity, reason, why } = d.data;
  return change((db) => changeStock(db, batchId, direction === "add" ? quantity : -quantity, reason, why ?? ""), "Stock updated.", true);
}

/* ---------- Reviews ---------- */

const verdict = z.object({ id, status: z.enum(["shown", "hidden"]) });
export async function setReview(form: FormData): Promise<Said> {
  const d = verdict.safeParse(read(form));
  return d.success ? change(async (db) => { const r = await judgeReview(db, d.data.id, d.data.status); updateTag(REVIEWS_TAG); return r; }, d.data.status === "shown" ? "It's in the shop now." : "Hidden.") : bad(d.error);
}
export async function deleteReview(form: FormData): Promise<Said> {
  const d = z.object({ id }).safeParse(read(form));
  return d.success ? change(async (db) => { await db.delete(reviews).where(eq(reviews.id, d.data.id)); updateTag(REVIEWS_TAG); }, "Deleted.") : bad(d.error);
}

/* ---------- Messages and email list ---------- */

const one = z.object({ id, done: z.string().optional() });
export async function finishMessage(form: FormData): Promise<Said> { const d = one.safeParse(read(form)); return d.success ? change(async (db) => { await markMessage(db, d.data.id, d.data.done === "1"); }, "") : bad(d.error); }
export async function deleteMessage(form: FormData): Promise<Said> { const d = one.safeParse(read(form)); return d.success ? change((db) => dropMessage(db, d.data.id), "Deleted.") : bad(d.error); }
export async function deleteSubscriber(form: FormData): Promise<Said> { const d = one.safeParse(read(form)); return d.success ? change((db) => dropSubscriber(db, d.data.id), "Removed.") : bad(d.error); }
