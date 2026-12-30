"use client";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { copy } from "@/content/en";
import { splashAt } from "@/fx/events";
import type { Flavour } from "@/three/kit";
import { BundleFan } from "./bundle-fan";
import { Icon } from "./ui";
import { useScene } from "./use-scene";

/** The bundle on a turntable: drag it round, tap a pouch to open it, or open all five. */
export function BundleStage({ names }: { names: Partial<Record<Flavour, string>> }) {
  const canvas = useRef<HTMLCanvasElement>(null), [front, setFront] = useState<Flavour>("mango"), press = useRef<{ x: number; y: number; far: number } | null>(null), c = copy.bundle;
  const start = useCallback(async (view: HTMLCanvasElement) => {
    const { BundleScene } = await import("@/three/bundle-scene"), made = new BundleScene(view);
    made.onFront = setFront;
    made.onSplash = (x, y, flavour, power) => splashAt({ x, y, flavour, power });
    await made.load();
    return made;
  }, []);
  const { scene, ready } = useScene(canvas, start);
  const arrow = "btn btn-line size-12 p-0!";
  return (
    <div>
      <div className="relative aspect-[5/4] max-h-[64svh] w-full">
        <div className={`absolute inset-0 grid place-items-center transition-opacity ${ready ? "opacity-0" : ""}`}><BundleFan className="is-open w-full" sizes="(max-width: 1023px) 45vw, 300px" /></div>
        <canvas ref={canvas} aria-hidden className={`spill ${ready ? "" : "invisible"}`} />
        <div className={`absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing ${ready ? "" : "hidden"}`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press.current = { x: e.clientX, y: e.clientY, far: 0 }; scene.current?.grab(); }}
          onPointerMove={(e) => { if (press.current) { press.current.far += Math.abs(e.movementX); scene.current?.drag(e.movementX); } }}
          onPointerUp={(e) => { scene.current?.release(); if (press.current && press.current.far < 8) scene.current?.tap(e.clientX, e.clientY); press.current = null; }}
          onPointerCancel={() => { scene.current?.release(); press.current = null; }} />
      </div>
      <div className={`relative ${ready ? "" : "invisible"}`}>
        <div className="flex items-center justify-center gap-3">
          <button type="button" aria-label={c.previous} className={arrow} onClick={() => scene.current?.turn(-1)}><Icon name="left" /></button>
          <Link href={`/shop/${front}`} className="min-w-44 rounded-full px-3 py-2 text-center font-semibold underline decoration-gold decoration-2 underline-offset-4"><span key={front} className="swap inline-block">{names[front] ?? front}</span></Link>
          <button type="button" aria-label={c.next} className={arrow} onClick={() => scene.current?.turn(1)}><Icon name="right" /></button>
        </div>
        <div className="mt-3 text-center"><button type="button" className="btn" onClick={() => scene.current?.openAll()}>{c.openAll}</button><p className="mt-2 text-sm text-moss">{c.hint}</p></div>
      </div>
    </div>
  );
}
