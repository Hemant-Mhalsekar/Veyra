"use client";
import { useEffect, useRef } from "react";
import { onSplash } from "@/fx/events";

const HEIGHT = 84, REST = 46;

/** One smooth curve through all points (Catmull-Rom written as Béziers), closed along the bottom. */
function curve(points: number[], width: number) {
  const step = width / (points.length - 1), at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M0 ${HEIGHT}V${points[0].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const a = at(i) + (at(i + 1) - at(i - 1)) / 6, b = at(i + 1) - (at(i + 2) - at(i)) / 6;
    d += `C${((i + 1 / 3) * step).toFixed(2)} ${a.toFixed(2)} ${((i + 2 / 3) * step).toFixed(2)} ${b.toFixed(2)} ${((i + 1) * step).toFixed(2)} ${at(i + 1).toFixed(2)}`;
  }
  return `${d}V${HEIGHT}Z`;
}
const swell = (x: number, t: number, back: boolean) => (back
  ? REST - 13 + Math.sin(x * 0.0052 + t * 0.42 + 2) * 9 + Math.sin(x * 0.0021 - t * 0.3) * 7
  : REST + Math.sin(x * 0.0046 - t * 0.5) * 9 + Math.sin(x * 0.0019 + t * 0.34 + 1) * 8);
const shape = (width: number, t: number, back: boolean, lift?: Float32Array) => {
  const n = lift?.length ?? 17, tight = width < 760 ? 2.2 : 1; // shorter waves on phones
  return curve(Array.from({ length: n }, (_, i) => swell((i / (n - 1)) * width * tight, t, back) + (lift?.[i] ?? 0) * (back ? 0.55 : 1)), width);
};

/**
 * The liquid edge between two sections. It is a vector shape that belongs to the page, so it is sharp on every screen
 * and moves exactly with the scroll. `colour` must be the colour right behind it.
 * Normally it rises from the bottom of a section. `hang` turns it over, so the section above drips into this one.
 */
export function Edge({ colour, hang = false }: { colour: string; hang?: boolean }) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = root.current;
    if (!svg || !document.documentElement.classList.contains("motion")) return;
    const [back, front] = svg.querySelectorAll("path");
    let frame = 0, last = 0, width = 0, t = 0, scroll = scrollY, h = new Float32Array(17), v = new Float32Array(17);
    const measure = () => {
      width = svg.clientWidth || 1;
      const n = Math.max(9, Math.round(width / 80) + 1);
      if (n !== h.length) { h = new Float32Array(n); v = new Float32Array(n); }
      svg.setAttribute("viewBox", `0 0 ${width} ${HEIGHT}`);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.03, (now - last) / 1000), moved = Math.max(-50, Math.min(50, scrollY - scroll)), n = h.length;
      last = now;
      scroll = scrollY;
      t += dt;
      for (let i = 0; i < n; i++) {
        const left = h[Math.max(0, i - 1)], right = h[Math.min(n - 1, i + 1)];
        v[i] += ((-h[i] * 30 + (left + right - 2 * h[i]) * 120) + moved * 9 * Math.sin(i * 0.55 + t)) * dt;
        v[i] *= Math.exp(-dt * 2.4);
      }
      for (let i = 0; i < n; i++) h[i] = Math.max(-22, Math.min(22, h[i] + v[i] * dt));
      back.setAttribute("d", shape(width, t, true, h));
      front.setAttribute("d", shape(width, t, false, h));
    };
    const near = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) { measure(); last = performance.now(); scroll = scrollY; frame = requestAnimationFrame(loop); }
    });
    const sizes = new ResizeObserver(measure);
    const stop = onSplash(({ x, y, power }) => { // a splash nearby makes waves
      const b = svg.getBoundingClientRect(), far = Math.abs(y - b.top - REST);
      if (far > 420) return;
      const at = ((x - b.left) / b.width) * (h.length - 1);
      for (let i = 0; i < h.length; i++) v[i] += 150 * power * (1 - far / 420) * Math.exp(-((i - at) ** 2) / 1.6);
    });
    near.observe(svg);
    sizes.observe(svg);
    return () => { cancelAnimationFrame(frame); near.disconnect(); sizes.disconnect(); stop(); };
  }, []);
  return (
    <svg ref={root} className={`edge ${hang ? "edge-hang" : ""}`} viewBox={`0 0 1440 ${HEIGHT}`} preserveAspectRatio="none" fill={colour} aria-hidden>
      <path d={shape(1440, 0, true)} fill={hang ? undefined : "var(--color-gold)"} opacity={hang ? 0.3 : 0.6} /><path d={shape(1440, 0, false)} />
    </svg>
  );
}
