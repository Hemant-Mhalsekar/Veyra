"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { confirmPayment, placeOrder } from "@/app/actions";
import { copy } from "@/content/en";
import { askToPay, loadRazorpay } from "@/fx/razorpay";
import { priceCart } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney } from "@/lib/markets";
import { ADDRESS, checkoutSchema, CONTACT, deliveryFee, DIAL } from "@/lib/order";
import { FieldInput as Input } from "./field-input";
import { cart, loadMe, orderBook, useCart, useMarket, useMe } from "./store";

type Errors = Record<string, string>;

export function Checkout({ items, pays }: { items: Item[]; pays: boolean }) {
  const market = useMarket(), bag = useCart(), router = useRouter(), c = copy.checkout, [errors, setErrors] = useState<Errors>({}), [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), [stage, setStage] = useState(""), [pending, setPending] = useState(""), request = useRef({ id: "", what: "" }), me = useMe(), formRef = useRef<HTMLFormElement>(null);
  const { rows, subtotal, ok } = priceCart(bag, items, market), fee = deliveryFee(subtotal, market);

  // Next keeps this page alive in the background, so leaving it has to reset it for the next order.
  useEffect(() => () => { request.current = { id: "", what: "" }; setBusy(false); }, []);
  useEffect(() => { if (pays) loadRazorpay().catch(() => undefined); }, [pays]); // tried again when paying
  // Fills in what the profile knows, and never touches something already typed. The phone number changes with the country.
  useEffect(() => {
    if (!me) return;
    const known: Record<string, string> = { name: me.name, email: me.email, ...me.saved[market] }, others = Object.entries(me.saved).filter(([m]) => m !== market).map(([, s]) => s.phone);
    for (const input of formRef.current?.querySelectorAll("input") ?? []) {
      if (input.name === "phone" && others.includes(input.value)) input.value = "";
      if (!input.value && known[input.name]) input.value = known[input.name];
    }
  }, [me, market, rows.length]);
  const show = (form: HTMLFormElement, found: Errors) => {
    setErrors(found);
    [...form.querySelectorAll("input")].find((i) => found[i.name])?.focus();
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, checked = checkoutSchema(market).safeParse(Object.fromEntries(new FormData(form)));
    if (!checked.success) {
      const found: Errors = {};
      for (const issue of checked.error.issues) found[String(issue.path[0])] ??= issue.message;
      return show(form, found);
    }
    if (!ok || busy) return;
    setErrors({});
    setBusy(true);
    setProblem("");
    const order = { market, form: Object.fromEntries([...new FormData(form)].filter(([k]) => k !== "save").map(([k, v]) => [k, String(v)])), bag: rows.map((r) => ({ sku: r.item.sku, quantity: r.quantity })), total: subtotal + fee };
    // The same id for every retry, so one checkout makes one order. A changed bag or address is a new order that replaces the old try.
    const what = JSON.stringify(order), before = request.current, replaces = before.id && before.what !== what ? before.id : undefined;
    if (before.what !== what) request.current = { id: crypto.randomUUID(), what };
    const result = await placeOrder({ requestId: request.current.id, replaces, save: new FormData(form).has("save"), ...order })
      .catch(() => ({ ok: false as const, late: false, text: copy.form.failed, fields: undefined }));
    const stop = (text: string) => { setBusy(false); setProblem(text); };
    if (!result.ok) {
      stop(result.text);
      if (result.late) request.current = { id: "", what: "" };
      if (result.fields) show(form, result.fields);
      return;
    }
    if (result.pay) {
      const paid = await askToPay(result.pay, { name: checked.data.name, email: checked.data.email, contact: `${DIAL[market]}${checked.data.phone}` }).catch(() => undefined);
      if (!paid) return stop(paid === null ? c.closed : c.noWindow);
      setStage(c.checking);
      let state: "paid" | "refunded" | "waiting" = "waiting";
      for (let i = 0; i < 4 && state === "waiting"; i++) {
        if (i) await new Promise((r) => setTimeout(r, 2000));
        state = await confirmPayment({ number: result.pay.number, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature }).catch(() => "waiting" as const);
      }
      setStage("");
      if (state !== "paid") { request.current = { id: "", what: "" }; if (state === "waiting") cart.clear(); setPending(state === "waiting" ? result.pay.number : ""); return stop(state === "refunded" ? c.refunded : ""); }
    }
    orderBook.add(result.order);
    if (me) loadMe();
    router.push("/order-confirmed");
    cart.clear();
  };

  if (pending) return <div className="card mx-auto mt-10 max-w-xl p-8 text-center"><p className="text-xl">{c.pending.replace("{n}", pending)}</p><Link href="/track" className="btn mt-6">{copy.confirmed.track}</Link></div>;
  if (!rows.length && !busy) return <div className="py-20 text-center"><p className="text-xl">{copy.cart.empty}</p><Link href="/shop" className="btn mt-6">{copy.cart.browse}</Link></div>;
  const card = "card p-6 sm:p-8", step = "grid size-9 flex-none place-items-center rounded-full bg-forest font-bold text-gold";
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-10 grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="grid gap-5">
        <p className="rounded-2xl bg-gold/30 px-5 py-4 leading-snug"><strong>{c.demoTitle}</strong> {c.demo}</p>
        {me === null && <p className="px-1 text-moss">{c.member} <Link href="/account" className="font-semibold text-forest underline underline-offset-4">{copy.account.signin}</Link></p>}
        <fieldset className={card}>
          <legend className="float-left flex items-center gap-3 font-display text-2xl"><span className={step}>1</span>{c.contact}</legend>
          <div className="clear-both grid gap-4 pt-5 sm:grid-cols-2">{CONTACT.map((f) => <Input key={f.name} field={f} error={errors[f.name]} prefix={f.name === "phone" ? DIAL[market] : undefined} />)}</div>
        </fieldset>
        <fieldset key={market} className={card}>
          <legend className="float-left flex items-center gap-3 font-display text-2xl"><span className={step}>2</span>{c.address}</legend>
          <div className="clear-both grid gap-4 pt-5 sm:grid-cols-2">{ADDRESS[market].map((f) => <Input key={f.name} field={f} error={errors[f.name]} />)}</div>
          <p className="mt-4 text-sm text-moss">{c.other}</p>
          {me && <label className="mt-3 flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="save" defaultChecked className="size-5 accent-[#0e2f22]" />{c.save}</label>}
        </fieldset>
        <section className={card}><h2 className="flex items-center gap-3 text-2xl"><span className={step}>3</span>{c.payment}</h2><p className="mt-4 text-moss">{pays ? c.payTest : c.payNote}</p></section>
      </div>
      <aside className="card bg-forest! p-7 text-cream lg:sticky lg:top-24">
        <h2 className="text-3xl text-gold">{copy.cart.summary}</h2>
        <ul className="mt-5 grid gap-3">{rows.map(({ item, quantity, total }) => (
          <li key={item.sku} className="flex items-center gap-3"><Image src={item.image} alt="" width={120} height={144} sizes="56px" className="size-14 object-contain" /><span className="flex-1 leading-snug">{item.name}<span className="block text-sm text-mint">{item.label} × {quantity}</span></span><span className="tabular-nums">{formatMoney(total, market)}</span></li>
        ))}</ul>
        <dl className="mt-5 grid gap-2 border-t border-cream/20 pt-5 tabular-nums [&>div]:flex [&>div]:justify-between">
          <div><dt className="text-mint">{copy.cart.subtotal}</dt><dd>{formatMoney(subtotal, market)}</dd></div>
          <div><dt className="text-mint">{copy.cart.delivery}</dt><dd>{fee ? formatMoney(fee, market) : copy.cart.free}</dd></div>
          <div className="pt-2 text-xl font-semibold"><dt>{copy.cart.total}</dt><dd className="text-gold">{formatMoney(subtotal + fee, market)}</dd></div>
        </dl>
        <button className="btn mt-6 w-full" disabled={!ok || busy}>{stage || (busy ? c.placing : pays ? c.pay.replace("{n}", formatMoney(subtotal + fee, market)) : c.place)}</button>
        <p role="status" className="mt-3 min-h-5 text-sm text-[#ffb9aa]">{problem || (Object.keys(errors).length ? c.fix : "")}</p>
        <p className="text-sm text-mint">{c.saved}</p>
        <Link href="/cart" className="mt-3 inline-block py-2 font-semibold underline underline-offset-4">{c.back}</Link>
      </aside>
    </form>
  );
}
