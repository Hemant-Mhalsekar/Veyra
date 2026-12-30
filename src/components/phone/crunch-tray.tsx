"use client";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import { buzz, canMove } from "@/fx/phone";
import { FRUITS, pieceImage } from "@/lib/fruit";
import { Reveal } from "../reveal";
import { Letters } from "../ui";

type Bit = { img: HTMLImageElement; x: number; y: number; vx: number; vy: number; r: number; a: number; va: number };
type WithPermission = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
const mustAsk = () => typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as WithPermission).requestPermission === "function";

/** A tray of dried pieces that roll when the phone tilts, and jump when flicked or tapped. */
export function CrunchTray() {
  const canvas = useRef<HTMLCanvasElement>(null), listen = useRef<() => void>(() => undefined), [ask, setAsk] = useState(false), c = copy.phone;
  useEffect(() => {
    const view = canvas.current;
    if (!view || !canMove()) return;
    const g = view.getContext("2d")!, bits: Bit[] = [], pull = { x: 0, y: 1 };
    let w = 0, h = 0, k = 1, frame = 0, last = 0, seen = false, still = 0, finger: { x: number; y: number } | null = null, bump = 0;
    const measure = () => { k = Math.min(devicePixelRatio, 2); w = view.clientWidth; h = view.clientHeight; view.width = w * k; view.height = h * k; wake(); };
    const fill = () => {
      for (let i = 0; i < 17; i++) {
        const img = new Image();
        img.src = pieceImage(FRUITS[i % FRUITS.length]);
        img.onload = () => wake();
        const r = 21 + ((i * 7) % 12);
        bits.push({ img, r, x: r + ((i * 61) % Math.max(1, w - r * 2)), y: -30 - i * 34, vx: 0, vy: 0, a: i, va: 0 });
      }
    };
    const step = (dt: number) => {
      for (const b of bits) {
        b.vx += pull.x * 1500 * dt; b.vy += pull.y * 1500 * dt;
        b.vx *= 1 - 0.5 * dt; b.vy *= 1 - 0.5 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      }
      for (let round = 0; round < 3; round++) {
        for (let i = 0; i < bits.length; i++) for (let j = i + 1; j < bits.length; j++) {
          const a = bits[i], b = bits[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, over = (a.r + b.r) * 0.9 - d;
          if (over <= 0) continue;
          const nx = dx / d, ny = dy / d, hit = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          a.x -= (nx * over) / 2; a.y -= (ny * over) / 2; b.x += (nx * over) / 2; b.y += (ny * over) / 2;
          if (hit < 0) { const push = hit * 0.62; a.vx += nx * push; a.vy += ny * push; b.vx -= nx * push; b.vy -= ny * push; }
        }
        for (const b of bits) {
          const r = b.r * 0.9, bounce = 0.32;
          if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * bounce; }
          if (b.x > w - r) { b.x = w - r; b.vx = -Math.abs(b.vx) * bounce; }
          if (b.y > h - r) { b.y = h - r; if (b.vy > 420 && performance.now() - bump > 130) { bump = performance.now(); buzz(5); } b.vy = -Math.abs(b.vy) * bounce; b.vx *= 0.97; b.va = b.vx / b.r; }
          if (b.y < r && (pull.y < 0 || b.vy < -900)) { b.y = r; b.vy = Math.abs(b.vy) * bounce; }
        }
      }
    };
    const paint = () => {
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, w, h);
      for (const b of bits) if (b.img.complete && b.img.naturalWidth) { const s = b.r * 2.5; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.drawImage(b.img, -s / 2, -s / 2, s, s); g.restore(); }
    };
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      step(dt / 2); step(dt / 2);
      paint();
      const energy = bits.reduce((n, b) => n + Math.abs(b.vx) + Math.abs(b.vy), 0) / bits.length;
      still = energy < 14 ? still + 1 : 0;
      frame = seen && still < 50 ? requestAnimationFrame(loop) : 0; // everything lies still: stop working
    };
    function wake() { still = 0; if (!frame && seen) { last = performance.now(); frame = requestAnimationFrame(loop); } }
    const near = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { if (!bits.length) { measure(); fill(); } wake(); } else { cancelAnimationFrame(frame); frame = 0; } });
    const sizes = new ResizeObserver(() => { if (bits.length) measure(); });
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      setAsk(false); // it already works, no need to ask
      const x = Math.max(-1, Math.min(1, e.gamma / 38)), y = Math.max(-0.7, Math.min(1, e.beta / 42 + 0.12));
      if (Math.abs(x - pull.x) + Math.abs(y - pull.y) > 0.05) { pull.x = x; pull.y = y; wake(); }
    };
    listen.current = () => addEventListener("deviceorientation", tilt);
    listen.current();
    const offer = setTimeout(() => { if (mustAsk()) setAsk(true); }, 600);
    const spot = (e: PointerEvent) => { const b = view.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { view.setPointerCapture(e.pointerId); finger = spot(e); };
    const move = (e: PointerEvent) => {
      if (!finger) return;
      const to = spot(e), dx = to.x - finger.x, dy = to.y - finger.y;
      finger = to;
      for (const b of bits) if (Math.hypot(b.x - to.x, b.y - to.y) < b.r + 26) { b.vx += dx * 26; b.vy += dy * 26 - 40; b.va += dx * 0.4; }
      wake();
    };
    const up = () => { finger = null; };
    const tap = (e: MouseEvent) => { const b = view.getBoundingClientRect(), x = e.clientX - b.left; buzz(14); for (const p of bits) { const d = p.x - x; p.vy -= 760 * Math.max(0.35, 1 - Math.abs(d) / w); p.vx += Math.sign(d || 1) * 170 * Math.random(); p.va += (Math.random() - 0.5) * 14; } wake(); };
    near.observe(view); sizes.observe(view);
    view.addEventListener("pointerdown", down); view.addEventListener("pointermove", move); view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up); view.addEventListener("click", tap);
    return () => { clearTimeout(offer); seen = false; cancelAnimationFrame(frame); near.disconnect(); sizes.disconnect(); removeEventListener("deviceorientation", tilt); view.removeEventListener("pointerdown", down); view.removeEventListener("pointermove", move); view.removeEventListener("pointerup", up); view.removeEventListener("pointercancel", up); view.removeEventListener("click", tap); };
  }, []);
  const allow = async () => { try { if (await (DeviceOrientationEvent as WithPermission).requestPermission?.() === "granted") listen.current(); } catch { /* the person said no: flicking still works */ } finally { setAsk(false); } };
  return (
    <section className="needs-motion bg-sand pb-20 pt-8"><div className="wrap">
      <div className="text-center"><Reveal as="h2" className="heading"><Letters text={c.trayTitle} /></Reveal><p className="mt-3 text-moss">{c.trayText}</p></div>
      <div className="relative mt-6 overflow-hidden rounded-[2rem] bg-forest shadow-deep">
        <canvas ref={canvas} aria-hidden className="block h-72 w-full touch-pan-y" />
        {ask && <button type="button" className="btn absolute inset-x-0 top-5 mx-auto w-max" onClick={allow}>{c.allow}</button>}
      </div>
    </div></section>
  );
}
