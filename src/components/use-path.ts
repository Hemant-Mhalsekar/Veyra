"use client";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * The current address, or "" until the page has started up in the browser.
 * Vercel can build the home page under another internal address, so anything drawn from the address on the server may not
 * match the browser. React then throws the whole page away and redraws it. Use this for "you are here" markers.
 */
export function usePath() {
  const path = usePathname(), started = useSyncExternalStore(never, () => true, () => false);
  return started ? path : "";
}
