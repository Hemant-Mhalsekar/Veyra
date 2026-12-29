"use client";
import { useEffect, useRef } from "react";
import { Slices } from "@/fx/slices";
import type { Fruit } from "@/lib/fruit";

/** Slices floating behind a whole section. Put it first inside a section with the class "wet". */
export function FloatingSlices({ fruits, dry, perScreen }: { fruits: Fruit[]; dry?: boolean; perScreen?: number }) {
  const root = useRef<HTMLDivElement>(null), names = fruits.join();
  useEffect(() => {
    const box = root.current, section = box?.closest<HTMLElement>(".wet");
    if (!box || !section || !document.documentElement.classList.contains("motion")) return;
    let live: Slices | null = null, frame = 0, last = 0, looked = 0;
    const mouse = { x: -1, y: -1 };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      live?.update(Math.min(0.04, (now - last) / 1000));
      last = now;
      if (now - looked > 140 && mouse.x >= 0) {
        looked = now;
        const r = box.getBoundingClientRect();
        section.style.cursor = live?.over(mouse.x - r.left, mouse.y - r.top) ? "pointer" : "";
      }
    };
    const near = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (!e.isIntersecting) return;
      live ??= new Slices(box, section, { fruits: names.split(",") as Fruit[], dry, perScreen });
      live.readText();
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }, { rootMargin: "120px" });
    const sizes = new ResizeObserver(() => live?.measure());
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; } };
    const click = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a,button,input,textarea,summary,label,.card,canvas")) return;
      const r = box.getBoundingClientRect();
      live?.poke(e.clientX - r.left, e.clientY - r.top);
    };
    near.observe(box);
    sizes.observe(box);
    section.addEventListener("pointermove", move, { passive: true });
    section.addEventListener("click", click);
    return () => {
      cancelAnimationFrame(frame);
      near.disconnect();
      sizes.disconnect();
      section.removeEventListener("pointermove", move);
      section.removeEventListener("click", click);
      section.style.cursor = "";
      live?.destroy();
    };
  }, [names, dry, perScreen]);
  return <div ref={root} className="slices" aria-hidden />;
}
