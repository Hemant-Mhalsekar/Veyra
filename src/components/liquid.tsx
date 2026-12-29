"use client";
import { useEffect, useRef } from "react";
import { rippleAt, onSplash } from "@/fx/events";
import { Juice, type JuiceName } from "@/fx/juice";

/** Lets products in this section splash: clicking anything marked data-juice, and pouches that land or open. */
export function Liquid() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const view = canvas.current, section = view?.parentElement?.parentElement;
    if (!view || !section || !document.documentElement.classList.contains("motion") || !Juice.supported()) return;
    const juice = new Juice(view);
    let frame = 0, last = 0, seen = false, rel = 0;
    const edge = section.querySelector(":scope > .edge:not(.edge-hang)");
    juice.onLand = (x, y, force) => { const b = view.getBoundingClientRect(); rippleAt({ x: b.left + x, y: b.top + y, force }); };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const v = view.getBoundingClientRect(), s = section.getBoundingClientRect(), next = s.top - v.top;
      juice.shift(rel - next);
      rel = next;
      juice.surface = edge ? s.bottom - v.top - 34 : Infinity;
      juice.update(Math.min(0.033, (now - last) / 1000));
      last = now;
    };
    const near = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen) { last = performance.now(); frame = requestAnimationFrame(loop); }
    });
    const sizes = new ResizeObserver(() => juice.resize());
    const splash = (x: number, y: number, flavour: JuiceName, power: number) => {
      const b = view.getBoundingClientRect();
      if (seen && y > b.top && y < b.bottom) juice.splash(x - b.left, y - b.top, flavour, power);
    };
    const click = (e: MouseEvent) => {
      const flavour = (e.target as HTMLElement).closest<HTMLElement>("[data-juice]")?.dataset.juice as JuiceName | undefined;
      if (flavour && e.clientX) splash(e.clientX, e.clientY, flavour, 0.8);
    };
    const stop = onSplash(({ x, y, flavour, power }) => splash(x, y, flavour, power));
    near.observe(section);
    sizes.observe(view);
    section.addEventListener("click", click);
    return () => { cancelAnimationFrame(frame); stop(); near.disconnect(); sizes.disconnect(); section.removeEventListener("click", click); };
  }, []);
  return <div className="liquid" aria-hidden><canvas ref={canvas} /></div>;
}
