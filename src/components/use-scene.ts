"use client";
import { useEffect, useRef, useState } from "react";

export type Stage = { resize(): void; update(dt: number): void; destroy(): void };

/**
 * Runs a 3D scene on a canvas: starts it when it comes near the screen, draws only while it is visible,
 * and cleans up. `ready` stays false when there is no 3D, so the page keeps showing its picture.
 */
export function useScene<S extends Stage>(canvas: React.RefObject<HTMLCanvasElement | null>, start: (canvas: HTMLCanvasElement) => Promise<S>, key = "") {
  const scene = useRef<S | null>(null), begin = useRef(start), [ready, setReady] = useState(false);
  useEffect(() => { begin.current = start; });
  useEffect(() => {
    const view = canvas.current;
    if (!view || !document.documentElement.classList.contains("motion")) return;
    let live: S | null = null, frame = 0, last = 0, seen = false, started = false, gone = false;
    const stop = () => { cancelAnimationFrame(frame); live?.destroy(); live = scene.current = null; if (!gone) setReady(false); };
    const loop = (now: number) => { frame = requestAnimationFrame(loop); live?.update(Math.min(0.05, (now - last) / 1000)); last = now; };
    const play = () => { cancelAnimationFrame(frame); if (live && seen) { last = performance.now(); frame = requestAnimationFrame(loop); } };
    const sizes = new ResizeObserver(() => live?.resize());
    const open = async () => {
      try {
        const made = await begin.current(view);
        if (gone) return made.destroy();
        live = scene.current = made;
        setReady(true);
        sizes.observe(view);
        view.addEventListener("webglcontextlost", stop);
        play();
      } catch (error) {
        console.warn("3D is not available here, showing the picture instead.", error);
        stop();
      }
    };
    const near = new IntersectionObserver(([e]) => { // hidden parts of the page (the other layout) never get here
      seen = e.isIntersecting;
      if (seen && !started) { started = true; void open(); }
      play();
    }, { rootMargin: "250px" });
    near.observe(view);
    return () => { gone = true; near.disconnect(); sizes.disconnect(); view.removeEventListener("webglcontextlost", stop); stop(); };
  }, [canvas, key]);
  return { scene, ready };
}
