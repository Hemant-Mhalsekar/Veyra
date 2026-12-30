"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { copy } from "@/content/en";
import { buzz } from "@/fx/phone";

/** Three cards in a pile. Flick the top one away and it goes to the back. */
export function CardStack() {
  const cards = copy.day.cards, [order, setOrder] = useState([0, 1, 2]), press = useRef<{ x0: number; x: number; v: number } | null>(null), busy = useRef(false), c = copy.phone;
  const throwIt = async (el: HTMLElement | null, side: number) => {
    if (busy.current) return;
    busy.current = true;
    buzz(10);
    const from = el?.style.transform || "none";
    if (el && document.documentElement.classList.contains("motion")) await el.animate([{ transform: from }, { transform: `translateX(${side * 130}%) rotate(${side * 22}deg)` }], { duration: 260, easing: "cubic-bezier(.3,0,.8,.6)" }).finished.catch(() => undefined);
    if (el) el.style.transform = "";
    setOrder(([a, ...rest]) => [...rest, a]);
    busy.current = false;
  };
  return (
    <div>
      <ul className="relative mx-auto h-[27rem] max-w-sm">
        {cards.map((card, i) => {
          const at = order.indexOf(i), top = at === 0;
          return (
            <li key={card.title} className="stack-card" style={{ "--at": at, zIndex: 3 - at } as React.CSSProperties}>
              <div className="card h-full touch-pan-y select-none p-4 pb-6"
                onPointerDown={(e) => { if (!top || busy.current) return; e.currentTarget.setPointerCapture(e.pointerId); press.current = { x0: e.clientX, x: e.clientX, v: 0 }; e.currentTarget.style.transition = "none"; }}
                onPointerMove={(e) => { const p = press.current; if (!p) return; p.v = e.clientX - p.x; p.x = e.clientX; const d = e.clientX - p.x0; e.currentTarget.style.transform = `translateX(${d}px) rotate(${d * 0.06}deg)`; }}
                onPointerUp={(e) => { const p = press.current, el = e.currentTarget; press.current = null; if (!p) return; el.style.transition = ""; const d = p.x - p.x0; if (Math.abs(d) > 90 || Math.abs(p.v) > 9) void throwIt(el, Math.sign(d || p.v)); else el.style.transform = ""; }}
                onPointerCancel={(e) => { press.current = null; e.currentTarget.style.transition = ""; e.currentTarget.style.transform = ""; }}>
                <div className="overflow-hidden rounded-[1.4rem]"><Image src={card.image} alt={card.alt} width={900} height={672} sizes="90vw" draggable={false} className="aspect-[4/3] w-full object-cover" /></div>
                <h3 className="mt-4 text-2xl">{card.title}</h3><p className="mt-1 max-w-[64%] text-[0.9375rem] text-moss">{card.text}</p>
                <Image src={`/img/pouch-${card.pouch}.webp`} alt="" width={300} height={360} sizes="110px" draggable={false} className="absolute -bottom-3 right-3 w-26 rotate-6 drop-shadow-xl" />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 text-center"><button type="button" className="btn btn-line" onClick={(e) => { const el = e.currentTarget.parentElement?.previousElementSibling?.children[order[0]]?.firstElementChild; void throwIt(el as HTMLElement | null, 1); }}>{c.nextCard}</button></div>
    </div>
  );
}
