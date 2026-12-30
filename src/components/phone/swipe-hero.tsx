"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { buzz, canMove, isPhone } from "@/fx/phone";
import { Slices } from "@/fx/slices";
import { splat, type JuiceName } from "@/fx/splat";
import type { Item } from "@/lib/catalogue-query";
import { fruitsIn } from "@/lib/fruit";
import type { Flavour } from "@/three/kit";
import { AddButton } from "../add-button";
import { Reveal } from "../reveal";
import { Letters, Price } from "../ui";
import { useScene } from "../use-scene";
import { Hand } from "./hand";

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Juice that can be seen on each flavour's own colour. */
const SPILL: Record<string, JuiceName> = { apple: "banana", kiwi: "pineapple", mango: "banana", pineapple: "mango", banana: "pineapple", mixed: "kiwi" };

/** First screen on a phone: throw the pouch left or right to change flavour, and buy it right there. */
export function SwipeHero({ items, index, onChange }: { items: Item[]; index: number; onChange: (index: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), paint = useRef<HTMLDivElement>(null), wet = useRef<HTMLDivElement>(null), floats = useRef<HTMLDivElement>(null), root = useRef<HTMLElement>(null), slices = useRef<Slices | null>(null);
  const press = useRef<{ x: number; far: number } | null>(null), [played, setPlayed] = useState(false), item = items[index], c = copy.phone;

  const start = useCallback(async (view: HTMLCanvasElement) => {
    const { SwipeScene } = await import("@/three/swipe-scene"), colours = items.map((i) => rgb(i.colour)), n = items.length;
    const made = new SwipeScene(view, items.map((i) => i.model as Flavour));
    let last = "";
    made.onMove = (pos) => { // the background is always a mix of the two pouches you are between
      const a = Math.floor(pos), t = Math.min(1, Math.max(0, (pos - a - 0.15) / 0.7)), from = colours[((a % n) + n) % n], to = colours[(((a + 1) % n) + n) % n];
      const now = `rgb(${from.map((v, k) => Math.round(v + (to[k] - v) * t)).join(" ")})`;
      if (now !== last && paint.current) { paint.current.style.background = now; last = now; }
    };
    made.onPick = onChange;
    made.onSplash = (x, y, i, power) => { const b = wet.current?.getBoundingClientRect(); if (wet.current && b) splat(wet.current, x - b.left, y - b.top, SPILL[items[i].model ?? "mixed"], power); };
    await made.load(0);
    return made;
  }, [items, onChange]);
  const { scene, ready } = useScene(canvas, start);

  useEffect(() => {
    const box = floats.current, section = root.current;
    if (!box || !section || !canMove()) return;
    let frame = 0, last = 0;
    const loop = (now: number) => { frame = requestAnimationFrame(loop); slices.current?.update(Math.min(0.04, (now - last) / 1000)); last = now; };
    const near = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (!e.isIntersecting) return;
      slices.current ??= new Slices(box, section, { fruits: fruitsIn(items[0].model) });
      last = performance.now();
      frame = requestAnimationFrame(loop);
    });
    near.observe(box);
    return () => { cancelAnimationFrame(frame); near.disconnect(); slices.current?.destroy(); slices.current = null; };
  }, [items]);
  useEffect(() => { if (isPhone()) document.documentElement.style.setProperty("--pick", item.colour); if (!ready && paint.current) paint.current.style.background = item.colour; }, [item.colour, ready]);
  useEffect(() => { slices.current?.change(fruitsIn(item.model)); }, [item.model]);

  const choose = (to: number) => { setPlayed(true); buzz(8); if (scene.current) scene.current.show(to); else onChange(to); };
  return (
    <section ref={root} className="ph-hero wet" style={{ color: item.ink }} aria-roledescription="carousel" aria-label={c.pick}>
      <div ref={paint} className="absolute inset-0 -z-10" style={{ background: items[0].colour }} aria-hidden />
      <div ref={floats} className="slices" aria-hidden /><div ref={wet} className="liquid" aria-hidden />
      <div className="ph-swipe" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press.current = { x: e.clientX, far: 0 }; scene.current?.grab(); }}
        onPointerMove={(e) => { const p = press.current; if (!p) return; const by = e.clientX - p.x; p.x = e.clientX; p.far += Math.abs(by); scene.current?.drag(by); if (p.far > 24 && !played) setPlayed(true); }}
        onPointerUp={() => { scene.current?.release(); if (press.current && press.current.far < 8) { scene.current?.tap(); buzz(12); } press.current = null; }}
        onPointerCancel={() => { scene.current?.release(); press.current = null; }}>
        {!ready && <Image key={item.sku} src={item.image} alt="" width={800} height={960} preload={index === 0} sizes="60vw" className="swap absolute inset-0 m-auto h-[62%] w-auto" />}
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full ${ready ? "" : "invisible"}`} />
        {ready && !played && <Hand move="swipe" text={c.swipe} />}
      </div>
      <Reveal as="h1" className="pointer-events-none relative pt-5 text-center text-[clamp(2rem,9.4vw,2.7rem)]"><Letters text={copy.hero.title.replaceAll("*", "")} /></Reveal>
      <div className="relative mx-4 mt-auto rounded-[1.8rem] bg-forest p-5 text-cream shadow-deep">
        <div className="flex items-start justify-between gap-3" aria-live="polite">
          <div key={item.sku} className="swap min-w-0"><h2 className="text-2xl"><Link href={`/shop/${item.slug}`}>{item.shortName}</Link></h2><p className="mt-1 text-sm leading-snug text-mint">{item.tagline}</p></div>
          <div className="flex-none text-right"><Price amounts={item.price} className="text-xl font-semibold text-gold" /><p className="text-sm text-mint">{item.label}</p></div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <div role="group" aria-label={c.pick} className="-ml-2 flex">
            {items.map((f, i) => (
              <button key={f.sku} type="button" aria-label={f.shortName} aria-pressed={i === index} onClick={() => choose(i)} className="group grid h-11 w-8 place-items-center">
                <span className="size-4 rounded-full border-2 border-cream/40 transition-[scale,border-color] duration-500 ease-spring group-aria-pressed:scale-150 group-aria-pressed:border-cream" style={{ background: f.colour }} />
              </button>
            ))}
          </div>
          <AddButton item={item} label={copy.product.add} className="px-5!" />
        </div>
      </div>
    </section>
  );
}
