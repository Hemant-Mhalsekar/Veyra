import type { PayWith } from "@/lib/order";

export type Paid = { razorpay_payment_id: string; razorpay_signature: string };
type Options = Record<string, unknown>;
type Gateway = new (options: Options) => { open(): void };
const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const gateway = () => (window as unknown as { Razorpay?: Gateway }).Razorpay;

let loading: Promise<void> | null = null;
/** Loaded only on the checkout page. Can be asked for again after a failed try. */
export function loadRazorpay() {
  if (gateway()) return Promise.resolve();
  loading ??= new Promise<void>((done, fail) => {
    const s = document.createElement("script");
    s.src = SCRIPT; s.onload = () => done(); s.onerror = () => { loading = null; s.remove(); fail(new Error("Razorpay did not load")); };
    document.head.append(s);
  });
  return loading;
}

/** Opens Razorpay's own window. Resolves with the payment, or null when it was closed without paying. */
export async function askToPay(pay: PayWith, who: { name: string; email: string; contact: string }): Promise<Paid | null> {
  await loadRazorpay();
  return new Promise((done) => new (gateway()!)({
    key: pay.key, order_id: pay.gatewayOrder, amount: pay.amount, currency: pay.currency, name: "Veyra", description: pay.number,
    prefill: who, theme: { color: "#0e2f22" }, timeout: Math.max(30, pay.seconds),
    handler: (paid: Paid) => done(paid), modal: { ondismiss: () => done(null), escape: true },
  }).open());
}
