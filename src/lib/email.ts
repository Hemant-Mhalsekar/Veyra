import { formatMoney, type Market } from "./markets";

/** Server only: reads the Brevo key. */
const env = (name: string) => process.env[name]?.trim() || undefined;
/** On your own computer the code is printed in the terminal instead, so sign-in can be tried without Brevo. */
const printed = () => process.env.NODE_ENV !== "production" && !env("BREVO_API_KEY");
export const emailOn = () => Boolean(env("BREVO_API_KEY") && env("BREVO_SENDER")) || printed();

/** People type their own names and addresses, so nothing of theirs goes into an email unescaped. */
const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const frame = (inside: string) => `<div style="background:#f3e8cf;padding:32px 16px;font-family:Arial,sans-serif;color:#052c1f"><div style="max-width:460px;margin:auto;background:#fffaf0;border-radius:24px;padding:32px"><p style="margin:0 0 20px;font-size:20px;letter-spacing:3px;color:#0e2f22;text-align:center"><b>VEYRA</b></p>${inside}</div></div>`;

async function post(to: string, subject: string, textContent: string, htmlContent: string) {
  if (printed()) { console.info(`\n  Email to ${to}: ${subject}\n  ${textContent.replaceAll("\n", "\n  ")}\n`); return; }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { "api-key": env("BREVO_API_KEY")!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "Veyra", email: env("BREVO_SENDER") }, to: [{ email: to }], subject, textContent, htmlContent }),
  });
  if (!response.ok) throw new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

const send = (to: string, subject: string, title: string, big: string, line: string) => post(to, subject, `${title} ${big}`.trim() + `\n\n${line}`,
  frame(`<div style="text-align:center"><p style="font-size:16px">${title}</p>${big ? `<p style="margin:0;font-size:38px;letter-spacing:8px;font-weight:bold">${big}</p>` : ""}<p style="font-size:14px;color:#3f5a4e">${line}</p></div>`));

const host = env("VERCEL_PROJECT_PRODUCTION_URL"), SITE = host ? `https://${host}` : "http://localhost:3000";
type MailOrder = { number: string; name: string; address: string; market: Market; subtotal: number; delivery: number; total: number; courier: string | null; trackingCode: string | null; refund: boolean; lines: { name: string; label: string; quantity: number; total: number }[] };

/** One email per step. All of them say that this is a demo shop, so nobody waits at the door for fruit. */
export function orderMail(step: "paid" | "on_the_way" | "delivered" | "cancelled", o: MailOrder) {
  const first = o.name.trim().split(/\s+/)[0] || "there", parcel = o.courier ? `Sent with ${o.courier}${o.trackingCode ? `, tracking number ${o.trackingCode}` : ""}.` : "";
  const say = {
    paid: { subject: `We've got your order ${o.number}`, title: `Thank you, ${first}.`, text: "Your order is in, and your pouches are being packed next.", button: "Follow your order", path: "/track" },
    on_the_way: { subject: `Your order ${o.number} is on the way`, title: `It's on the way, ${first}.`, text: `Your pouches have left the shelf. ${parcel}`.trim(), button: "Follow your order", path: "/track" },
    delivered: { subject: `Your order ${o.number} has arrived`, title: `Time to crunch, ${first}.`, text: "Your order was delivered. Close the pouch well after opening, so it stays crisp. If you have an account, you can tell others how it tastes.", button: "Write a review", path: "/account" },
    cancelled: { subject: `Your order ${o.number} was cancelled`, title: `Your order was cancelled, ${first}.`, text: o.refund ? `We're sending ${formatMoney(o.total, o.market)} back the way you paid. Banks can take a few days to show it.` : "You haven't been charged.", button: "Back to the shop", path: "/shop" },
  }[step];
  const demo = "Veyra is a demo shop. Payments are tests, and nothing is really shipped.", rows = o.lines.map((l) => [`${l.quantity} × ${l.name}, ${l.label}`, formatMoney(l.total, o.market)]);
  const sums = [["Delivery", o.delivery ? formatMoney(o.delivery, o.market) : "Free"], ["Total", formatMoney(o.total, o.market)]], list = step === "paid" || step === "on_the_way";
  const row = ([a, b]: string[], strong = false) => `<tr style="${strong ? "font-weight:bold" : ""}"><td style="padding:6px 12px 6px 0;border-top:1px solid #e6dcc2">${safe(a)}</td><td style="padding:6px 0;border-top:1px solid #e6dcc2;text-align:right;white-space:nowrap">${safe(b)}</td></tr>`;
  return {
    subject: say.subject,
    text: [say.title, say.text, `Order ${o.number}`, ...(list ? [[...rows, ...sums].map(([a, b]) => `${a}: ${b}`).join("\n"), `To: ${o.address}`] : []), `${say.button}: ${SITE}${say.path}`, demo].join("\n\n"),
    html: frame(`<h1 style="margin:0;font-size:24px">${safe(say.title)}</h1><p style="font-size:16px;line-height:1.5">${safe(say.text)}</p><p style="font-size:14px;color:#3f5a4e">Order <b>${safe(o.number)}</b></p>${list ? `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map((r) => row(r)).join("")}${row(sums[0])}${row(sums[1], true)}</table><p style="font-size:14px;color:#3f5a4e">To: ${safe(o.address)}</p>` : ""}<p style="margin:24px 0"><a href="${SITE}${say.path}" style="background:#d4c26a;color:#052c1f;padding:13px 24px;border-radius:99px;font-weight:bold;text-decoration:none;display:inline-block">${say.button}</a></p><p style="margin:0;font-size:12px;color:#5d7468">${demo}</p>`),
  };
}
export async function sendOrderMail(to: string, step: Parameters<typeof orderMail>[0], o: MailOrder) { const m = orderMail(step, o); await post(to, m.subject, m.text, m.html); }

export const sendCode = (to: string, code: string, minutes: number, what: "signup" | "reset" | "admin") => what === "signup"
  ? send(to, `${code} is your Veyra code`, "Your code to finish signing up:", code, `It works for ${minutes} minutes. If you didn't sign up for Veyra, you can ignore this email.`)
  : what === "admin" ? send(to, `${code} opens the Veyra dashboard`, "Your code for the dashboard:", code, `It works for ${minutes} minutes. If this wasn't you, someone knows your password: change it now.`)
  : send(to, `${code} is your Veyra code`, "Your code to set a new password:", code, `It works for ${minutes} minutes. If you didn't ask for it, ignore this email and your password stays the same. Never share this code.`);
/** Sent instead of a code when the email already has an account. The page itself does not give that away. */
export const sendKnown = (to: string) => send(to, "You already have a Veyra account", "You already have an account.", "", "Someone, probably you, tried to sign up with this email. Sign in with your password, or choose “Forgot password?” on the sign-in page.");
