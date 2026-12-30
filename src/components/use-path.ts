"use client";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useSyncExternalStore } from "react";

let path = "";
const listeners = new Set<() => void>();
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };

/**
 * Reads the address in one place. The layout keeps it inside <Suspense>, because Next cannot know the address while it
 * (re)builds a page like /shop/[slug], and refuses to build the page if anything outside <Suspense> asks for it.
 */
export function PathWatcher() {
  const now = usePathname();
  useLayoutEffect(() => { path = now; listeners.forEach((run) => run()); }, [now]);
  return null;
}

/** The current address for "you are here" markers, or "" on the server and until the page has started up. Use this, never usePathname(). */
export const usePath = () => useSyncExternalStore(subscribe, () => path, () => "");
