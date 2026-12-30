"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { countItems } from "@/lib/cart-logic";
import { MARKET_CODES, MARKETS } from "@/lib/markets";
import { Search, type Found } from "./search";
import { chooseMarket, useCart, useMarket } from "./store";
import { Icon, Logo } from "./ui";

const LINKS = [["/shop", copy.nav.shop], ["/story", copy.nav.story], ["/shop#bundles", copy.nav.bundles], ["/faq", copy.nav.faq]] as const;

export function MarketSwitch() {
  const market = useMarket();
  return (
    <div role="group" aria-label="Country and currency" className="relative grid grid-cols-2 rounded-full bg-[#0a281d] p-1 text-[0.8125rem] font-medium text-cream">
      <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-gold transition-[translate] duration-500 ease-spring ${market === "in" ? "translate-x-full" : ""}`} />
      {MARKET_CODES.map((m) => (
        <button key={m} type="button" aria-pressed={market === m} aria-label={`${MARKETS[m].name}, prices in ${MARKETS[m].currency}`} onClick={() => chooseMarket(m)}
          className={`relative min-h-8 rounded-full px-3 transition-colors ${market === m ? "text-forest" : "text-cream/85 hover:text-cream"}`}>
          {m.toUpperCase()}<span className="hidden sm:inline"> · {MARKETS[m].currency}</span>
        </button>
      ))}
    </div>
  );
}

export function Header({ items }: { items: Found[] }) {
  const path = usePathname(), count = countItems(useCart()), [open, setOpen] = useState(false), [searching, setSearching] = useState(false), bag = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const land = () => { const el = bag.current; if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); };
    addEventListener("veyra:landed", land);
    return () => removeEventListener("veyra:landed", land);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);
  const links = (big: boolean) => LINKS.map(([href, label]) => (
    <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}
      className={`transition-colors hover:text-gold aria-[current=page]:text-gold ${big ? "border-b border-cream/10 py-4 font-display text-2xl" : "py-2"}`}>{label}</Link>
  ));
  return (
    <header className="sticky top-0 z-50 h-16 bg-[#0e2f22] text-cream">
      <div className="wrap flex h-full items-center justify-between gap-3">
        <Link href="/" aria-label="Veyra home" onClick={() => setOpen(false)} className="transition-[scale] duration-500 ease-spring hover:scale-105"><Logo /></Link>
        <nav aria-label="Main" className="hidden gap-8 text-[0.9375rem] font-semibold lg:flex">{links(false)}</nav>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <MarketSwitch />
          <button type="button" aria-label={copy.search.title} onClick={() => setSearching(true)} className="grid size-11 place-items-center rounded-full hover:text-gold"><Icon name="search" /></button>
          <Link href="/account" aria-label={copy.footer.account} className="hidden size-11 place-items-center rounded-full hover:text-gold sm:grid"><Icon name="person" /></Link>
          <Link ref={bag} data-bag="" href="/cart" aria-label={`${copy.nav.bag}, ${count} ${count === 1 ? "item" : "items"}`} className="relative grid size-11 place-items-center rounded-full hover:text-gold max-md:hidden">
            <Icon name="bag" size={24} />
            {count > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-xs font-bold tabular-nums text-forest">{count}</span>}
          </Link>
          <Link href="/shop" className="btn hidden min-h-10! py-1.5! sm:inline-flex">{copy.nav.cta}</Link>
          <button type="button" aria-label={copy.nav.menu} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="grid size-11 place-items-center lg:hidden"><Icon name={open ? "close" : "menu"} size={26} /></button>
        </div>
      </div>
      <nav id="menu" aria-label="Menu" inert={!open} className={`absolute inset-x-0 top-full flex flex-col bg-[#0e2f22] px-5 pb-6 shadow-deep transition-[opacity,translate,visibility] duration-300 ease-soft lg:hidden ${open ? "visible" : "invisible -translate-y-3 opacity-0"}`}>
        {links(true)}
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm font-semibold">
          <button type="button" onClick={() => { setOpen(false); setSearching(true); }} className="grid min-h-16 place-items-center rounded-2xl bg-cream/8 py-2"><Icon name="search" />{copy.search.title}</button>
          <Link href="/account" onClick={() => setOpen(false)} className="grid min-h-16 place-items-center rounded-2xl bg-cream/8 py-2"><Icon name="person" />Account</Link>
          <Link href="/track" onClick={() => setOpen(false)} className="grid min-h-16 place-items-center rounded-2xl bg-cream/8 py-2"><Icon name="right" />Track</Link>
        </div>
      </nav>
      <Search items={items} open={searching} onClose={() => setSearching(false)} />
    </header>
  );
}
