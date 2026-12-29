"use client";
import { useEffect, useRef } from "react";

/** Leans towards the mouse. On phones, where nothing hovers, the card in the middle of the screen plays its hover instead. */
export function Tilt({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !document.documentElement.classList.contains("motion")) return;
    if (matchMedia("(hover: none)").matches) {
      const middle = new IntersectionObserver(([e]) => el.classList.toggle("peek", e.isIntersecting), { rootMargin: "-46% 0px -46% 0px" });
      middle.observe(el);
      return () => middle.disconnect();
    }
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      el.style.setProperty("--ry", `${(((e.clientX - b.left) / b.width) * 2 - 1) * 7}deg`);
      el.style.setProperty("--rx", `${(1 - ((e.clientY - b.top) / b.height) * 2) * 5}deg`);
    };
    const leave = () => { el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); };
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, []);
  return <div ref={ref} className={`tilt ${className}`} {...rest}>{children}</div>;
}
