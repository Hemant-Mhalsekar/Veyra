"use client";
import { useRef } from "react";
import { copy } from "@/content/en";
import { cart, useCart, useMarket } from "./store";
import { MAX_PER_LINE } from "@/lib/cart-logic";
import { fruitsIn, pieceImage } from "@/lib/fruit";
import type { Item } from "@/lib/catalogue-query";

const landed = () => dispatchEvent(new Event("veyra:landed"));

/** One picture on an arc from the button to the bag. */
function arc(image: string, from: DOMRect, to: DOMRect, size: number, delay: number, lean: number, height: number) {
  const img = Object.assign(new Image(), { src: image, className: "flyer", width: size, alt: "" });
  document.body.append(img);
  const x0 = from.left + from.width / 2 - size / 2 + lean * 0.5, y0 = from.top - size * 0.6, x1 = to.left + to.width / 2 - size / 2, y1 = to.top + to.height / 2 - size / 2;
  const peak = Math.min(y0, y1) - height, steps = 26;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, q = 1 - t;
    const x = q * q * x0 + 2 * q * t * (x0 + (x1 - x0) * 0.35 + lean) + t * t * x1, y = q * q * y0 + 2 * q * t * peak + t * t * y1;
    const s = t < 0.15 ? 0.3 + (t / 0.15) * 0.8 : 1.1 - ((t - 0.15) / 0.85) * 0.88;
    return { transform: `translate(${x}px,${y}px) rotate(${t * (380 + lean * 3)}deg) scale(${s})`, opacity: t < 0.02 ? 0 : 1 };
  });
  return img.animate(frames, { duration: 760, delay, easing: "cubic-bezier(.35,.1,.45,1)", fill: "backwards" }).finished.catch(() => undefined).finally(() => img.remove());
}
/** The pouch jumps out of the button into the bag, and a few pieces of its fruit hop in after it. */
function fly(button: HTMLElement, item: Pick<Item, "image" | "model">) {
  const bag = [...document.querySelectorAll<HTMLElement>("[data-bag]")].find((b) => b.offsetWidth); // the header on computers, the bottom bar on phones
  if (!bag || !document.documentElement.classList.contains("motion")) return landed();
  const from = button.getBoundingClientRect(), to = bag.getBoundingClientRect(), pieces = fruitsIn(item.model).map(pieceImage);
  void arc(item.image, from, to, 92, 0, 0, 70).then(landed);
  const hops = [-70, 60, -25, 95].map((lean, i) => arc(pieces[i % pieces.length], from, to, 40, 90 + i * 75, lean, 30 + i * 24));
  void Promise.all(hops).then(landed);
}

export function AddButton({ item, quantity = 1, label = copy.product.add, className = "" }: {
  item: Pick<Item, "sku" | "image" | "available" | "name" | "model">; quantity?: number; label?: string; className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null), market = useMarket(), inBag = useCart().find((l) => l.sku === item.sku)?.quantity ?? 0;
  const limit = Math.min(item.available[market], MAX_PER_LINE), none = item.available[market] < 1, full = inBag >= limit;
  return (
    <button ref={ref} type="button" className={`btn ${className}`} disabled={none || full} aria-label={`${none ? copy.product.soldOut : label}: ${item.name}`}
      onClick={() => { cart.set(item.sku, Math.min(limit, inBag + quantity)); if (ref.current) fly(ref.current, item); dispatchEvent(new CustomEvent("veyra:added", { detail: item.sku })); }}>
      {none ? copy.product.soldOut : full ? "All in your bag" : label}
    </button>
  );
}
