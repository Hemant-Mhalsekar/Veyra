"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { splashAt } from "@/fx/events";
import type { Flavour } from "@/three/kit";
import type { PouchScene } from "@/three/pouch-scene";
import { Icon } from "./ui";

/** A pouch to play with. Shows the picture first, then swaps in the 3D one when it is ready. */
export function PouchStage({ flavour, name, dark = false }: { flavour: Flavour; name: string; dark?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<PouchScene | null>(null);
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false), [zoom, setZoom] = useState(false);
  const p = copy.product;

  useEffect(() => {
    const view = canvas.current;
    if (!view || !document.documentElement.classList.contains("motion")) return;
    let live: PouchScene | null = null, frame = 0, last = 0, gone = false, seen = true;
    const sizes = new ResizeObserver(() => live?.resize()), near = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    const stop = () => { cancelAnimationFrame(frame); live?.destroy(); live = scene.current = null; setReady(false); };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (seen) live?.update(Math.min(0.05, (now - last) / 1000));
      last = now;
    };
    (async () => {
      try {
        const { PouchScene } = await import("@/three/pouch-scene");
        if (gone) return;
        live = scene.current = new PouchScene(view);
        live.onSplash = (x, y, power) => splashAt({ x, y, flavour, power });
        await live.load(flavour);
        if (gone) return;
        setReady(true);
        sizes.observe(view);
        near.observe(view);
        view.addEventListener("webglcontextlost", stop);
        frame = requestAnimationFrame((now) => { last = now; loop(now); });
      } catch (error) {
        console.warn("3D is not available here, showing the picture instead.", error);
        if (!gone) stop();
      }
    })();
    return () => { gone = true; sizes.disconnect(); near.disconnect(); view.removeEventListener("webglcontextlost", stop); stop(); };
  }, [flavour]);

  const drag = (e: React.PointerEvent) => { if (e.buttons) scene.current?.drag(e.movementX); };
  const chip = `min-h-11 rounded-full px-4 text-sm font-semibold transition-[background-color,scale] duration-300 active:scale-92 ${dark ? "hover:bg-cream/10" : "hover:bg-forest/10"}`;
  return (
    <div>
      <div className="relative aspect-[4/5] max-h-[68svh] w-full">
        <Image src={`/img/pouch-${flavour}.webp`} alt={`${name} pouch`} width={800} height={960} preload sizes="(max-width: 1024px) 90vw, 600px" className={`absolute inset-0 m-auto h-[86%] w-auto transition-opacity duration-200 ${ready ? "opacity-0" : ""}`} />
        <canvas ref={canvas} aria-hidden onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} className={`absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing ${ready ? "" : "invisible"}`} />
      </div>
      <div className={`flex flex-wrap items-center justify-center gap-1 transition-opacity ${ready ? "" : "invisible opacity-0"}`}>
        <button type="button" className={chip} onClick={() => scene.current?.turn(0)}>{p.front}</button>
        <button type="button" className={chip} onClick={() => scene.current?.turn(180)}>{p.back}</button>
        <button type="button" aria-pressed={zoom} className={`${chip} inline-flex items-center gap-1.5`} onClick={() => { scene.current?.zoom(!zoom); setZoom(!zoom); }}><Icon name="zoom" size={18} />{p.zoom}</button>
        <button type="button" className="btn ml-2" onClick={() => { scene.current?.turn(0); scene.current?.toggle(!open); setOpen(!open); }}>{open ? p.close : p.open}</button>
      </div>
      <p className={`mt-2 text-center text-sm ${dark ? "text-mint" : "text-moss"} ${ready ? "" : "invisible"}`}>{p.drag}</p>
    </div>
  );
}
