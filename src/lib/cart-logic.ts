import type { Item } from "./catalogue-query";
import type { Market } from "./markets";

export type CartLine = { sku: string; quantity: number };
export const MAX_PER_LINE = 12;

/** Reads whatever was saved in the browser and keeps only lines that make sense. */
export function parseCart(raw: string | null): CartLine[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    return data.filter((l): l is CartLine =>
      l && typeof l.sku === "string" && Number.isInteger(l.quantity) && l.quantity > 0 && l.quantity <= MAX_PER_LINE
      && !seen.has(l.sku) && Boolean(seen.add(l.sku)));
  } catch {
    return [];
  }
}

export function setQuantity(lines: CartLine[], sku: string, quantity: number): CartLine[] {
  const next = Math.max(0, Math.min(MAX_PER_LINE, Math.trunc(quantity)));
  if (!next) return lines.filter((l) => l.sku !== sku);
  if (lines.some((l) => l.sku === sku)) return lines.map((l) => (l.sku === sku ? { sku, quantity: next } : l));
  return [...lines, { sku, quantity: next }];
}

export const addToCart = (lines: CartLine[], sku: string, quantity: number) =>
  setQuantity(lines, sku, (lines.find((l) => l.sku === sku)?.quantity ?? 0) + quantity);

export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

/** Prices always come from the catalogue, never from the browser. Lines we no longer sell are dropped. */
export function priceCart(lines: CartLine[], items: Item[], market: Market) {
  const rows = lines.flatMap((line) => {
    const item = items.find((i) => i.sku === line.sku);
    return item ? [{ item, quantity: line.quantity, total: item.price[market] * line.quantity, enough: item.available[market] >= line.quantity }] : [];
  });
  return { rows, subtotal: rows.reduce((n, r) => n + r.total, 0), ok: rows.length > 0 && rows.every((r) => r.enough) };
}
