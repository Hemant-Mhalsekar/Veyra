"use client";
/* eslint-disable @next/next/no-img-element -- small decorative cutouts, already the right size */
import { useEffect, useRef } from "react";

export type Floating = {
  img: string;
  /** "L" and "R" sit in the empty margin beside the text. A number is a percentage from the left, for gaps in the layout. */
  at: "L" | "R" | number;
  /** Percentage from the top. */
  top: number;
  size: number;
  /** Far away: smaller, softer and slower. */
  far?: boolean;
  /** Also show on phones. */
  phone?: boolean;
  /** Freeze-dried twin. The fruit flips into it as it rises past the middle of the screen. */
  dry?: string;
};

/** The empty space beside the page content. Matches .wrap in globals.css. */
const margin = (w: number) => (w - Math.min(1200, w - Math.min(144, Math.max(40, w * 0.1)))) / 2;

/** Fruit that floats slowly beside the content, turns, and makes room for the mouse. Keep it to two to four per section. */
export function Drift({ items, className = "" }: { items: Floating[]; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = root.current;
    if (!box || !document.documentElement.classList.contains("motion")) return;
    let frame = 0, last = 0, w = 0, h = 0, clock = 0;
    const mouse = { x: -9999, y: -9999 };
    const all = [...box.querySelectorAll<HTMLElement>("[data-float]")].map((el, i) => {
      const item = items[i], phase = i * 2.1 + item.top * 0.13;
      return { el, item, phase, faces: [...el.querySelectorAll("img")], x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, turn: (phase * 57) % 40 - 20, spin: 0, dried: 0, touched: false };
    });
    const measure = () => {
      w = box.clientWidth; h = box.clientHeight;
      for (const f of all) {
        const size = f.el.offsetWidth, m = margin(w);
        const inside = w < 1024 ? m * 1.35 - size / 2 : Math.min(m * 0.55, m * 1.05 - size / 2);
        f.x = f.item.at === "L" ? inside : f.item.at === "R" ? w - inside : (w * f.item.at) / 100;
        f.y = (h * f.item.top) / 100;
      }
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000), r = box.getBoundingClientRect(), mid = innerHeight / 2;
      last = now;
      clock += dt;
      for (const f of all) {
        if (!f.el.offsetWidth) continue;
        const far = f.item.far ? 1 : 0, rise = (r.top + f.y - mid) * (far ? -0.1 : 0.16); // near fruit passes faster than the page, far fruit slower
        const gx = Math.sin(clock * 0.34 + f.phase) * 9, gy = Math.cos(clock * 0.46 + f.phase) * 15 + Math.max(-130, Math.min(130, rise));
        const mx = r.left + f.x + f.dx - mouse.x, my = r.top + f.y + f.dy - mouse.y, d = Math.hypot(mx, my) || 1, close = far ? 0 : Math.max(0, 1 - d / 190);
        f.vx += ((gx - f.dx) * 14 + (mx / d) * close * 900) * dt;
        f.vy += ((gy - f.dy) * 14 + (my / d) * close * 900) * dt;
        const drag = Math.exp(-dt * 4.4);
        f.vx *= drag; f.vy *= drag;
        f.dx += f.vx * dt; f.dy += f.vy * dt;
        const touch = d < f.el.offsetWidth * 0.55;
        if (touch && !f.touched && !far) f.spin += mx > 0 ? 420 : -420;
        f.touched = touch;
        f.spin *= Math.exp(-dt * 1.7);
        f.turn += f.spin * dt;
        let flip = 1;
        if (f.faces[1]) {
          const goal = r.top + f.y + f.dy < mid ? 1 : 0;
          f.dried += (goal - f.dried) * (1 - Math.exp(-dt * 7));
          flip = Math.cos(f.dried * Math.PI);
          f.faces[0].style.opacity = flip > 0 ? "1" : "0";
          f.faces[1].style.opacity = flip > 0 ? "0" : "1";
        }
        f.el.style.transform = `translate3d(${(f.x + f.dx).toFixed(2)}px,${(f.y + f.dy).toFixed(2)}px,0) translate(-50%,-50%) rotate(${(f.turn + Math.sin(clock * 0.27 + f.phase) * 16).toFixed(2)}deg) scaleX(${Math.abs(flip).toFixed(3)})`;
      }
    };
    const near = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) { measure(); last = performance.now(); frame = requestAnimationFrame(loop); }
    }, { rootMargin: "80px" });
    const sizes = new ResizeObserver(measure);
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; } };
    near.observe(box);
    sizes.observe(box);
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); near.disconnect(); sizes.disconnect(); removeEventListener("pointermove", move); };
  }, [items]);
  return (
    <div ref={root} className={`drift ${className}`} aria-hidden>
      {items.map((f, n) => {
        const left = f.at === "L" ? "calc(var(--gap) * 0.3)" : f.at === "R" ? "calc(100% - var(--gap) * 0.3)" : `${f.at}%`;
        return (
          <span key={n} data-float="" className={`${f.phone ? "" : "wide-only"} ${f.far ? "far" : ""}`} style={{ "--w": `${f.size}px`, "--n": n, "--left": left, "--top": `${f.top}%`, "--off": f.at === "R" ? "9rem" : "-9rem" } as React.CSSProperties}>
            <img src={`/img/${f.img}.webp`} alt="" loading="lazy" />
            {f.dry && <img src={`/img/${f.dry}.webp`} alt="" loading="lazy" />}
          </span>
        );
      })}
    </div>
  );
}
