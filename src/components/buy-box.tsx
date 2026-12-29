"use client";
import { useState } from "react";
import { copy } from "@/content/en";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";
import { AddButton } from "./add-button";
import { useMarket } from "./store";
import { Icon } from "./ui";

export function Stepper({ value, min = 1, max, onChange, label }: { value: number; min?: number; max: number; onChange: (n: number) => void; label: string }) {
  const button = "grid size-11 place-items-center rounded-full transition-[scale,background-color] duration-300 ease-spring hover:bg-forest/10 active:scale-75 disabled:opacity-30";
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-forest/30">
      <button type="button" aria-label="One less" className={button} disabled={value <= min} onClick={() => onChange(value - 1)}><Icon name="minus" size={18} /></button>
      <span aria-live="polite" className="w-8 overflow-hidden text-center font-semibold tabular-nums"><span key={value} className="swap inline-block">{value}</span></span>
      <button type="button" aria-label="One more" className={button} disabled={value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" size={18} /></button>
    </div>
  );
}

export function BuyBox({ item }: { item: Item }) {
  const [quantity, setQuantity] = useState(1), left = item.available[useMarket()], max = Math.max(1, Math.min(left, MAX_PER_LINE));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Stepper value={Math.min(quantity, max)} max={max} onChange={setQuantity} label="Quantity" />
        <AddButton item={item} quantity={Math.min(quantity, max)} className="min-h-12! px-8! text-base!" />
      </div>
      {left > 0 && left < 10 && <p className="mt-3 text-sm font-semibold text-[#9c2f1b]">{copy.product.few.replace("{n}", String(left))}</p>}
    </div>
  );
}
