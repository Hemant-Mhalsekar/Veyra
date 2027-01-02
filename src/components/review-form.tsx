"use client";
import { useState } from "react";
import { writeReview } from "@/app/account/actions";
import { copy } from "@/content/en";
import type { Order } from "@/lib/order";
import { loadMe } from "./store";

const c = copy.account;

/** Buttons for everything in a delivered order. One opens a small form in place. */
export function ReviewOrder({ order, reviewed }: { order: Order; reviewed: string[] }) {
  const [slug, setSlug] = useState<string | null>(null), [stars, setStars] = useState(0), [busy, setBusy] = useState(false), [said, setSaid] = useState({ ok: true, text: "" });
  const line = order.lines.find((l) => l.slug === slug), open = (s: string | null) => { setSlug(s); setStars(0); setSaid({ ok: true, text: "" }); };
  return (
    <div className="mt-4 border-t border-forest/12 pt-4">
      <div className="flex flex-wrap gap-2">{order.lines.map((l) => reviewed.includes(`${order.number}/${l.slug}`)
        ? <span key={l.sku} className="flex min-h-10 items-center rounded-full bg-forest/8 px-4 text-sm font-semibold text-moss">{l.name.replace("Freeze-Dried ", "")}: {c.reviewed}</span>
        : <button key={l.sku} type="button" aria-expanded={slug === l.slug} className="btn btn-line min-h-10! px-4! text-sm!" onClick={() => open(slug === l.slug ? null : l.slug)}>{c.review} {l.name.replace("Freeze-Dried ", "")}</button>)}</div>
      {line && <form key={slug} className="swap mt-4 grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const body = String(new FormData(e.currentTarget).get("body"));
        setBusy(true);
        const r = await writeReview({ number: order.number, slug: line.slug, stars, body }).catch(() => ({ ok: false, text: copy.form.failed }));
        if (r.ok) { await loadMe(); setSlug(null); }
        setBusy(false); setSaid(r);
      }}>
        <fieldset><legend className="font-semibold">{c.reviewOf} <span className="sr-only">{c.starsLabel}</span></legend>
          <div className="mt-1 flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="relative grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-forest"><input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} aria-label={`${n} ${copy.reviews.of}`} className="absolute inset-0 cursor-pointer opacity-0" /><svg width="28" height="28" viewBox="0 0 20 20" aria-hidden className={`transition-[scale] duration-300 ease-spring ${n <= stars ? "scale-110 fill-[#c08a1e]" : "fill-forest/20"}`}><path d="m10 1.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 15l-5.2 2.8 1-5.9L1.5 7.8 7.4 7Z" /></svg></label>)}</div></fieldset>
        <label className="grid gap-1.5 text-sm font-semibold">{c.reviewBody}<textarea name="body" required maxLength={600} rows={3} className="field-light text-base font-normal" /><span className="font-normal text-moss">{c.reviewPublic}</span></label>
        <button className="btn justify-self-start" disabled={busy}>{busy ? c.sending : c.reviewSend}</button>
      </form>}
      <p role="status" className={`text-sm font-semibold ${said.text ? "mt-3" : ""} ${said.ok ? "text-moss" : "text-[#9c2f1b]"}`}>{said.text}</p>
    </div>
  );
}
