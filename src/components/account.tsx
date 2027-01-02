"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { changePassword, deleteProfile, saveProfile, signOut } from "@/app/account/actions";
import { copy } from "@/content/en";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney, MARKET_CODES, MARKETS, type Market } from "@/lib/markets";
import { ADDRESS, CONTACT, DIAL, statusName, type Me, type Order } from "@/lib/order";
import { FieldInput } from "./field-input";
import { day, useFresh } from "./orders";
import { ReviewOrder } from "./review-form";
import { PasswordInput, SignIn } from "./sign-in";
import { cart, follow, loadMe, orderBook, useAllOrders, useCart, useMarket, useMe } from "./store";

const c = copy.account, panel = "card bg-forest! p-7 text-cream sm:p-9", failed = { ok: false, text: copy.form.failed };
const link = "min-h-11 font-semibold underline underline-offset-4";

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

/** Asks for the current password first, so someone who only holds the phone cannot take over the account. */
function Password() {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [said, setSaid] = useState({ ok: true, text: "" });
  return (
    <section className="card p-6 max-lg:order-2 sm:p-8">
      <h2 className="text-2xl">{c.security}</h2>
      {open ? (
        <form className="swap mt-5 grid gap-4" onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          setBusy(true);
          const r = await changePassword({ current: String(d.get("current")), next: String(d.get("next")) }).catch(() => failed);
          setBusy(false); setSaid(r);
          if (r.ok) setOpen(false);
        }}>
          <PasswordInput light name="current" label={c.currentPassword} /><PasswordInput light fresh name="next" label={c.newPassword} hint={c.rule} />
          <div className="flex flex-wrap gap-2"><button className="btn" disabled={busy}>{busy ? c.saving : c.setPassword}</button><button type="button" className="btn btn-line" onClick={() => { setOpen(false); setSaid({ ok: true, text: "" }); }}>{c.cancel}</button></div>
        </form>
      ) : <button type="button" className="btn btn-line mt-4" onClick={() => { setOpen(true); setSaid({ ok: true, text: "" }); }}>{c.change}</button>}
      <p role="status" className={`mt-3 text-sm font-semibold ${said.ok ? "text-moss" : "text-[#9c2f1b]"}`}>{said.text}</p>
    </section>
  );
}

/** Deleting needs the password, and says what will be gone. */
function Remove() {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [text, setText] = useState("");
  if (!sure) return <button type="button" className={`${link} justify-self-start px-1 text-moss max-lg:order-3`} onClick={() => setSure(true)}>{c.remove}</button>;
  return (
    <form className="card swap p-6 max-lg:order-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const r = await deleteProfile(String(new FormData(e.currentTarget).get("password"))).catch(() => failed);
      if (r.ok) return void loadMe();
      setBusy(false); setText(r.text);
    }}>
      <p className="mb-4">{c.removeText}</p><PasswordInput light label={c.password} />
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn min-h-11!" onClick={() => { setSure(false); setText(""); }}>{c.removeNo}</button><button disabled={busy} className="btn btn-line min-h-11! text-[#9c2f1b]!">{c.removeYes}</button></div>
      <p role="status" className="mt-2 text-sm font-semibold text-[#9c2f1b]">{text}</p>
    </form>
  );
}

function Orders({ items, me }: { items: Item[]; me: Me | null }) {
  const orders = useFresh(useAllOrders()), bag = useCart(), [again, setAgain] = useState<string | null>(null);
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
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-sans! text-lg! font-bold tracking-wide!">{o.number}</h3><span className="text-sm text-moss">{`${statusName(o.status)} · ${day(o.placedAt)}`}</span></div>
          <div className="mt-3 flex flex-wrap items-center gap-2">{o.lines.map((l) => <span key={l.sku} title={l.name} className="relative"><Image src={l.image} alt={l.name} width={120} height={144} sizes="60px" className="size-14 object-contain" />{l.quantity > 1 && <span className="absolute -right-1 top-0 grid size-5 place-items-center rounded-full bg-gold text-xs font-bold">{l.quantity}</span>}</span>)}<span className="ml-auto text-lg font-semibold tabular-nums">{formatMoney(o.total, o.market)}</span></div>
          <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn min-h-10!" onClick={() => reorder(o)}>{again === o.number ? c.added : c.again}</button><Link href="/track" onClick={() => follow(o.number)} className="btn btn-line min-h-10!">{c.view}</Link></div>
          {me && o.status === "delivered" && me.orders.some((m) => m.number === o.number) && <ReviewOrder order={o} reviewed={me.reviewed} />}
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
          <Password />
          <Remove />
        </div>
      ) : <SignIn />}
      <Orders items={items} me={me} />
    </div>
  );
}
