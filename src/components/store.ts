"use client";
import { useSyncExternalStore } from "react";
import { addToCart, parseCart, setQuantity, type CartLine } from "@/lib/cart-logic";
import { parseOrders, type Order } from "@/lib/order";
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
  const other = (e: StorageEvent) => { if (e.key === KEY || e.key === ORDERS) { cached = null; orders = null; listener(); } }; // another tab changed the bag
  listeners.add(listener);
  addEventListener("storage", other);
  return () => { listeners.delete(listener); removeEventListener("storage", other); };
}

/** Demo orders live in this browser only, until the real order system replaces them. */
const ORDERS = "veyra_orders", NONE: Order[] = [];
let orders: Order[] | null = null;
const readOrders = () => { if (!orders) { try { orders = parseOrders(localStorage.getItem(ORDERS)); } catch { orders = NONE; } } return orders; };
function saveOrders(next: Order[]) { orders = next; try { localStorage.setItem(ORDERS, JSON.stringify(next)); } catch { /* private mode */ } tell(); }
export const useOrders = () => useSyncExternalStore(subscribe, readOrders, () => NONE);
export const orderBook = { add: (order: Order) => saveOrders([order, ...readOrders()].slice(0, 20)), clear: () => saveOrders([]) };

/** The current time, refreshed every few seconds. 0 while the page is still on the server. */
const TICK = 4000;
export const useNow = () => useSyncExternalStore((run) => { const id = setInterval(run, TICK); return () => clearInterval(id); }, () => Math.floor(Date.now() / TICK) * TICK, () => 0);

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const cart = {
  add: (sku: string, quantity = 1) => write(addToCart(read(), sku, quantity)),
  clear: () => write([]),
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
