"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import type { Item } from "@/lib/catalogue-query";
import { splat } from "@/fx/splat";
import { isPhone, usePhone } from "@/fx/phone";
import { Slices } from "@/fx/slices";
import { fruitsIn, type Fruit } from "@/lib/fruit";
import type { StoryScene } from "@/three/story-scene";
import type { Flavour } from "@/three/kit";
import { CHAPTERS, STORY_LENGTH, storyTime, WORDS } from "@/three/timeline";
import { AddButton } from "./add-button";
import { Reveal } from "./reveal";
import { Icon, Letters, Price } from "./ui";

/** Width of the colour circles that grow over the background. Scaling a small circle is free, redrawing a big one is not. */
const SPOT = 512;
const LOADER = ["mango-chunk", "apple-dice", "kiwi-chip", "pineapple-chunk", "banana-chip"];
/** Which slices float behind each scene. */
const SLICES: Fruit[][] = [["kiwi", "apple", "mango", "pineapple", "banana"], ["mango"], ["pineapple", "apple", "kiwi", "banana", "mango"], ["kiwi"], ["apple", "mango", "kiwi", "banana", "pineapple"]];
const ramp = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function Poster({ src, w, h }: { src: string; w: number; h: number }) {
  return <Image src={src} alt="" width={w} height={h} className="poster" />;
}

export function Story({ items }: { items: Item[] }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<StoryScene | null>(null), wet = useRef<HTMLDivElement>(null), floats = useRef<HTMLDivElement>(null), fruit = useRef<Slices | null>(null);
  const phone = usePhone(); // phones have their own home page
  const [state, setState] = useState<"waiting" | "ready" | "flat">("waiting");
  const [index, setIndex] = useState(0), item = items[index];
  const wash = useRef<HTMLDivElement>(null), glow = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), flood = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current, cv = canvas.current;
    if (!el || !cv || phone || isPhone() || !document.documentElement.classList.contains("motion")) return;
    const box = el, view = cv;
    const slices = floats.current ? new Slices(floats.current, box, { fruits: SLICES[0] }) : null;
    fruit.current = slices;
    let chapter = 0, start = 0, screen = 1, reach = 1, live: StoryScene | null = null, frame = 0, last = 0, seen = true, gone = false, t = -1, seenAt = 0;
    const copies = [...box.querySelectorAll<HTMLElement>(".scene-copy")].map((node) => ({ node, title: node.querySelector(".letters"), o: -1 }));
    const timed = [...box.querySelectorAll<HTMLElement>("[data-at]")].map((node) => ({ node, at: Number(node.dataset.at), on: false }));
    let words = 0;
    /** Everything that needs the page's layout is measured here, never while scrolling. */
    const measure = () => {
      start = box.getBoundingClientRect().top + scrollY;
      screen = stage.current?.clientHeight || innerHeight;
      reach = (Math.hypot(view.clientWidth, view.clientHeight) * 1.03) / SPOT;
      live?.resize(screen);
      slices?.measure();
    };
    const spot = (node: HTMLElement | null, size: number, x: number, y: number) => {
      if (node) node.style.transform = `translate3d(${(x * view.clientWidth).toFixed(1)}px,${(y * screen).toFixed(1)}px,0) scale(${(size * reach * 2).toFixed(3)})`;
    };
    const paint = () => {
      copies.forEach((c, i) => {
        const [a, b, y, z] = WORDS[i], inn = ramp(t, a, b), out = ramp(t, y, z), o = Math.round(inn * (1 - out) * 1000) / 1000;
        if (o === c.o) return;
        if ((o < 0.05) !== (c.o < 0.05) || c.o < 0) c.node.inert = o < 0.05;
        c.o = o;
        c.node.style.opacity = String(o);
        c.node.style.transform = `translate3d(0,${((1 - inn) * 54 - out * 54).toFixed(1)}px,0)`;
        if (i) c.title?.classList.toggle("in", inn > 0.3);
      });
      for (const m of timed) if (m.on !== t >= m.at) { m.on = !m.on; m.node.classList.toggle("on", m.on); }
      const wide = view.clientWidth > screen, on = ramp(t, 1.6, 1.92), off = ramp(t, 3.76, 3.99);
      spot(wash.current, on * (1 - off), off > 0 || !wide ? 0.5 : 0.72, off > 0 ? 1 : 0.7);
      if (glow.current) glow.current.style.opacity = (ramp(t, 1.9, 2.1) * (1 - ramp(t, 3.6, 3.76))).toFixed(3);
      spot(flood.current, ramp(t, 4.78, 5), wide ? 0.28 : 0.5, 0.58);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!seen || !live) return;
      // The picture glides towards the scroll position, so uneven wheels and thumbs still look smooth.
      const goal = storyTime((scrollY - start) / screen);
      t = t < 0 || Math.abs(goal - t) > 1.4 ? goal : t + (goal - t) * (1 - Math.exp(-dt * 7.5));
      live.t = t;
      live.update(dt);
      paint();
      const next = CHAPTERS.filter((c) => t >= c).length;
      if (next !== chapter) { chapter = next; words = now + 450; slices?.change(next < 5 ? SLICES[next] : fruitsIn(live.flavour)); }
      if (words && now > words) { words = 0; slices?.readText(); }
      slices?.update(dt);
      if (mouse.x >= 0 && now - seenAt > 140) { seenAt = now; box.style.cursor = live.hovering(mouse.x, mouse.y) || slices?.over(mouse.x, mouse.y - (floats.current?.getBoundingClientRect().top ?? 0)) ? "pointer" : ""; }
    };
    const mouse = { x: -1, y: -1 };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; live?.setPointer(e.clientX, e.clientY); } };
    const click = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a,button") || !floats.current) return; if (live?.poke(e.clientX, e.clientY)) return; const r = floats.current.getBoundingClientRect(); slices?.poke(e.clientX - r.left, e.clientY - r.top); };
    const sizes = new ResizeObserver(measure);
    const near = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    const lost = () => { if (!gone) { live?.destroy(); live = scene.current = null; cancelAnimationFrame(frame); setState("flat"); } };

    (async () => {
      try {
        const { StoryScene } = await import("@/three/story-scene");
        if (gone) return;
        live = scene.current = new StoryScene(view);
        live.onSplash = (x, y, flavour, power) => { const b = wet.current?.getBoundingClientRect(); if (wet.current && b) splat(wet.current, x - b.left, y - b.top, flavour, power); };
        await live.load();
        if (gone) return;
        measure();
        setState("ready");
        sizes.observe(view);
        if (stage.current) sizes.observe(stage.current);
        near.observe(box);
        view.addEventListener("webglcontextlost", lost);
        addEventListener("pointermove", move, { passive: true });
        box.addEventListener("click", click);
        frame = requestAnimationFrame((now) => { last = now; loop(now); });
      } catch (error) {
        console.warn("3D is not available here, showing pictures instead.", error);
        lost();
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      near.disconnect();
      view.removeEventListener("webglcontextlost", lost);
      removeEventListener("pointermove", move);
      box.removeEventListener("click", click);
      live?.destroy();
      slices?.destroy();
      scene.current = null;
    };
  }, [phone]);

  const choose = useCallback((next: number, direction: number) => {
    const to = (next + items.length) % items.length;
    if (to === index) return;
    setIndex(to);
    scene.current?.pick(items[to].model as Flavour, direction);
    fruit.current?.change(fruitsIn(items[to].model));
    document.documentElement.style.setProperty("--pick", items[to].colour); // the liquid edge below is this colour too
    const box = flood.current;
    if (!box) return;
    // The new colour spills out from behind the pouch.
    const spill = document.createElement("div"), view = box.parentElement!, w = view.clientWidth, h = stage.current?.clientHeight || innerHeight, wide = w > h;
    const place = `translate3d(${w * (wide ? 0.28 : 0.5)}px,${h * (wide ? 0.55 : 0.42)}px,0)`, full = ((Math.hypot(w, view.clientHeight) * 1.03) / SPOT) * 2;
    spill.className = "story-spot";
    spill.style.background = items[to].colour;
    spill.style.transform = `${place} scale(0)`;
    box.after(spill);
    spill.animate([{ transform: `${place} scale(0)` }, { transform: `${place} scale(${full})` }], { duration: 800, easing: "cubic-bezier(.3,0,.2,1)", delay: 180, fill: "forwards" })
      .finished.catch(() => undefined).finally(() => { box.style.background = items[to].colour; spill.remove(); });
  }, [index, items]);

  const { hero, meet, burst, kiwi, morph, pick } = copy;

  return (
    <div ref={root} className={`story ${state === "flat" ? "is-flat" : ""}`} data-ready={state === "ready" ? "" : undefined}>
      <div className="story-track" aria-hidden><div className="story-view">
        <div ref={wash} className="story-spot bg-forest" />
        <div ref={glow} className="story-glow" />
        <div ref={flood} className="story-spot" style={{ background: items[0].colour }} />
        <div ref={floats} className="slices" />
        <div ref={wet} className="liquid" />
        <canvas ref={canvas} />
      </div></div>

      <div className="story-scroll" style={{ "--len": STORY_LENGTH } as React.CSSProperties}><div ref={stage} className="story-stage">
      <section className="scene" data-scene="0">
        <div className="scene-stage"><div className="scene-copy text-center">
          <Reveal as="h1" className="display pt-[5svh]"><Letters text={hero.title} /></Reveal>
          <Reveal n={6} className="rise mx-auto mt-4 max-w-md text-lg text-moss">{hero.text}</Reveal>
          <Poster src="/img/lineup.webp" w={1800} h={760} />
          <div className="loader absolute inset-x-0 top-[58%]" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {LOADER.map((p, n) => <img key={p} src={`/img/dried-${p}.webp`} alt="" style={{ "--n": n } as React.CSSProperties} />)}
          </div>
          <p className="needs-3d absolute inset-x-0 bottom-2 flex flex-col items-center gap-1 text-sm font-medium text-moss">{hero.hint}<span className="nudge"><Icon name="down" size={20} /></span></p>
        </div></div>
      </section>

      <section className="scene" data-scene="1">
        <div className="scene-stage"><div className="scene-copy">
          <div className="pt-[4svh] text-center"><h2 className="heading"><Letters text={meet.title} /></h2><p className="mx-auto mt-3 max-w-md text-moss">{meet.text}</p></div>
          <Poster src="/img/pouch-mango.webp" w={800} h={960} />
          <div className="place absolute inset-x-0 bottom-[4.6rem] lg:static">
            {meet.notes.map((note, i) => (
              <div key={note.title} data-at={0.92 + i * 0.13} className={`at note ${["note-left lg:top-[42%]", "note-left lg:top-[62%]", "note-right lg:top-[52%]"][i]}`}>
                <h3 className="font-sans! text-base! font-semibold tracking-normal!">{note.title}</h3><p className="text-moss lg:text-[0.9375rem]">{note.text}</p>
              </div>
            ))}
          </div>
          <div className="needs-3d absolute inset-x-0 bottom-2 text-center"><button type="button" className="btn" onClick={() => scene.current?.tapOpen()}>{meet.tap}</button></div>
        </div></div>
      </section>

      <section className="scene scene-dark on-dark" data-scene="2">
        <div className="scene-stage"><div className="scene-copy lg:grid lg:items-center">
          <div className="max-w-md pt-[4svh] max-lg:mx-auto max-lg:text-center lg:pt-0"><h2 className="heading"><Letters text={burst.title} tone="glow" /></h2><p className="mt-4 text-lg text-mint">{burst.text}</p></div>
          <Poster src="/img/pouch-mixed.webp" w={800} h={960} />
        </div></div>
      </section>

      <section className="scene scene-dark on-dark" data-scene="3">
        <div className="scene-stage"><div className="scene-copy lg:grid lg:items-center">
          <div className="flex h-full flex-col pt-[4svh] max-lg:text-center lg:ml-auto lg:h-auto lg:w-[46%] lg:pt-0">
            <h2 className="heading"><Letters text={kiwi.title} tone="fresh" /></h2><p className="mt-3 text-mint lg:text-lg">{kiwi.text}</p>
            <Poster src="/img/kiwi-macro.webp" w={1376} h={768} />
            <ol className="mt-auto grid gap-2.5 text-left lg:mt-9 lg:gap-6">
              {kiwi.steps.map((s, i) => (
                <li key={s.title} data-at={3.02 + i * 0.17} className="at border-l-2 border-gold pl-4"><h3 className="font-sans! text-base! font-semibold tracking-normal! text-gold">{s.title}</h3><p className="text-[0.9375rem] leading-snug text-cream/85">{s.text}</p></li>
              ))}
            </ol>
          </div>
        </div></div>
      </section>

      <section className="scene" data-scene="4">
        <div className="scene-stage"><div className="scene-copy flex flex-col">
          <div className="pt-[4svh] text-center"><h2 className="heading"><Letters text={morph.title} /></h2><p className="mt-3 text-moss">{morph.text}</p></div>
          <Poster src="/img/fresh-to-dried.webp" w={1376} h={768} />
          <ol className="mx-auto mt-auto grid w-full max-w-4xl grid-cols-2 gap-x-5 gap-y-2 pb-4 lg:grid-cols-4">
            {morph.steps.map((s, i) => <li key={s} data-at={4.06 + i * 0.14} className="at flex items-center gap-3 font-semibold"><span className="grid size-9 flex-none place-items-center rounded-full bg-forest font-bold text-gold">{i + 1}</span>{s}</li>)}
          </ol>
        </div></div>
      </section>

      <section className="scene" data-scene="5" style={{ "--flat": item.colour, color: item.ink } as React.CSSProperties} aria-label={pick.title}>
        <div className="scene-stage pick-stage"><div className="scene-copy flex flex-col transition-colors duration-500">
          <div className="flex items-end justify-between pt-[3svh]">
            <h2 className="heading"><Letters text={pick.title} /></h2>
            <div className="flex gap-2">
              {([["left", -1, pick.previous], ["right", 1, pick.next]] as const).map(([icon, d, label]) => (
                <button key={icon} type="button" aria-label={label} onClick={() => choose(index + d, d)} className="btn btn-line size-12 p-0!"><Icon name={icon} /></button>
              ))}
            </div>
          </div>
          <Image key={item.sku} src={item.image} alt="" width={800} height={960} className="poster" />
          <div className="mt-auto w-full rounded-[2rem] bg-forest p-6 text-cream shadow-deep lg:my-auto lg:ml-auto lg:w-[47%] lg:p-10">
            <div aria-live="polite">
              <p className="eyebrow text-gold">{item.label} · {item.kind === "mixed" ? "five real fruits" : "100% real fruit"}</p>
              <h3 key={item.sku} className="swap mt-1 text-[clamp(1.7rem,3.4vw,3.1rem)] lg:mt-3">{item.name}</h3>
              <p className="mt-2 text-mint max-lg:line-clamp-2 lg:mt-4 lg:text-lg">{item.description}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-7">
              <Price amounts={item.price} className="text-2xl font-semibold text-gold" />
              <AddButton item={item} label={pick.add} />
              <Link href={`/shop/${item.slug}`} className="py-2 font-semibold underline decoration-gold decoration-2 underline-offset-4 max-sm:hidden">{pick.more}</Link>
            </div>
            <div role="group" aria-label={pick.title} className="-ml-2 mt-3 flex lg:mt-6">
              {items.map((f, i) => (
                <button key={f.sku} type="button" aria-label={f.shortName} aria-pressed={i === index} onClick={() => choose(i, i > index ? 1 : -1)} className="group grid size-11 place-items-center">
                  <span className="size-6 rounded-full border-2 border-cream/40 transition-[scale,border-color] duration-500 ease-spring group-hover:scale-125 group-aria-pressed:scale-135 group-aria-pressed:border-cream" style={{ background: f.colour }} />
                </button>
              ))}
            </div>
          </div>
        </div></div>
      </section>
      </div></div>
    </div>
  );
}
