import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createLocalDb } from "@/db/local";
import { seed } from "@/db/seed";
import { prices, stockBatches, stockMovements, variants } from "@/db/schema";
import { addToCart, countItems, MAX_PER_LINE, parseCart, priceCart, setQuantity } from "@/lib/cart-logic";
import { queryCatalogue } from "@/lib/catalogue-query";
import { formatMoney, isMarket } from "@/lib/markets";

describe("money", () => {
  it("shows three decimals in Kuwait and whole rupees in India", () => {
    expect(formatMoney(2250, "kw")).toBe("2.250 KWD");
    expect(formatMoney(5, "kw")).toBe("0.005 KWD");
    expect(formatMoney(1234567, "kw")).toBe("1,234.567 KWD");
    expect(formatMoney(62000, "in")).toBe("₹620");
    expect(formatMoney(12345650, "in")).toBe("₹1,23,456.50");
  });
  it("refuses fractions of a fils", () => expect(() => formatMoney(1.5, "kw")).toThrow());
  it("only accepts the two markets", () => {
    expect(isMarket("kw")).toBe(true);
    expect(isMarket("toString")).toBe(false);
  });
});

describe("catalogue", () => {
  let db: Awaited<ReturnType<typeof createLocalDb>>;
  beforeEach(async () => { db = await createLocalDb(); });
  const find = async (slug: string) => (await queryCatalogue(db)).find((i) => i.slug === slug)!;
  const idOf = async (sku: string) => (await db.select().from(variants).where(eq(variants.sku, sku)))[0].id;

  it("lists six pouches and two bundles, priced in both markets", async () => {
    const items = await queryCatalogue(db);
    expect(items.map((i) => i.slug)).toEqual(["mango", "apple", "kiwi", "pineapple", "banana", "mixed", "family-pack", "trial-pack"]);
    expect(items[0].price).toEqual({ kw: 2250, in: 62000 });
    expect(items[0].available).toEqual({ kw: 120, in: 200 });
  });

  it("works out what a bundle saves", async () => {
    const family = await find("family-pack");
    expect(family.separately).toEqual({ kw: 9900, in: 273000 });
    expect((await find("trial-pack")).separately).toBeNull();
  });

  it("limits a bundle to its scarcest pouch, per market", async () => {
    await db.update(stockBatches).set({ onHand: 0 }).where(eq(stockBatches.variantId, await idOf("VEY-KIWI-20")));
    await db.update(stockBatches).set({ onHand: 3 }).where(sql`${stockBatches.variantId} = ${await idOf("VEY-KIWI-20")} and ${stockBatches.lot} = 'BOM-A'`);
    expect((await find("family-pack")).available).toEqual({ kw: 0, in: 3 });
  });

  it("does not sell expired stock", async () => {
    const id = await idOf("VEY-MANGO-40");
    await db.update(stockBatches).set({ expiresOn: sql`current_date` }).where(sql`${stockBatches.variantId} = ${id} and ${stockBatches.lot} = 'KWI-A'`);
    expect((await find("mango")).available.kw).toBe(72);
  });

  it("hides a product that has no price in one market", async () => {
    await db.delete(prices).where(sql`${prices.variantId} = ${await idOf("VEY-MANGO-40")} and ${prices.market} = 'in'`);
    expect(await find("mango")).toBeUndefined();
  });

  it("never lets stock go below zero", async () => {
    await expect(db.update(stockBatches).set({ onHand: -1 }).where(eq(stockBatches.id, 1))).rejects.toThrow();
  });

  it("can be seeded again without undoing a changed price or doubling stock", async () => {
    await db.update(prices).set({ amount: 1999 }).where(sql`${prices.variantId} = ${await idOf("VEY-MANGO-40")} and ${prices.market} = 'kw'`);
    const before = await db.$count(stockMovements);
    await seed(db);
    const mango = await find("mango");
    expect(mango.price.kw).toBe(1999);
    expect(mango.available.kw).toBe(120);
    expect(await db.$count(stockMovements)).toBe(before);
  });
});

describe("bag", () => {
  it("adds, caps and removes", () => {
    let bag = addToCart([], "A", 2);
    bag = addToCart(bag, "A", 50);
    expect(bag).toEqual([{ sku: "A", quantity: MAX_PER_LINE }]);
    bag = addToCart(bag, "B", 1);
    expect(countItems(bag)).toBe(MAX_PER_LINE + 1);
    expect(setQuantity(bag, "A", 0)).toEqual([{ sku: "B", quantity: 1 }]);
  });
  it("ignores broken or tampered saved bags", () => {
    expect(parseCart("oops")).toEqual([]);
    expect(parseCart(null)).toEqual([]);
    expect(parseCart('[null,{"sku":"A","quantity":-1},{"sku":"B","quantity":2},{"sku":"B","quantity":3},{"sku":"C","quantity":1.5}]')).toEqual([{ sku: "B", quantity: 2 }]);
  });
  it("prices from the catalogue, in the chosen market", async () => {
    const items = await queryCatalogue(await createLocalDb());
    const bag = [{ sku: "VEY-MANGO-40", quantity: 1 }, { sku: "VEY-APPLE-50", quantity: 1 }, { sku: "GONE", quantity: 1 }];
    expect(priceCart(bag, items, "kw").subtotal).toBe(4200);
    expect(priceCart(bag, items, "in").subtotal).toBe(116000);
    expect(priceCart(bag, items, "kw").rows).toHaveLength(2);
  });
});
