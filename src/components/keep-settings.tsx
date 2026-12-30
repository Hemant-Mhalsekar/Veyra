"use client";
import { useLayoutEffect } from "react";
import { DEFAULT_MARKET, isMarket, MARKET_COOKIE } from "@/lib/markets";

/**
 * Safety net. If React ever has to redraw the whole page, <html> goes back to what the server sent: animations off, default
 * currency. This puts both back before any animation starts (layout effects run ahead of ordinary effects).
 */
export function KeepSettings() {
  useLayoutEffect(() => {
    const d = document.documentElement, saved = document.cookie.match(new RegExp(`(?:^|; )${MARKET_COOKIE}=(\\w+)`))?.[1];
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) d.classList.replace("flat", "motion");
    const market = isMarket(saved) ? saved : DEFAULT_MARKET;
    if (d.dataset.market !== market) d.dataset.market = market;
  }, []);
  return null;
}
