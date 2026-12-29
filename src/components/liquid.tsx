"use client";
import { useEffect, useRef } from "react";
import { onSplash } from "@/fx/events";
import { splat, type JuiceName } from "@/fx/splat";

/** Lets products in this section splash: clicking anything marked data-juice, and pouches that land or open. */
export function Liquid() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = root.current, section = box?.parentElement;
    if (!box || !section || !document.documentElement.classList.contains("motion")) return;
    const splash = (x: number, y: number, flavour: JuiceName, power: number) => {
      const b = box.getBoundingClientRect();
      if (y > b.top && y < b.bottom) splat(box, x - b.left, y - b.top, flavour, power);
    };
    const click = (e: MouseEvent) => {
      const flavour = (e.target as HTMLElement).closest<HTMLElement>("[data-juice]")?.dataset.juice as JuiceName | undefined;
      if (flavour && e.clientX) splash(e.clientX, e.clientY, flavour, 0.8);
    };
    const stop = onSplash(({ x, y, flavour, power }) => splash(x, y, flavour, power));
    section.addEventListener("click", click);
    return () => { stop(); section.removeEventListener("click", click); };
  }, []);
  return <div ref={root} className="liquid" aria-hidden />;
}
