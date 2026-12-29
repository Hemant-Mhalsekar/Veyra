"use client";
import Image from "next/image";
import Link from "next/link";
import { copy } from "@/content/en";
import { MAX_PER_LINE, priceCart } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { formatMoney } from "@/lib/markets";
import { fruitsIn } from "@/lib/fruit";
import { FloatingSlices } from "./floating-slices";
import { Stepper } from "./buy-box";
import { cart, useCart, useMarket } from "./store";

export function CartView({ items }: { items: Item[] }) {
  const market = useMarket(), { rows, subtotal } = priceCart(useCart(), items, market), c = copy.cart;
  const inside = [...new Set(rows.flatMap((r) => fruitsIn(r.item.model)))]; // slices of what is in the bag
  if (!rows.length) return (
    <div className="grid place-items-center py-16 text-center">
      <span className="lonely"><Image src="/img/slice-mango.webp" alt="" width={250} height={320} sizes="220px" /></span>
      <p className="mt-8 text-xl">{c.empty}</p><Link href="/shop" className="btn mt-6">{c.browse}</Link>
    </div>
  );
  return (
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
      <FloatingSlices key={inside.join()} fruits={inside} />
      <ul className="grid gap-4">
        {rows.map(({ item, quantity, total, enough }) => (
          <li key={item.sku} className="card swap flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
            <Image src={item.image} alt="" width={160} height={192} sizes="110px" className="h-24 w-24 flex-none object-contain" />
            <div className="min-w-44 flex-1">
              <h2 className="text-xl"><Link href={`/shop/${item.slug}`} className="hover:underline">{item.name}</Link></h2>
              <p className="text-sm text-moss">{item.label} · {formatMoney(item.price[market], market)}</p>
              {!enough && <p className="mt-1 text-sm font-semibold text-[#9c2f1b]">{c.short.replace("{n}", String(item.available[market]))}</p>}
              <button type="button" className="-ml-1 min-h-9 px-1 text-sm font-semibold underline underline-offset-4" aria-label={`${c.remove} ${item.name}`} onClick={() => cart.set(item.sku, 0)}>{c.remove}</button>
            </div>
            <Stepper value={quantity} max={Math.max(quantity, Math.min(MAX_PER_LINE, item.available[market]))} onChange={(n) => cart.set(item.sku, n)} label={`Quantity of ${item.name}`} />
            <p className="ml-auto min-w-24 text-right text-lg font-semibold tabular-nums">{formatMoney(total, market)}</p>
          </li>
        ))}
      </ul>
      <aside className="dark rounded-[2rem] p-7 shadow-deep lg:sticky lg:top-24">
        <h2 className="text-3xl text-gold">{c.summary}</h2>
        <dl className="mt-6 grid gap-3 tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
          <div><dt className="text-mint">{c.subtotal}</dt><dd key={subtotal} className="swap text-xl font-semibold">{formatMoney(subtotal, market)}</dd></div>
          <div><dt className="text-mint">{c.delivery}</dt><dd>{c.deliveryNote}</dd></div>
        </dl>
        <button type="button" className="btn mt-7 w-full" disabled>{c.checkout}</button>
        <p className="mt-3 text-sm text-mint">{c.checkoutNote}</p>
      </aside>
    </div>
  );
}
