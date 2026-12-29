"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { copy } from "@/content/en";
import { priceCart } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney } from "@/lib/markets";
import { ADDRESS, checkoutSchema, CONTACT, deliveryFee, DIAL, makeOrder, orderNumber, type Field } from "@/lib/order";
import { cart, orderBook, useCart, useMarket } from "./store";

type Errors = Record<string, string>;

function Input({ field, error, prefix }: { field: Field; error?: string; prefix?: string }) {
  const id = `f-${field.name}`;
  return (
    <div className={field.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="text-sm font-semibold">{field.label}{field.optional && <span className="font-normal text-moss"> ({copy.checkout.optional})</span>}</label>
      <div className="relative mt-1.5">
        {prefix && <span className="absolute inset-y-0 left-4 grid place-items-center text-moss">{prefix}</span>}
        <input id={id} name={field.name} autoComplete={field.autoComplete} inputMode={field.inputMode} maxLength={120} required={!field.optional} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} className={`field-light ${prefix ? "pl-16" : ""}`} />
      </div>
      {error && <p id={`${id}-e`} className="swap mt-1 text-sm font-semibold text-[#9c2f1b]">{error}</p>}
    </div>
  );
}

export function Checkout({ items }: { items: Item[] }) {
  const market = useMarket(), bag = useCart(), router = useRouter(), c = copy.checkout, [errors, setErrors] = useState<Errors>({}), [busy, setBusy] = useState(false);
  const { rows, subtotal, ok } = priceCart(bag, items, market), fee = deliveryFee(subtotal, market);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, checked = checkoutSchema(market).safeParse(Object.fromEntries(new FormData(form)));
    if (!checked.success) {
      const found: Errors = {};
      for (const issue of checked.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      const first = [...form.querySelectorAll("input")].find((i) => found[i.name]);
      first?.focus();
      return;
    }
    if (!ok || busy) return;
    setErrors({});
    setBusy(true);
    orderBook.add(makeOrder(checked.data, bag, items, market, orderNumber(), Date.now()));
    router.push("/order-confirmed");
    cart.clear();
  };

  if (!rows.length && !busy) return <div className="py-20 text-center"><p className="text-xl">{copy.cart.empty}</p><Link href="/shop" className="btn mt-6">{copy.cart.browse}</Link></div>;
  const card = "card p-6 sm:p-8", step = "grid size-9 flex-none place-items-center rounded-full bg-forest font-bold text-gold";
  return (
    <form onSubmit={submit} noValidate className="mt-10 grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="grid gap-5">
        <fieldset className={card}>
          <legend className="float-left flex items-center gap-3 font-display text-2xl"><span className={step}>1</span>{c.contact}</legend>
          <div className="clear-both grid gap-4 pt-5 sm:grid-cols-2">{CONTACT.map((f) => <Input key={f.name} field={f} error={errors[f.name]} prefix={f.name === "phone" ? DIAL[market] : undefined} />)}</div>
        </fieldset>
        <fieldset key={market} className={card}>
          <legend className="float-left flex items-center gap-3 font-display text-2xl"><span className={step}>2</span>{c.address}</legend>
          <div className="clear-both grid gap-4 pt-5 sm:grid-cols-2">{ADDRESS[market].map((f) => <Input key={f.name} field={f} error={errors[f.name]} />)}</div>
          <p className="mt-4 text-sm text-moss">{c.other}</p>
        </fieldset>
        <section className={card}><h2 className="flex items-center gap-3 text-2xl"><span className={step}>3</span>{c.payment}</h2><p className="mt-4 text-moss">{c.payNote}</p></section>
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
        <button className="btn mt-6 w-full" disabled={!ok || busy}>{busy ? c.placing : c.place}</button>
        <p role="status" className="mt-3 min-h-5 text-sm text-[#ffb9aa]">{Object.keys(errors).length ? c.fix : ""}</p>
        <p className="text-sm text-mint">{c.saved}</p>
        <Link href="/cart" className="mt-3 inline-block py-2 font-semibold underline underline-offset-4">{c.back}</Link>
      </aside>
    </form>
  );
}
