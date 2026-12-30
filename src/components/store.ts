"use client";
import { useEffect, useSyncExternalStore } from "react";
import { addToCart, parseCart, setQuantity, type CartLine } from "@/lib/cart-logic";
import { parseOrders, type Me, type Order } from "@/lib/order";
import { DEFAULT_MARKET, isMarket, MARKET_COOKIE, SIGNED_IN, type Market } from "@/lib/markets";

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

/** A copy of the orders made in this browser, so guests can see them again. */
const ORDERS = "veyra_orders", NONE: Order[] = [];
let orders: Order[] | null = null;
const readOrders = () => { if (!orders) { try { orders = parseOrders(localStorage.getItem(ORDERS)); } catch { orders = NONE; } } return orders; };
function saveOrders(next: Order[]) { orders = next; try { localStorage.setItem(ORDERS, JSON.stringify(next)); } catch { /* private mode */ } tell(); }
export const useOrders = () => useSyncExternalStore(subscribe, readOrders, () => NONE);
export const orderBook = { add: (order: Order) => saveOrders([order, ...readOrders()].slice(0, 20)), clear: () => saveOrders([]), drop: (numbers: string[]) => saveOrders(readOrders().filter((o) => !numbers.includes(o.number))) };

/** The signed-in customer: undefined while asking, null when nobody is signed in. */
let me: Me | null | undefined, asking: Promise<void> | null = null;
const readMe = () => me;
async function askMe() {
  if (!document.cookie.includes(`${SIGNED_IN}=1`)) me = null;
  else {
    try { const r = await fetch("/api/me", { cache: "no-store" }); me = r.ok ? await r.json() : (me ?? null); } catch { me ??= null; }
  }
  tell();
}
export function loadMe() {
  const mine = (asking ??= askMe());
  return mine.finally(() => { if (asking === mine) asking = null; });
}
export function useMe() {
  useEffect(() => { loadMe(); }, []);
  return useSyncExternalStore(subscribe, readMe, () => undefined);
}
/** Orders from the profile, together with guest orders made in this browser. */
export function useAllOrders() {
  const local = useOrders(), mine = useMe()?.orders;
  if (!mine?.length) return local;
  return [...mine, ...local.filter((o) => !mine.some((m) => m.number === o.number))].sort((a, b) => b.placedAt - a.placedAt);
}
/** The order someone asked to follow on the account page. */
let followed: string | null = null;
export const follow = (number: string) => { followed = number; tell(); };
export const useFollowed = () => useSyncExternalStore(subscribe, () => followed, () => null);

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
