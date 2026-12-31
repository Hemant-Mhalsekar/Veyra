"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { lookUpOrder, orderProgress } from "@/app/actions";
import { copy } from "@/content/en";
import { fruitRain } from "@/fx/events";
import { formatMoney } from "@/lib/markets";
import { STEPS, stepOf, tidyNumber, type Order, type Progress } from "@/lib/order";
import { useAllOrders, useFollowed, useOrders } from "./store";
import { Icon } from "./ui";

export const day = (at: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(at);

const short = (at: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(at);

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

/** The same orders with their steps as they are right now. Keeps asking while the page is open and something can still change. */
export function useFresh(orders: Order[]) {
  const [fresh, setFresh] = useState<Record<string, Progress>>({}), all = orders.map((o) => ({ ...o, ...fresh[o.number] }));
  const watch = orders.slice(0, 10).map((o) => o.number).join(), moving = all.some((o) => o.status !== "delivered" && o.status !== "cancelled");
  useEffect(() => {
    if (!watch) return;
    let on = true;
    const ask = async () => { if (document.hidden) return; const news = await orderProgress(watch.split(",")).catch(() => null); if (on && news) setFresh((old) => ({ ...old, ...news })); };
    ask();
    const timer = moving ? setInterval(ask, 15_000) : undefined;
    return () => { on = false; clearInterval(timer); };
  }, [watch, moving]);
  return all;
}

/** The pouch rides along the road as the order moves on. */
function Journey({ order }: { order: Order }) {
  const step = stepOf(order), along = step / (STEPS.length - 1), at = (status: string) => order.steps.findLast((s) => s.status === status)?.at;
  return (
    <div className="card mt-8 p-6 sm:p-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-3xl">{order.number}</h2><p className="text-sm text-moss">{day(order.placedAt)}</p></div>
      <p aria-live="polite" className="mt-1 text-lg text-moss"><span key={order.status} className="swap inline-block">{order.status === "cancelled" ? copy.track.cancelled : copy.track.states[step]}</span></p>
      {order.status !== "cancelled" && <><div className="relative mx-[12.5%] mt-28" aria-hidden>
        <div className="h-3 rounded-full bg-forest/12"><div className="h-full origin-left rounded-full bg-gradient-to-r from-[#74c043] via-gold to-[#f5a044] transition-[scale] duration-[1400ms] ease-soft" style={{ scale: `${along} 1` }} /></div>
        <div className="absolute bottom-3 -ml-9 transition-[left] duration-[1400ms] ease-soft" style={{ left: `${along * 100}%` }}><Image src={order.lines[0]?.image ?? "/img/pouch-mango.webp"} alt="" width={160} height={192} sizes="80px" className={`h-24 w-18 object-contain ${step < 3 ? "ride" : ""}`} /></div>
      </div>
      <ol className="mt-4 grid grid-cols-4 text-center text-sm">
        {STEPS.map((s, i) => <li key={s.name} aria-current={i === step ? "step" : undefined} className={i <= step ? "font-semibold" : "text-moss/70"}><span className={`mx-auto mb-2 grid size-8 place-items-center rounded-full transition-[background-color,scale] duration-500 ease-spring ${i <= step ? "bg-forest text-gold" : "bg-forest/12"} ${i === step ? "scale-120" : ""}`}>{i <= step ? <Icon name="check" size={18} /> : i + 1}</span>{s.name}{i <= step && at(s.status) && <span className="mt-0.5 block text-xs font-normal text-moss">{short(at(s.status)!)}</span>}</li>)}
      </ol></>}
      {order.courier && order.status !== "cancelled" && <p className="mt-6 rounded-2xl bg-forest/8 px-5 py-3">{copy.track.courier} <strong>{order.courier}</strong>{order.trackingCode && <> · {copy.track.code} <strong className="break-all">{order.trackingCode}</strong></>}</p>}
      <div className="mt-6 border-t border-forest/15 pt-6"><Lines order={order} /></div>
    </div>
  );
}

export function Track() {
  const orders = useAllOrders(), followed = useFollowed(), [picked, setPicked] = useState<string | null>(null), [missing, setMissing] = useState(""), [away, setAway] = useState<Order | null>(null), [askEmail, setAskEmail] = useState(false), [busy, setBusy] = useState(false), c = copy.track;
  const chosen = missing ? undefined : away ?? orders.find((o) => o.number === (picked ?? followed)) ?? orders[0], [order] = useFresh(chosen ? [chosen] : []) as [Order | undefined];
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
      {orders.length > 1 && <div role="group" aria-label={c.recent} className="mt-3 flex flex-wrap justify-center gap-2">{orders.slice(0, 5).map((o) => <button key={o.number} type="button" aria-pressed={o === chosen} onClick={() => { setMissing(""); setAway(null); setPicked(o.number); }} className="btn btn-line min-h-10! px-4! aria-pressed:bg-forest! aria-pressed:text-cream">{o.number}</button>)}</div>}
      {order && <Journey key={order.number} order={order} />}
    </div>
  );
}
