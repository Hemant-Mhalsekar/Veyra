import { z } from "zod";
import type { Item } from "./catalogue-query";
import type { CartLine } from "./cart-logic";
import { MAX_PER_LINE, priceCart } from "./cart-logic";
import type { Market } from "./markets";

/** SAMPLE delivery prices in fils and paise. The dashboard will own these numbers. */
export const DELIVERY: Record<Market, { fee: number; freeFrom: number }> = {
  kw: { fee: 1000, freeFrom: 10000 },
  in: { fee: 8000, freeFrom: 150000 },
};
export const deliveryFee = (subtotal: number, market: Market) => (subtotal >= DELIVERY[market].freeFrom ? 0 : DELIVERY[market].fee);

export type Field = { name: string; label: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email"; hint?: string; optional?: boolean; wide?: boolean };
/** Each country writes an address its own way, so each has its own fields. */
export const ADDRESS: Record<Market, Field[]> = {
  kw: [
    { name: "area", label: "Area", autoComplete: "address-level2" }, { name: "block", label: "Block", inputMode: "numeric" },
    { name: "street", label: "Street", autoComplete: "address-line1" }, { name: "building", label: "House or building" },
    { name: "floor", label: "Floor and flat", optional: true, wide: true },
  ],
  in: [
    { name: "line", label: "Flat, building and street", autoComplete: "street-address", wide: true }, { name: "city", label: "City", autoComplete: "address-level2" },
    { name: "state", label: "State", autoComplete: "address-level1" }, { name: "pin", label: "PIN code", autoComplete: "postal-code", inputMode: "numeric" },
  ],
};
export const CONTACT: Field[] = [
  { name: "name", label: "Full name", autoComplete: "name", wide: true },
  { name: "phone", label: "Mobile number", autoComplete: "tel-national", inputMode: "tel" },
  { name: "email", label: "Email", autoComplete: "email", inputMode: "email" },
];
export const DIAL: Record<Market, string> = { kw: "+965", in: "+91" };

const text = (message: string) => z.string().trim().min(1, message).max(120);
/** Keeps only the digits people actually typed, and drops their own country code. */
const phone = (market: Market) => z.string().transform((v) => v.replace(/\D/g, "").replace(market === "kw" ? /^(00)?965(?=\d{8}$)/ : /^(00)?(91|0)(?=\d{10}$)/, ""))
  .refine((v) => (market === "kw" ? /^[24569]\d{7}$/ : /^[6-9]\d{9}$/).test(v), market === "kw" ? "Enter an 8-digit Kuwait number" : "Enter a 10-digit Indian mobile number");

const person = (market: Market) => ({ name: text("Enter your name"), phone: phone(market) });
const mail = { email: z.string().trim().pipe(z.email("Enter a valid email address")) };
const kuwait = { area: text("Enter your area"), block: text("Enter your block"), street: text("Enter your street"), building: text("Enter your house or building"), floor: z.string().trim().max(120).optional() };
const india = { line: text("Enter your address"), city: text("Enter your city"), state: text("Enter your state"), pin: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code") };
export const checkoutSchema = (market: Market) => (market === "kw" ? z.object({ ...person(market), ...mail, ...kuwait }) : z.object({ ...person(market), ...mail, ...india }));
/** The same details without the email, for the profile page. */
export const profileSchema = (market: Market) => (market === "kw" ? z.object({ ...person(market), ...kuwait }) : z.object({ ...person(market), ...india }));
/** What the browser knows about the signed-in customer. `saved` has one address and phone number per country. */
export type Me = { email: string; name: string; saved: Partial<Record<Market, Record<string, string>>>; orders: Order[] };
export type Saving = { ok: boolean; text: string; fields?: Record<string, string> };

export type OrderLine = { sku: string; slug: string; name: string; label: string; image: string; model: string | null; quantity: number; total: number };
export type Order = { number: string; market: Market; placedAt: number; name: string; phone: string; address: string; lines: OrderLine[]; subtotal: number; delivery: number; total: number };

/** Turns a checked form and a bag into an order. Prices come from the catalogue, never from the page. */
export function makeOrder(form: Record<string, string | undefined>, bag: CartLine[], items: Item[], market: Market, number: string, placedAt: number): Order {
  const { rows, subtotal } = priceCart(bag, items, market), delivery = deliveryFee(subtotal, market);
  return {
    number, market, placedAt, name: form.name ?? "", phone: form.phone ?? "", subtotal, delivery, total: subtotal + delivery,
    address: ADDRESS[market].map((f) => (form[f.name] ? (["block", "street"].includes(f.name) && market === "kw" ? `${f.label} ${form[f.name]}` : form[f.name]) : "")).filter(Boolean).join(", "),
    lines: rows.map(({ item, quantity, total }) => ({ sku: item.sku, slug: item.slug, name: item.name, label: item.label, image: item.image, model: item.model, quantity, total })),
  };
}
export function orderNumber() {
  const letters = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0, O, 1 or I, so it can be read out loud
  return `VY-${[...crypto.getRandomValues(new Uint8Array(6))].map((n) => letters[n % letters.length]).join("")}`;
}

/** Simulated courier: minutes after the order until each step. Real steps will come from the dashboard. */
export const STEPS = [{ name: "Order placed", after: 0 }, { name: "Packed", after: 1 }, { name: "On the way", after: 3 }, { name: "Delivered", after: 8 }] as const;
export const stepAt = (placedAt: number, now: number) => STEPS.findLastIndex((s) => now - placedAt >= s.after * 60_000);

/** What the browser sends. The total is only compared, never trusted: it catches a price that changed while someone was typing. */
export const placeShape = z.object({
  requestId: z.uuid(), market: z.enum(["kw", "in"]), total: z.number().int(), replaces: z.uuid().optional(), save: z.boolean().optional(),
  form: z.record(z.string().max(20), z.string().max(200)),
  bag: z.array(z.object({ sku: z.string().max(60), quantity: z.number().int().min(1).max(MAX_PER_LINE) })).min(1).max(30)
    .refine((bag) => new Set(bag.map((l) => l.sku)).size === bag.length),
});
export type PlaceInput = z.infer<typeof placeShape>;
/** Everything the browser needs to open the payment window. */
export type PayWith = { key: string; gatewayOrder: string; amount: number; currency: string; number: string; seconds: number };
export type PlaceResult = { ok: true; order: Order; pay?: PayWith } | { ok: false; late?: boolean; text: string; fields?: Record<string, string> };

/** "vy abc 123" and "VY-ABC123" are the same order. */
export const tidyNumber = (typed: string) => `VY-${typed.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^VY/, "")}`;

const orderShape = z.object({
  number: z.string(), market: z.enum(["kw", "in"]), placedAt: z.number(), name: z.string(), phone: z.string(), address: z.string(),
  lines: z.array(z.object({ sku: z.string(), slug: z.string(), name: z.string(), label: z.string(), image: z.string(), model: z.string().nullable(), quantity: z.number().int(), total: z.number().int() })),
  subtotal: z.number().int(), delivery: z.number().int(), total: z.number().int(),
});
export function parseOrders(raw: string | null): Order[] {
  try { return z.array(orderShape).parse(JSON.parse(raw ?? "[]")); } catch { return []; }
}
