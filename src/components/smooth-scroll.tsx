"use client";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Soft wheel scrolling on computers. Phones keep their own natural scrolling. */
export function SmoothScroll() {
  const lenis = useRef<Lenis | null>(null), path = usePathname();
  useEffect(() => {
    if (!document.documentElement.classList.contains("motion") || !matchMedia("(pointer: fine)").matches) return;
    const l = new Lenis({ lerp: 0.11, autoRaf: true, anchors: true });
    lenis.current = l;
    return () => { l.destroy(); lenis.current = null; };
  }, []);
  useEffect(() => { lenis.current?.stop(); lenis.current?.start(); }, [path]); // drop leftover momentum on a new page
  return null;
}
