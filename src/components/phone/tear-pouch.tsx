"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { splashAt } from "@/fx/events";
import { buzz } from "@/fx/phone";
import type { Item } from "@/lib/catalogue-query";
import type { Flavour } from "@/three/kit";
import { Edge } from "../edge";
import { Liquid } from "../liquid";
import { Reveal } from "../reveal";
import { Letters } from "../ui";
import { useScene } from "../use-scene";
import { Hand } from "./hand";

/** Pull the strip across with a finger: it tears, the pouch opens, the fruit pours out. */
export function TearPouch({ item }: { item: Item }) {
  const flavour = item.model as Flavour, canvas = useRef<HTMLCanvasElement>(null), press = useRef<{ x0: number; x: number; ticks: number } | null>(null), now = useRef(flavour);
  const [open, setOpen] = useState(false), c = copy.phone;
  useEffect(() => { now.current = flavour; });
  const start = useCallback(async (view: HTMLCanvasElement) => {
    const { PouchScene } = await import("@/three/pouch-scene"), made = new PouchScene(view);
    made.onSplash = (x, y, power) => splashAt({ x, y, flavour: now.current, power });
    await made.load(now.current);
    return made;
  }, []);
  const { scene, ready } = useScene(canvas, start);
  useEffect(() => { if (ready) void scene.current?.load(flavour).then(() => setOpen(scene.current?.opened ?? false)).catch(() => undefined); }, [ready, flavour, scene]);

  const opened = () => { setOpen(true); buzz([18, 40, 30]); };
  return (
    <section className="dark wet pb-28 pt-28">
      <Liquid /><Edge colour="var(--pick, #F2994A)" hang /><Edge colour="var(--color-cream)" />
      <div className="wrap text-center"><Reveal as="h2" className="heading"><Letters text={c.tearTitle} tone="glow" /></Reveal><p className="mt-3 text-mint">{ready ? c.tearText : copy.burst.text}</p></div>
      <div className="relative mx-auto mt-2 h-[56svh] w-full max-w-md">
        <Image src={item.image} alt="" width={800} height={960} sizes="60vw" className={`absolute inset-0 m-auto h-[80%] w-auto ${ready ? "opacity-0" : ""}`} />
        <canvas ref={canvas} aria-hidden className={`spill ${ready ? "" : "invisible"}`} />
        <div className={`absolute inset-0 touch-pan-y ${ready ? "" : "hidden"}`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press.current = { x0: e.clientX, x: e.clientX, ticks: 0 }; }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p) return;
            const by = e.clientX - p.x, pull = (e.clientX - p.x0) / (e.currentTarget.clientWidth * 0.34);
            p.x = e.clientX;
            if (scene.current?.opened) { scene.current.drag(by); return; } // once open, the same drag spins it
            const tick = Math.floor(Math.abs(pull) * 6);
            if (tick > p.ticks) { p.ticks = tick; buzz(6); } // the strip gives way tooth by tooth
            if (scene.current?.pull(Math.abs(pull), pull)) { press.current = null; opened(); }
          }}
          onPointerUp={() => { if (press.current && scene.current?.letGo()) opened(); press.current = null; }} onPointerCancel={() => { scene.current?.letGo(); press.current = null; }} />
        {ready && !open && <Hand move="swipe" text={c.tear} high />}
      </div>
      <div className={`relative mt-4 text-center ${ready ? "" : "invisible"}`}>
        <button type="button" className="btn" onClick={() => { const next = !open; scene.current?.toggle(next); if (next) opened(); else setOpen(false); }}>{open ? c.close : c.tearTap}</button>
      </div>
    </section>
  );
}
