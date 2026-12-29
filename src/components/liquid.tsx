"use client";
import { useEffect, useRef } from "react";
import { Juice, type JuiceName } from "@/fx/juice";
import { onSplash } from "@/fx/events";

/**
 * Juice behind a section. Put it first inside a section with the class "wet".
 * `pool` is the colour of the next section: its surface becomes a moving, splashing edge between the two.
 */
export function Liquid({ colours, pool }: { colours: JuiceName[]; pool?: JuiceName }) {
  const canvas = useRef<HTMLCanvasElement>(null), key = colours.join();
  useEffect(() => {
    const view = canvas.current, section = view?.parentElement?.parentElement;
    if (!view || !section || !document.documentElement.classList.contains("motion") || !Juice.supported()) return;
    const names = key.split(",") as JuiceName[], juice = new Juice(view, names, pool);
    let frame = 0, last = 0, seen = false, entered = false, top = 0, rel = 0, turn = 0;
    const place = () => { const v = view.getBoundingClientRect(), s = section.getBoundingClientRect(); juice.floor = s.bottom - v.top; return { v, s }; };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!seen) return;
      const { v, s } = place(), moved = top - s.top, shift = rel - (s.top - v.top);
      top = s.top;
      rel = s.top - v.top;
      if (Math.abs(moved) > 0.5 && Math.abs(moved) < 400) juice.scrolled(moved, shift);
      if (!entered && s.top < innerHeight * 0.55) { // a welcome splash the first time the section comes into view
        entered = true;
        juice.splash(v.width * 0.06, v.height * 0.62, names[0], 1);
        juice.splash(v.width * 0.94, v.height * 0.5, names[1 % names.length], 1.1);
      }
      juice.update(dt);
    };
    const near = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen) { top = section.getBoundingClientRect().top; rel = top - view.getBoundingClientRect().top; last = performance.now(); frame = requestAnimationFrame(loop); }
    });
    const sizes = new ResizeObserver(() => juice.resize());
    const point = (e: PointerEvent) => { const b = view.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") juice.pointer = point(e); };
    const leave = () => { juice.pointer = { x: -9999, y: -9999 }; };
    const click = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea") || !e.clientX) return;
      const { x, y } = point(e as PointerEvent), flavour = (e.target as HTMLElement).closest<HTMLElement>("[data-juice]")?.dataset.juice as JuiceName | undefined;
      juice.splash(x, y, flavour ?? names[turn++ % names.length], 0.8);
    };
    const stop = onSplash(({ x, y, flavour, power }) => {
      const b = view.getBoundingClientRect();
      if (seen && y > b.top && y < b.bottom) juice.splash(x - b.left, y - b.top, flavour, power);
    });
    near.observe(section);
    sizes.observe(view);
    section.addEventListener("pointermove", move, { passive: true });
    section.addEventListener("pointerleave", leave);
    section.addEventListener("click", click);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      near.disconnect();
      sizes.disconnect();
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
      section.removeEventListener("click", click);
    };
  }, [key, pool]);
  return <div className="liquid" aria-hidden><canvas ref={canvas} /></div>;
}
