"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { isPhone } from "@/fx/phone";
import { countItems, priceCart } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney } from "@/lib/markets";
import { DELIVERY, deliveryFee } from "@/lib/order";
import { useCart, useMarket } from "../store";
import { Icon } from "../ui";
import { usePath } from "../use-path";

const TABS = [["/", "home", copy.phone.home], ["/shop", "shop", copy.nav.shop], ["/track", "pin", copy.phone.track], ["/cart", "bag", copy.phone.bag]] as const;

/** Thumb-reach navigation, and the sheet that slides up when something goes into the bag. Phones only. */
export function BottomBar({ items }: { items: Item[] }) {
  const path = usePath(), bag = useCart(), market = useMarket(), count = countItems(bag), icon = useRef<HTMLSpanElement>(null);
  const [added, setAdded] = useState<string | null>(null), [up, setUp] = useState(false), press = useRef<number | null>(null), c = copy.phone;
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>;
    const land = () => { const el = icon.current; if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); };
    const show = (e: Event) => { if (!isPhone()) return; clearTimeout(wait); setAdded((e as CustomEvent<string>).detail); setUp(true); wait = setTimeout(() => setUp(false), 6000); };
    addEventListener("veyra:landed", land);
    addEventListener("veyra:added", show);
    return () => { clearTimeout(wait); removeEventListener("veyra:landed", land); removeEventListener("veyra:added", show); };
  }, []);
  const item = items.find((i) => i.sku === added), open = up && Boolean(item) && count > 0 && !["/cart", "/checkout", "/order-confirmed"].includes(path), { subtotal } = priceCart(bag, items, market), fee = deliveryFee(subtotal, market);
  const at = TABS.findIndex(([href]) => (href === "/" ? path === "/" : path.startsWith(href)));
  return (
    <div className="md:hidden">
      <div role="status" inert={!open} className={`sheet ${open ? "is-up" : ""}`}
        onPointerDown={(e) => { press.current = e.clientY; }} onPointerMove={(e) => { if (press.current !== null && e.clientY - press.current > 36) { press.current = null; setUp(false); } }} onPointerUp={() => { press.current = null; }}>
        <span className="mx-auto mb-3 block h-1.5 w-11 rounded-full bg-cream/30" aria-hidden />
        {item && (
          <>
            <div className="flex items-center gap-4"><Image src={item.image} alt="" width={160} height={192} sizes="72px" className="size-18 object-contain" /><div className="flex-1"><p className="flex items-center gap-1.5 text-sm font-semibold text-gold"><Icon name="check" size={18} />{copy.account.added}</p><p className="font-display text-xl">{item.name}</p></div><span className="font-semibold tabular-nums">{formatMoney(subtotal, market)}</span></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-cream/15"><div className="h-full origin-left rounded-full bg-gradient-to-r from-[#74c043] to-gold transition-[scale] duration-700 ease-spring" style={{ scale: `${Math.min(1, subtotal / DELIVERY[market].freeFrom)} 1` }} /></div>
            <p className="mt-1.5 text-sm text-mint">{fee ? copy.cart.away.replace("{n}", formatMoney(DELIVERY[market].freeFrom - subtotal, market)) : copy.cart.unlocked}</p>
            <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" className="btn btn-line px-3!" onClick={() => setUp(false)}>{c.keep}</button><Link href="/cart" className="btn px-3!" onClick={() => setUp(false)}>{c.view}</Link></div>
          </>
        )}
      </div>
      <nav aria-label="Quick links" className="bottom-bar">
        {at >= 0 && <span aria-hidden className="absolute left-0 top-1.5 grid w-1/4 justify-items-center transition-[translate] duration-500 ease-spring" style={{ translate: `${at * 100}% 0` }}><span className="h-8 w-15 rounded-full bg-gold" /></span>}
        {TABS.map(([href, name, label], i) => (
          <Link key={href} href={href} aria-current={i === at ? "page" : undefined} aria-label={name === "bag" ? `${copy.nav.bag}, ${count} ${count === 1 ? "item" : "items"}` : undefined} className={`relative grid justify-items-center gap-0.5 pt-2 text-xs font-semibold ${i === at ? "text-gold" : "text-cream/85"}`}>
            <span ref={name === "bag" ? icon : undefined} data-bag={name === "bag" ? "" : undefined} className={`relative grid h-7 place-items-center transition-colors duration-300 ${i === at ? "text-forest" : ""}`}><Icon name={name} size={23} />
              {name === "bag" && count > 0 && <span className="absolute -right-3 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#e0402f] px-1 text-[0.6875rem] font-bold tabular-nums text-white">{count}</span>}
            </span>{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
