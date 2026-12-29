import { and, asc, eq, gt, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/types";
import { bundleItems, prices, products, stockBatches, variants, warehouses } from "@/db/schema";
import { MARKET_CODES, type Market } from "./markets";

export type Item = {
  sku: string; slug: string; kind: "single" | "mixed" | "bundle"; name: string; shortName: string; tagline: string;
  description: string; ingredients: string; colour: string; ink: string; image: string; model: string | null;
  label: string; weightG: number;
  price: Record<Market, number>;
  /** How many can be bought today. Expired stock never counts. */
  available: Record<Market, number>;
  /** Bundles only: what the same pouches cost one by one. Null when an item is not sold separately. */
  separately: Record<Market, number> | null;
};

const perMarket = <T,>(make: (market: Market) => T) =>
  Object.fromEntries(MARKET_CODES.map((m) => [m, make(m)])) as Record<Market, T>;

export async function queryCatalogue(db: Db): Promise<Item[]> {
  const rows = await db.select().from(variants).innerJoin(products, eq(variants.productId, products.id))
    .where(and(eq(products.active, true), eq(variants.active, true), ne(products.kind, "sample")))
    .orderBy(asc(products.sort), asc(variants.id));
  if (!rows.length) return [];
  const bundled = await db.select().from(bundleItems).where(inArray(bundleItems.bundleId, rows.map((r) => r.variants.id)));
  const allPrices = await db.select().from(prices);
  const stock = await db.select({
    variantId: stockBatches.variantId, market: warehouses.market, total: sql<number>`sum(${stockBatches.onHand})::int`,
  }).from(stockBatches).innerJoin(warehouses, eq(stockBatches.warehouseId, warehouses.id))
    .where(gt(stockBatches.expiresOn, sql`current_date`)).groupBy(stockBatches.variantId, warehouses.market);

  const priceOf = (id: number, m: Market) => allPrices.find((p) => p.variantId === id && p.market === m)?.amount;
  const stockOf = (id: number, m: Market) => stock.find((s) => s.variantId === id && s.market === m)?.total ?? 0;

  return rows.flatMap(({ products: p, variants: v }): Item[] => {
    // A product needs a price in both markets before it can be shown.
    if (MARKET_CODES.some((m) => priceOf(v.id, m) === undefined)) return [];
    const inside = bundled.filter((b) => b.bundleId === v.id);
    const separate = inside.length > 0 && inside.every((b) => MARKET_CODES.every((m) => priceOf(b.itemId, m) !== undefined));
    return [{
      sku: v.sku, slug: p.slug, kind: p.kind as Item["kind"], name: p.name, shortName: p.shortName, tagline: p.tagline,
      description: p.description, ingredients: p.ingredients, colour: p.colour, ink: p.ink, image: p.image, model: p.model,
      label: v.label, weightG: v.weightG,
      price: perMarket((m) => priceOf(v.id, m)!),
      available: perMarket((m) => p.kind === "bundle"
        ? (inside.length ? Math.min(...inside.map((b) => Math.floor(stockOf(b.itemId, m) / b.quantity))) : 0)
        : stockOf(v.id, m)),
      separately: separate ? perMarket((m) => inside.reduce((n, b) => n + priceOf(b.itemId, m)! * b.quantity, 0)) : null,
    }];
  });
}
