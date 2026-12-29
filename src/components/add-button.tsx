"use client";
import { useRef } from "react";
import { copy } from "@/content/en";
import { cart, useCart, useMarket } from "./store";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import type { Item } from "@/lib/catalogue-query";

const landed = () => dispatchEvent(new Event("veyra:landed"));

/** The pouch jumps out of the button and arcs into the bag. */
function fly(from: HTMLElement, image: string) {
  const bag = document.getElementById("bag");
  if (!bag || !document.documentElement.classList.contains("motion")) return landed();
  const a = from.getBoundingClientRect(), b = bag.getBoundingClientRect(), size = 92;
  const img = Object.assign(new Image(), { src: image, className: "flyer", width: size, alt: "" });
  document.body.append(img);
  const x0 = a.left + a.width / 2 - size / 2, y0 = a.top - size * 0.6, x1 = b.left + b.width / 2 - size / 2, y1 = b.top + b.height / 2 - size / 2;
  const peak = Math.min(y0, y1) - 70, steps = 26;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, q = 1 - t;
    const x = q * q * x0 + 2 * q * t * (x0 + (x1 - x0) * 0.35) + t * t * x1, y = q * q * y0 + 2 * q * t * peak + t * t * y1;
    const s = t < 0.15 ? 0.3 + (t / 0.15) * 0.8 : 1.1 - ((t - 0.15) / 0.85) * 0.88;
    return { transform: `translate(${x}px,${y}px) rotate(${t * 380}deg) scale(${s})` };
  });
  img.animate(frames, { duration: 760, easing: "cubic-bezier(.35,.1,.45,1)" }).finished.finally(() => { img.remove(); landed(); });
}

export function AddButton({ item, quantity = 1, label = copy.product.add, className = "" }: {
  item: Pick<Item, "sku" | "image" | "available" | "name">; quantity?: number; label?: string; className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null), market = useMarket(), inBag = useCart().find((l) => l.sku === item.sku)?.quantity ?? 0;
  const limit = Math.min(item.available[market], MAX_PER_LINE), none = item.available[market] < 1, full = inBag >= limit;
  return (
    <button ref={ref} type="button" className={`btn ${className}`} disabled={none || full} aria-label={`${none ? copy.product.soldOut : label}: ${item.name}`}
      onClick={() => { cart.set(item.sku, Math.min(limit, inBag + quantity)); if (ref.current) fly(ref.current, item.image); }}>
      {none ? copy.product.soldOut : full ? "All in your bag" : label}
    </button>
  );
}
