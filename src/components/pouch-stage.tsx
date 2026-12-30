"use client";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { copy } from "@/content/en";
import { splashAt } from "@/fx/events";
import type { Flavour } from "@/three/kit";
import { Icon } from "./ui";
import { useScene } from "./use-scene";

/** A pouch to play with. Shows the picture first, then swaps in the 3D one when it is ready. */
export function PouchStage({ flavour, name }: { flavour: Flavour; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), [open, setOpen] = useState(false), [zoom, setZoom] = useState(false), p = copy.product;
  const start = useCallback(async (view: HTMLCanvasElement) => {
    const { PouchScene } = await import("@/three/pouch-scene"), made = new PouchScene(view);
    made.onSplash = (x, y, power) => splashAt({ x, y, flavour, power });
    await made.load(flavour);
    return made;
  }, [flavour]);
  const { scene, ready } = useScene(canvas, start, flavour);
  const chip = "min-h-11 rounded-full px-4 text-sm font-semibold transition-[background-color,scale] duration-300 hover:bg-forest/10 active:scale-92";
  return (
    <div>
      <div className="relative aspect-[4/5] max-h-[68svh] w-full">
        <Image src={`/img/pouch-${flavour}.webp`} alt={`${name} pouch`} width={800} height={960} preload sizes="(max-width: 1024px) 90vw, 600px" className={`absolute inset-0 m-auto h-[86%] w-auto transition-opacity duration-200 ${ready ? "opacity-0" : ""}`} />
        <canvas ref={canvas} aria-hidden className={`spill ${ready ? "" : "invisible"}`} />
        <div className={`absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing ${ready ? "" : "hidden"}`} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.buttons) scene.current?.drag(e.movementX); }} />
      </div>
      <div className={`relative flex flex-wrap items-center justify-center gap-1 transition-opacity ${ready ? "" : "invisible opacity-0"}`}>
        <button type="button" className={chip} onClick={() => scene.current?.turn(0)}>{p.front}</button>
        <button type="button" className={chip} onClick={() => scene.current?.turn(180)}>{p.back}</button>
        <button type="button" aria-pressed={zoom} className={`${chip} inline-flex items-center gap-1.5`} onClick={() => { scene.current?.zoom(!zoom); setZoom(!zoom); }}><Icon name="zoom" size={18} />{p.zoom}</button>
        <button type="button" className="btn ml-2" onClick={() => { scene.current?.turn(0); scene.current?.toggle(!open); setOpen(!open); }}>{open ? p.close : p.open}</button>
      </div>
      <p className={`relative mt-2 text-center text-sm text-moss ${ready ? "" : "invisible"}`}>{p.drag}</p>
    </div>
  );
}
