"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { buzz, canMove } from "@/fx/phone";
import { Reveal } from "../reveal";
import { Letters } from "../ui";
import { Hand } from "./hand";

const GRID = 22;
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new window.Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Rub a juicy kiwi slice: frost spreads under the finger and leaves the freeze-dried chip. */
export function RubKiwi() {
  const canvas = useRef<HTMLCanvasElement>(null), api = useRef<{ finish(): void; reset(): void } | null>(null);
  const [ready, setReady] = useState(false), [gone, setGone] = useState(0), [touched, setTouched] = useState(false), c = copy.phone, done = gone >= 100;

  useEffect(() => {
    const view = canvas.current;
    if (!view || !canMove()) return;
    let off = false, frame = 0, dirty = false, finishing = false, last: { x: number; y: number } | null = null;
    const cells = new Set<number>();
    let total = 1;
    const near = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      const pictures = await Promise.all([load("/img/rub-fresh.webp"), load("/img/rub-dried.webp")]).catch(() => null);
      if (!pictures || off) return;
      const [fresh, dried] = pictures, size = Math.min(960, Math.round(view.clientWidth * Math.min(devicePixelRatio, 2)));
      const sheet = () => { const s = document.createElement("canvas"); s.width = s.height = size; return s; };
      view.width = view.height = size;
      const out = view.getContext("2d")!, mask = sheet(), frost = sheet(), top = sheet(), under = sheet();
      const m = mask.getContext("2d")!, f = frost.getContext("2d")!, t = top.getContext("2d")!, u = under.getContext("2d")!;
      const inside = (x: number, y: number) => Math.hypot(x - 0.5, y - 0.5) < 0.42;
      total = Array.from({ length: GRID * GRID }).filter((_, i) => inside((i % GRID + 0.5) / GRID, (Math.floor(i / GRID) + 0.5) / GRID)).length;

      const draw = () => {
        // Bottom: the dried chip, only where it was rubbed. Top: the fresh slice with a frosty rim, cut away there.
        u.globalCompositeOperation = "source-over"; u.clearRect(0, 0, size, size); u.drawImage(dried, 0, 0, size, size);
        u.globalCompositeOperation = "destination-in"; u.drawImage(mask, 0, 0);
        t.globalCompositeOperation = "source-over"; t.clearRect(0, 0, size, size); t.drawImage(fresh, 0, 0, size, size);
        t.globalCompositeOperation = "source-atop"; t.drawImage(frost, 0, 0);
        t.globalCompositeOperation = "destination-out"; t.drawImage(mask, 0, 0);
        out.clearRect(0, 0, size, size); out.drawImage(under, 0, 0); out.drawImage(top, 0, 0);
      };
      const stamp = (x: number, y: number, r: number) => {
        const soft = (g: CanvasRenderingContext2D, radius: number, colour: string, core: number) => {
          const fill = g.createRadialGradient(x, y, radius * core, x, y, radius);
          fill.addColorStop(0, colour); fill.addColorStop(1, colour.replace(/[\d.]+\)$/, "0)"));
          g.fillStyle = fill; g.beginPath(); g.arc(x, y, radius, 0, 7); g.fill();
        };
        soft(m, r, "rgba(0,0,0,1)", 0.55);
        soft(f, r * 1.65, "rgba(240,250,255,0.5)", 0.3);
        f.strokeStyle = "rgba(255,255,255,0.75)"; f.lineWidth = Math.max(1, size / 620);
        for (let i = 0; i < 3; i++) { // little ice needles around the edge
          const a = Math.random() * 6.28, d = r * (1 + Math.random() * 0.55), l = size * (0.006 + Math.random() * 0.012), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          f.beginPath();
          for (let k = 0; k < 3; k++) { const b = a + (k * Math.PI) / 3; f.moveTo(px - Math.cos(b) * l, py - Math.sin(b) * l); f.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); }
          f.stroke();
        }
        const cx = x / size, cy = y / size, reach = r / size;
        for (let i = 0; i < GRID * GRID; i++) { const gx = (i % GRID + 0.5) / GRID, gy = (Math.floor(i / GRID) + 0.5) / GRID; if (inside(gx, gy) && Math.hypot(gx - cx, gy - cy) < reach * 0.85) cells.add(i); }
        dirty = true;
      };
      const tick = () => {
        frame = 0;
        if (!dirty) return;
        dirty = false;
        draw();
        const part = Math.min(99, Math.round((cells.size / total) * 100));
        if (!finishing) setGone(part);
        if (part >= 72 && !finishing) finish();
      };
      const ask = () => { frame ||= requestAnimationFrame(tick); };
      const finish = () => {
        if (finishing) return;
        finishing = true;
        setTouched(true);
        const begin = performance.now();
        const grow = (time: number) => {
          if (off || !finishing) return;
          const k = Math.min(1, (time - begin) / 650);
          stamp(size / 2, size / 2, size * (0.12 + k * 0.5));
          draw(); dirty = false;
          if (k < 1) requestAnimationFrame(grow); else { setGone(100); buzz([12, 30, 45]); }
        };
        requestAnimationFrame(grow);
      };
      const reset = () => { finishing = false; cells.clear(); m.clearRect(0, 0, size, size); f.clearRect(0, 0, size, size); dirty = true; setGone(0); ask(); };
      const spot = (e: PointerEvent) => { const b = view.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * size, y: ((e.clientY - b.top) / b.height) * size }; };
      view.onpointerdown = (e) => { view.setPointerCapture(e.pointerId); last = spot(e); };
      view.onpointermove = (e) => {
        if (!last || finishing) return;
        const to = spot(e), far = Math.hypot(to.x - last.x, to.y - last.y), r = size * 0.095, n = Math.max(1, Math.ceil(far / (r * 0.4)));
        if (far < 2) return;
        for (let i = 1; i <= n; i++) stamp(last.x + ((to.x - last.x) * i) / n, last.y + ((to.y - last.y) * i) / n, r);
        last = to;
        setTouched(true);
        ask();
      };
      view.onpointerup = view.onpointercancel = () => { last = null; };
      api.current = { finish, reset };
      draw();
      setReady(true);
    }, { rootMargin: "300px" });
    near.observe(view);
    return () => { off = true; near.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  return (
    <section className="light wet pb-10 pt-8">
      <div className="wrap text-center"><Reveal as="h2" className="heading"><Letters text={copy.kiwi.title} tone="fruit" /></Reveal><p className="mt-3 text-moss">{copy.kiwi.text}</p></div>
      <div className="relative mx-auto mt-4 aspect-square w-[min(92vw,26rem)]">
        <Image src="/img/rub-fresh.webp" alt="A fresh kiwi slice" width={960} height={960} sizes="92vw" className={`absolute inset-0 size-full ${ready ? "opacity-0" : ""}`} />
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full touch-pan-y ${done ? "crunch" : ""}`} />
        {ready && !touched && <Hand move="rub" text={c.rub} />}
      </div>
      <div className={`wrap mt-4 text-center ${ready ? "" : "hidden"}`}>
        <div className="mx-auto h-2.5 max-w-xs overflow-hidden rounded-full bg-forest/12"><div className="h-full origin-left rounded-full bg-gradient-to-r from-[#74c043] to-gold transition-[scale] duration-300" style={{ scale: `${gone / 100} 1` }} /></div>
        <p aria-live="polite" className="mt-2 min-h-7 font-semibold">{done ? <span className="swap inline-block">{c.crunch}</span> : c.water.replace("{n}", String(gone))}</p>
        <button type="button" className="btn btn-line mt-2" onClick={() => (done ? api.current?.reset() : api.current?.finish())}>{done ? c.again : c.freeze}</button>
      </div>
    </section>
  );
}
