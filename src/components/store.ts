"use client";
import { useSyncExternalStore } from "react";
import { addToCart, parseCart, setQuantity, type CartLine } from "@/lib/cart-logic";
import { DEFAULT_MARKET, isMarket, MARKET_COOKIE, type Market } from "@/lib/markets";

const KEY = "veyra_bag", EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
let cached: CartLine[] | null = null;

const read = () => {
  if (!cached) { try { cached = parseCart(localStorage.getItem(KEY)); } catch { cached = EMPTY; } }
  return cached;
};
function write(lines: CartLine[]) {
  cached = lines;
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode: the bag lasts for this visit */ }
  tell();
}
function subscribe(listener: () => void) {
  const other = (e: StorageEvent) => { if (e.key === KEY) { cached = null; listener(); } }; // another tab changed the bag
  listeners.add(listener);
  addEventListener("storage", other);
  return () => { listeners.delete(listener); removeEventListener("storage", other); };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const cart = {
  add: (sku: string, quantity = 1) => write(addToCart(read(), sku, quantity)),
  set: (sku: string, quantity: number) => write(setQuantity(read(), sku, quantity)),
};

const currentMarket = (): Market => {
  const m = document.documentElement.dataset.market;
  return isMarket(m) ? m : DEFAULT_MARKET;
};
export const useMarket = () => useSyncExternalStore(subscribe, currentMarket, () => DEFAULT_MARKET);
export function chooseMarket(market: Market) {
  document.documentElement.dataset.market = market;
  document.cookie = `${MARKET_COOKIE}=${market}; path=/; max-age=31536000; samesite=lax`;
  tell();
}
