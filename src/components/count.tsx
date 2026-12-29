"use client";
import { useEffect, useRef } from "react";

/** A number that counts up when it comes into view. Without motion it is simply there. */
export function Count({ to, unit }: { to: number; unit: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !to || !document.documentElement.classList.contains("motion")) return;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const step = (now: number) => { const t = Math.min(1, (now - start) / 900); el.textContent = `${Math.round(to * (1 - (1 - t) ** 3))}${unit}`; if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [to, unit]);
  return <span ref={ref}>{to}{unit}</span>;
}
