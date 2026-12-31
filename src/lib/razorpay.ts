import { createHmac, timingSafeEqual } from "node:crypto";
import type { Market } from "./markets";

/** Server only: this file reads the secret keys. The browser is only ever given the public key id. */
const env = (name: string) => process.env[name]?.trim() || undefined;
/** Test keys only. This shop is a demo, so a live key is refused rather than charging someone for fruit that never comes. */
export const paymentsOn = () => Boolean(env("RAZORPAY_KEY_ID")?.startsWith("rzp_test_") && env("RAZORPAY_KEY_SECRET"));
export const keyId = () => env("RAZORPAY_KEY_ID") ?? "";

export type Payment = { id: string; order_id: string | null; amount: number; amount_refunded?: number; currency: string; status: string; error_description?: string | null };
export type Charge = { currency: string; amount: number };
export class RazorpayError extends Error { constructor(readonly status: number, message: string) { super(message); } }

async function call<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12_000),
    headers: { Authorization: `Basic ${Buffer.from(`${keyId()}:${env("RAZORPAY_KEY_SECRET")}`).toString("base64")}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => null) as (T & { error?: { description?: string } }) | null;
  if (!response.ok || !data) throw new RazorpayError(response.status, data?.error?.description ?? `Razorpay answered ${response.status}`);
  return data;
}

/** SAMPLE rate, used only when the Razorpay account cannot take dinars. */
export const RUPEES_PER_DINAR = 285;
/** Fils and paise are already the smallest units, which is what Razorpay wants. */
export const charge = (total: number, market: Market): Charge => (market === "kw" ? { currency: "KWD", amount: total } : { currency: "INR", amount: total });
export const inRupees = (fils: number): Charge => ({ currency: "INR", amount: Math.round((fils * RUPEES_PER_DINAR) / 10) });

export const makeGatewayOrder = (c: Charge, number: string) => call<{ id: string }>("/orders", { ...c, receipt: number, notes: { shop: "veyra", order: number } });
export const readPayment = (id: string) => call<Payment>(`/payments/${encodeURIComponent(id)}`);
export const capture = (p: Payment) => call<Payment>(`/payments/${encodeURIComponent(p.id)}/capture`, { amount: p.amount, currency: p.currency });
export const refund = (id: string) => call<{ id: string; status: string }>(`/payments/${encodeURIComponent(id)}/refund`, { notes: { shop: "veyra" } });

const signed = (secret: string | undefined, text: string, signature: string) => {
  if (!secret) return false;
  const ours = Buffer.from(createHmac("sha256", secret).update(text).digest("hex")), theirs = Buffer.from(signature);
  return ours.length === theirs.length && timingSafeEqual(ours, theirs);
};
/** Proof that the "I paid" message from a browser really came from Razorpay. */
export const checkPayment = (gatewayOrder: string, paymentId: string, signature: string) => signed(env("RAZORPAY_KEY_SECRET"), `${gatewayOrder}|${paymentId}`, signature);
/** The webhook has its own secret, so nobody else can post "paid" to it. */
export const checkWebhook = (body: string, signature: string) => signed(env("RAZORPAY_WEBHOOK_SECRET"), body, signature);
