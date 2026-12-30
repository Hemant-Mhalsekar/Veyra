"use client";
import { useSyncExternalStore } from "react";

/** Phones get their own home page. Same width as Tailwind's `md`. */
const PHONE = "(max-width: 767px)";
export const isPhone = () => matchMedia(PHONE).matches;
export const usePhone = () => useSyncExternalStore((run) => {
  const m = matchMedia(PHONE);
  m.addEventListener("change", run);
  return () => m.removeEventListener("change", run);
}, isPhone, () => false);

/** A tiny vibration, on phones that allow it. */
export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };
export const canMove = () => document.documentElement.classList.contains("motion");
