"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { deleteProfile, requestCode, saveProfile, signOut, verifyCode } from "@/app/account/actions";
import { copy } from "@/content/en";
import { fruitRain } from "@/fx/events";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney, MARKET_CODES, MARKETS, type Market } from "@/lib/markets";
import { ADDRESS, CONTACT, DIAL, STEPS, stepAt, type Me, type Order } from "@/lib/order";
import { FieldInput } from "./field-input";
import { day } from "./orders";
import { cart, follow, loadMe, orderBook, useAllOrders, useCart, useMarket, useMe, useNow } from "./store";

const c = copy.account, panel = "card bg-forest! p-7 text-cream sm:p-9", failed = { ok: false, text: copy.form.failed };
const link = "min-h-11 font-semibold underline underline-offset-4";

function SignIn() {
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [said, setSaid] = useState({ ok: true, text: "" });
  const send = async (to: string) => {
    setBusy(true);
    const r = await requestCode(to).catch(() => failed);
    setBusy(false); setSaid(r);
    if (r.ok) { setEmail(to); setSent(true); }
  };
  const check = async (code: string) => {
    setBusy(true);
    const r = await verifyCode(code).catch(() => failed);
    if (r.ok) { await loadMe(); fruitRain(18); } else setSaid(r);
    setBusy(false);
  };
  return (
    <section className={panel}>
      <h2 className="text-3xl text-gold">{sent ? c.codeTitle : c.signin}</h2>
      {!sent && <p className="mt-2 text-mint">{c.signinText}</p>}
      {sent ? (
        <form key="code" className="swap mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); check(String(new FormData(e.currentTarget).get("code"))); }}>
          <input className="field text-center text-2xl font-bold tracking-[0.4em]" name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} aria-label={c.code} placeholder="······"
            onChange={(e) => { if (!busy && e.target.value.replace(/\D/g, "").length === 6) check(e.target.value); }} />
          <button className="btn" disabled={busy}>{busy ? c.checking : c.check}</button>
          <div className="flex flex-wrap justify-between gap-x-4 text-sm"><button type="button" className={link} disabled={busy} onClick={() => send(email)}>{c.resend}</button><button type="button" className={link} onClick={() => { setSent(false); setSaid({ ok: true, text: "" }); }}>{c.other}</button></div>
        </form>
      ) : (
        <form key="email" className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); send(String(new FormData(e.currentTarget).get("email"))); }}>
          <input className="field" type="email" name="email" required autoComplete="email" defaultValue={email} aria-label={copy.contact.email} placeholder={copy.contact.email} /><button className="btn" disabled={busy}>{busy ? c.sending : c.button}</button>
        </form>
      )}
      <p role="status" className={`mt-3 min-h-12 text-sm ${said.ok ? "text-gold" : "text-[#ffb9aa]"}`}>{said.text}</p>
    </section>
  );
}

function Details({ me }: { me: Me }) {
  const here = useMarket(), [picked, setPicked] = useState<Market | null>(null), market = picked ?? here, saved = me.saved[market];
  const [errors, setErrors] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [said, setSaid] = useState({ ok: true, text: "" });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    const r = await saveProfile({ market, form: Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)])) }).catch(() => ({ ...failed, fields: undefined }));
    if (r.ok) await loadMe();
    setBusy(false); setSaid(r); setErrors(r.fields ?? {});
    if (r.fields) [...form.querySelectorAll("input")].find((i) => r.fields?.[i.name])?.focus();
  };
  return (
    <section className="card p-6 max-lg:order-1 sm:p-8">
      <h2 className="text-2xl">{c.details}</h2><p className="mt-2 text-moss">{c.detailsText}</p>
      <div role="group" aria-label={copy.footer.regions} className="mt-4 flex gap-2">{MARKET_CODES.map((m) => <button key={m} type="button" aria-pressed={m === market} onClick={() => { setPicked(m); setErrors({}); setSaid({ ok: true, text: "" }); }} className="btn btn-line min-h-11! px-5! aria-pressed:bg-forest! aria-pressed:text-cream">{MARKETS[m].name}</button>)}</div>
      <form key={market} onSubmit={submit} noValidate className="swap mt-5 grid gap-4 sm:grid-cols-2">
        {[...CONTACT.filter((f) => f.name !== "email"), ...ADDRESS[market]].map((f) => <FieldInput key={f.name} scope="p" field={f.name === "phone" ? { ...f, wide: true } : f} error={errors[f.name]} prefix={f.name === "phone" ? DIAL[market] : undefined} value={f.name === "name" ? me.name : saved?.[f.name]} />)}
        <button className="btn sm:col-span-2" disabled={busy}>{busy ? c.saving : c.save}</button>
      </form>
      <p role="status" className={`mt-3 min-h-6 text-sm font-semibold ${said.ok ? "text-moss" : "text-[#9c2f1b]"}`}>{said.text}</p>
    </section>
  );
}

/** Deleting asks once more, in place, before it happens. */
function Remove() {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [text, setText] = useState(""), keep = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (sure) keep.current?.focus(); }, [sure]);
  if (!sure) return <button type="button" className={`${link} justify-self-start px-1 text-moss max-lg:order-2`} onClick={() => setSure(true)}>{c.remove}</button>;
  return (
    <div className="card swap p-6 max-lg:order-2"><p>{c.removeText}</p>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" ref={keep} className="btn min-h-11!" onClick={() => setSure(false)}>{c.removeNo}</button>
        <button type="button" disabled={busy} className="btn btn-line min-h-11! text-[#9c2f1b]!" onClick={async () => { setBusy(true); const r = await deleteProfile().catch(() => failed); if (r.ok) await loadMe(); else { setBusy(false); setText(r.text); } }}>{c.removeYes}</button></div>
      <p role="status" className="mt-2 text-sm font-semibold text-[#9c2f1b]">{text}</p></div>
  );
}

function Orders({ items, me }: { items: Item[]; me: Me | null }) {
  const orders = useAllOrders(), bag = useCart(), now = useNow(), [again, setAgain] = useState<string | null>(null);
  const reorder = (order: Order) => {
    for (const l of order.lines) {
      const item = items.find((i) => i.sku === l.sku), have = bag.find((b) => b.sku === l.sku)?.quantity ?? 0;
      if (item) cart.set(l.sku, Math.min(have + l.quantity, item.available[order.market], MAX_PER_LINE));
    }
    setAgain(order.number);
    dispatchEvent(new Event("veyra:landed"));
  };
  return (
    <section>
      <h2 className="text-3xl">{c.orders}</h2>
      {!me && orders.length > 0 && <p className="mt-2 text-moss">{c.guest}</p>}
      {!orders.length && <div className="card mt-5 p-9 text-center"><p>{c.none}</p><Link href="/shop" className="btn mt-5">{copy.cart.browse}</Link></div>}
      <ul className="mt-5 grid gap-4">{orders.map((o) => (
        <li key={o.number} className="card swap p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-sans! text-lg! font-bold tracking-wide!">{o.number}</h3><span className="text-sm text-moss">{now > 0 ? `${STEPS[Math.max(0, stepAt(o.placedAt, now + 4000))].name} · ${day(o.placedAt)}` : ""}</span></div>
          <div className="mt-3 flex flex-wrap items-center gap-2">{o.lines.map((l) => <span key={l.sku} title={l.name} className="relative"><Image src={l.image} alt={l.name} width={120} height={144} sizes="60px" className="size-14 object-contain" />{l.quantity > 1 && <span className="absolute -right-1 top-0 grid size-5 place-items-center rounded-full bg-gold text-xs font-bold">{l.quantity}</span>}</span>)}<span className="ml-auto text-lg font-semibold tabular-nums">{formatMoney(o.total, o.market)}</span></div>
          <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn min-h-10!" onClick={() => reorder(o)}>{again === o.number ? c.added : c.again}</button><Link href="/track" onClick={() => follow(o.number)} className="btn btn-line min-h-10!">{c.view}</Link></div>
        </li>
      ))}</ul>
      {!me && orders.length > 0 && <button type="button" onClick={() => orderBook.clear()} className={`mt-5 ${link}`}>{c.clear}</button>}
    </section>
  );
}

export function Account({ items }: { items: Item[] }) {
  const me = useMe(), [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    const mine = me?.orders.map((o) => o.number) ?? [];
    await signOut().catch(() => undefined);
    await loadMe();
    orderBook.drop(mine); // someone else may use this computer next
    setLeaving(false);
  };
  if (me === undefined) return <p role="status" className="mt-10 text-lg text-moss">{c.loading}</p>;
  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_1.3fr]">
      {me ? (
        <div className="grid gap-5 max-lg:contents">
          <section className={`${panel} swap`}><h2 className="text-3xl text-gold">{me.name ? c.hello.replace("{name}", me.name.split(" ")[0]) : c.helloNew}</h2><p className="mt-2 break-all text-mint">{me.email}</p><button type="button" className="btn btn-line mt-5" disabled={leaving} onClick={leave}>{c.out}</button></section>
          <Details me={me} />
          <Remove />
        </div>
      ) : <SignIn />}
      <Orders items={items} me={me} />
    </div>
  );
}
