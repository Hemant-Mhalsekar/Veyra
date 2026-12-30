"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { lookUpOrder } from "@/app/actions";
import { copy } from "@/content/en";
import { fruitRain } from "@/fx/events";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney } from "@/lib/markets";
import { STEPS, stepAt, tidyNumber, type Order } from "@/lib/order";
import { cart, orderBook, useCart, useNow, useOrders } from "./store";
import { Icon } from "./ui";

const day = (at: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(at);

function Lines({ order }: { order: Order }) {
  return (
    <>
      <ul className="grid gap-3">{order.lines.map((l) => (
        <li key={l.sku} className="flex items-center gap-4"><Image src={l.image} alt="" width={120} height={144} sizes="60px" className="size-14 object-contain" /><span className="flex-1 leading-snug"><span className="font-semibold">{l.name}</span><span className="block text-sm opacity-75">{l.label} × {l.quantity}</span></span><span className="tabular-nums">{formatMoney(l.total, order.market)}</span></li>
      ))}</ul>
      <dl className="mt-4 grid gap-1 border-t border-current/20 pt-4 tabular-nums [&>div]:flex [&>div]:justify-between">
        <div><dt>{copy.cart.delivery}</dt><dd>{order.delivery ? formatMoney(order.delivery, order.market) : copy.cart.free}</dd></div>
        <div className="text-lg font-semibold"><dt>{copy.cart.total}</dt><dd>{formatMoney(order.total, order.market)}</dd></div>
      </dl>
    </>
  );
}

export function Confirmed() {
  const order = useOrders()[0], c = copy.confirmed, party = useRef(false);
  useEffect(() => { if (order && !party.current) { party.current = true; const wait = setTimeout(() => fruitRain(24), 500); return () => clearTimeout(wait); } }, [order]);
  if (!order) return <div className="py-10 text-center"><p className="text-xl">{c.none}</p><Link href="/shop" className="btn mt-6">{copy.cart.browse}</Link></div>;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mt-3 text-center text-lg text-moss">{c.text.replace("{name}", order.name.split(" ")[0])}</p>
      <div className="card mt-8 p-6 sm:p-9">
        <div className="mb-6 flex flex-wrap justify-between gap-4 border-b border-forest/15 pb-6"><div><p className="text-sm text-moss">{c.number}</p><p className="text-2xl font-bold tracking-wide">{order.number}</p></div><div className="sm:max-w-64 sm:text-right"><p className="text-sm text-moss">{c.to}</p><p>{order.address}</p></div></div>
        <Lines order={order} />
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/track" className="btn">{c.track}</Link><Link href="/shop" className="btn btn-line">{c.more}</Link></div>
    </div>
  );
}

/** The pouch rides along the road as the order moves on. */
function Journey({ order }: { order: Order }) {
  const now = useNow(), step = now ? Math.max(0, stepAt(order.placedAt, now + 4000)) : 0, along = step / (STEPS.length - 1);
  return (
    <div className="card mt-8 p-6 sm:p-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-3xl">{order.number}</h2>{now > 0 && <p className="text-sm text-moss">{day(order.placedAt)}</p>}</div>
      <p aria-live="polite" className="mt-1 text-lg text-moss"><span key={step} className="swap inline-block">{copy.track.states[step]}</span></p>
      <div className="relative mx-[12.5%] mt-28" aria-hidden>
        <div className="h-3 rounded-full bg-forest/12"><div className="h-full origin-left rounded-full bg-gradient-to-r from-[#74c043] via-gold to-[#f5a044] transition-[scale] duration-[1400ms] ease-soft" style={{ scale: `${along} 1` }} /></div>
        <div className="absolute bottom-3 -ml-9 transition-[left] duration-[1400ms] ease-soft" style={{ left: `${along * 100}%` }}><Image src={order.lines[0]?.image ?? "/img/pouch-mango.webp"} alt="" width={160} height={192} sizes="80px" className={`h-24 w-18 object-contain ${step < 3 ? "ride" : ""}`} /></div>
      </div>
      <ol className="mt-4 grid grid-cols-4 text-center text-sm">
        {STEPS.map((s, i) => <li key={s.name} aria-current={i === step ? "step" : undefined} className={i <= step ? "font-semibold" : "text-moss/70"}><span className={`mx-auto mb-2 grid size-8 place-items-center rounded-full transition-[background-color,scale] duration-500 ease-spring ${i <= step ? "bg-forest text-gold" : "bg-forest/12"} ${i === step ? "scale-120" : ""}`}>{i <= step ? <Icon name="check" size={18} /> : i + 1}</span>{s.name}</li>)}
      </ol>
      <p className="mt-6 text-sm text-moss">{copy.track.simulated}</p>
      <div className="mt-6 border-t border-forest/15 pt-6"><Lines order={order} /></div>
    </div>
  );
}

export function Track() {
  const orders = useOrders(), [picked, setPicked] = useState<string | null>(null), [missing, setMissing] = useState(""), [away, setAway] = useState<Order | null>(null), [askEmail, setAskEmail] = useState(false), [busy, setBusy] = useState(false), c = copy.track;
  const order = missing ? undefined : away ?? orders.find((o) => o.number === picked) ?? orders[0];
  const find = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget), number = tidyNumber(String(data.get("order"))), email = data.get("email"), hit = orders.find((o) => o.number === number);
    setAway(null);
    if (hit) { setMissing(""); setAskEmail(false); return setPicked(number); }
    if (!email) { setMissing(c.elsewhere); return setAskEmail(true); }
    setBusy(true);
    const found = await lookUpOrder(number, String(email)).catch(() => ({ text: copy.form.failed }));
    setBusy(false);
    if ("order" in found) { setMissing(""); setAway(found.order); } else setMissing(found.text);
  };
  return (
    <div className="mx-auto max-w-3xl">
      <form onSubmit={find} className="mx-auto mt-8 flex max-w-lg flex-wrap gap-2">
        <input name="order" required aria-label={c.label} placeholder={c.placeholder} autoComplete="off" autoCapitalize="characters" aria-invalid={missing && !askEmail ? true : undefined} className="field-light w-auto! min-w-0 flex-1" />
        {askEmail && <input name="email" type="email" required autoFocus aria-label={copy.contact.email} placeholder={copy.contact.email} autoComplete="email" className="field-light swap order-last" />}
        <button className="btn" disabled={busy}>{busy ? c.looking : c.button}</button>
      </form>
      <p role="status" className="mt-3 min-h-6 text-center text-sm font-semibold text-[#9c2f1b]">{missing}</p>
      {orders.length > 1 && <div role="group" aria-label={c.recent} className="mt-3 flex flex-wrap justify-center gap-2">{orders.slice(0, 5).map((o) => <button key={o.number} type="button" aria-pressed={o === order} onClick={() => { setMissing(""); setAway(null); setPicked(o.number); }} className="btn btn-line min-h-10! px-4! aria-pressed:bg-forest! aria-pressed:text-cream">{o.number}</button>)}</div>}
      {order && <Journey key={order.number} order={order} />}
    </div>
  );
}

export function Account({ items }: { items: Item[] }) {
  const orders = useOrders(), bag = useCart(), now = useNow(), c = copy.account, [told, setTold] = useState(false), [again, setAgain] = useState<string | null>(null);
  const reorder = (order: Order) => {
    for (const l of order.lines) {
      const item = items.find((i) => i.sku === l.sku), have = bag.find((b) => b.sku === l.sku)?.quantity ?? 0;
      if (item) cart.set(l.sku, Math.min(have + l.quantity, item.available[order.market], MAX_PER_LINE));
    }
    setAgain(order.number);
    dispatchEvent(new Event("veyra:landed"));
  };
  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_1.5fr]">
      <section className="card bg-forest! p-7 text-cream sm:p-9">
        <h2 className="text-3xl text-gold">{c.signin}</h2><p className="mt-2 text-mint">{c.signinText}</p>
        <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); setTold(true); }}><input className="field" type="email" required autoComplete="email" aria-label={copy.contact.email} placeholder={copy.contact.email} /><button className="btn">{c.button}</button></form>
        <p role="status" className="mt-3 min-h-12 text-sm text-gold">{told ? c.soon : ""}</p>
      </section>
      <section>
        <h2 className="text-3xl">{c.orders}</h2>
        {!orders.length && <div className="card mt-5 p-9 text-center"><p>{c.none}</p><Link href="/shop" className="btn mt-5">{copy.cart.browse}</Link></div>}
        <ul className="mt-5 grid gap-4">{orders.map((o) => (
          <li key={o.number} className="card swap p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-sans! text-lg! font-bold tracking-wide!">{o.number}</h3><span className="text-sm text-moss">{now > 0 ? `${STEPS[Math.max(0, stepAt(o.placedAt, now + 4000))].name} · ${day(o.placedAt)}` : ""}</span></div>
            <div className="mt-3 flex flex-wrap items-center gap-2">{o.lines.map((l) => <span key={l.sku} title={l.name} className="relative"><Image src={l.image} alt={l.name} width={120} height={144} sizes="60px" className="size-14 object-contain" />{l.quantity > 1 && <span className="absolute -right-1 top-0 grid size-5 place-items-center rounded-full bg-gold text-xs font-bold">{l.quantity}</span>}</span>)}<span className="ml-auto text-lg font-semibold tabular-nums">{formatMoney(o.total, o.market)}</span></div>
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn min-h-10!" onClick={() => reorder(o)}>{again === o.number ? c.added : c.again}</button><Link href="/track" className="btn btn-line min-h-10!">{c.view}</Link></div>
          </li>
        ))}</ul>
        {orders.length > 0 && <button type="button" onClick={() => orderBook.clear()} className="mt-5 min-h-11 font-semibold underline underline-offset-4">{c.clear}</button>}
      </section>
    </div>
  );
}
