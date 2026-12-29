import { and, eq } from "drizzle-orm";
import type { Db } from "./types";
import { bundleItems, prices, products, stockBatches, stockMovements, variants, warehouses } from "./schema";

type Fruit = "mango" | "apple" | "kiwi" | "pineapple" | "banana" | "mixed";

// SAMPLE prices, written as [fils, paise]. They only fill gaps: running the seed again never overwrites a price
// that was changed later.
const FRUIT: {
  key: Fruit; name: string; short: string; grams: number; price: [number, number]; colour: string; ink: string;
  tagline: string; description: string; ingredients: string; stock: [number, number];
}[] = [
  { key: "mango", name: "Freeze-Dried Mango", short: "Mango", grams: 40, price: [2250, 62000], colour: "#F2994A", ink: "#052C1F", stock: [120, 200],
    tagline: "Ripe mango with a tropical crunch.", description: "Sweet, fragrant mango chunks that start crisp and melt into full mango flavour.", ingredients: "Mango" },
  { key: "apple", name: "Freeze-Dried Apple Dices", short: "Apple Dices", grams: 50, price: [1950, 54000], colour: "#D93829", ink: "#FFFFFF", stock: [140, 180],
    tagline: "Bright, crisp little apple cubes.", description: "Red-skinned apple cut into cubes, with a clean snap and a bright, natural tartness.", ingredients: "Apple" },
  { key: "kiwi", name: "Freeze-Dried Kiwi Slices", short: "Kiwi Slices", grams: 20, price: [1850, 51000], colour: "#65B741", ink: "#052C1F", stock: [90, 160],
    tagline: "Tangy green rounds, seeds and all.", description: "Whole rounds of green kiwi with a lively tang. The tiny black seeds add their own crackle.", ingredients: "Kiwi" },
  { key: "pineapple", name: "Freeze-Dried Pineapple", short: "Pineapple", grams: 50, price: [2100, 58000], colour: "#F2C94C", ink: "#052C1F", stock: [110, 190],
    tagline: "Golden chunks with a light snap.", description: "Golden pineapple wedges with all their sharp sweetness and an airy, light snap.", ingredients: "Pineapple" },
  { key: "banana", name: "Freeze-Dried Banana", short: "Banana", grams: 50, price: [1750, 48000], colour: "#8C5A3C", ink: "#FFFFFF", stock: [130, 210],
    tagline: "Creamy banana coins, airy crunch.", description: "Creamy banana cut into coins and dried until every one is light and crunchy. Never fried.", ingredients: "Banana" },
  { key: "mixed", name: "Freeze-Dried Mixed Fruits", short: "Mixed Fruits", grams: 50, price: [2350, 65000], colour: "#1F7A5C", ink: "#FFFFFF", stock: [100, 150],
    tagline: "All five fruits in one pouch.", description: "Mango, apple, kiwi, pineapple and banana in one pouch, so every handful is different.", ingredients: "Mango, apple, kiwi, pineapple, banana" },
];
const FIVE: Fruit[] = ["apple", "kiwi", "mango", "pineapple", "banana"];

const inMonths = (months: number) => {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
};

export async function seed(db: Db) {
  await db.transaction(async (tx) => {
    const idOf = async (sku: string) =>
      (await tx.select({ id: variants.id }).from(variants).where(eq(variants.sku, sku)))[0].id;

    const add = async (p: typeof products.$inferInsert, v: { sku: string; label: string; weightG: number }, price?: [number, number]) => {
      await tx.insert(products).values(p).onConflictDoNothing();
      const [{ id: productId }] = await tx.select({ id: products.id }).from(products).where(eq(products.slug, p.slug));
      await tx.insert(variants).values({ ...v, productId }).onConflictDoNothing();
      const variantId = await idOf(v.sku);
      if (price) {
        await tx.insert(prices).values([
          { variantId, market: "kw", amount: price[0] },
          { variantId, market: "in", amount: price[1] },
        ]).onConflictDoNothing();
      }
      return variantId;
    };

    await tx.insert(warehouses).values([
      { code: "KWI", name: "Kuwait City", market: "kw" },
      { code: "BOM", name: "Mumbai", market: "in" },
    ]).onConflictDoNothing();
    const [kwi] = await tx.select().from(warehouses).where(eq(warehouses.code, "KWI"));
    const [bom] = await tx.select().from(warehouses).where(eq(warehouses.code, "BOM"));

    const receive = async (variantId: number, warehouseId: number, lot: string, months: number, onHand: number) => {
      const [batch] = await tx.insert(stockBatches)
        .values({ variantId, warehouseId, lot, expiresOn: inMonths(months), onHand })
        .onConflictDoNothing().returning({ id: stockBatches.id });
      if (batch) await tx.insert(stockMovements).values({ batchId: batch.id, change: onHand, reason: "received", note: "Sample stock" });
    };

    for (const [i, f] of FRUIT.entries()) {
      const base = {
        name: f.name, shortName: f.short, tagline: f.tagline, description: f.description, ingredients: f.ingredients,
        colour: f.colour, ink: f.ink, image: `/img/pouch-${f.key}.webp`, model: f.key,
      };
      const full = await add(
        { ...base, slug: f.key, kind: f.key === "mixed" ? "mixed" : "single", sort: i + 1 },
        { sku: `VEY-${f.key.toUpperCase()}-${f.grams}`, label: `${f.grams} g`, weightG: f.grams }, f.price,
      );
      for (const [hub, qty] of [[kwi, f.stock[0]], [bom, f.stock[1]]] as const) {
        await receive(full, hub.id, `${hub.code}-A`, 8, Math.round(qty * 0.4));
        await receive(full, hub.id, `${hub.code}-B`, 14, Math.round(qty * 0.6));
      }
      if (f.key === "mixed") continue;
      // 12 g tasting size: only sold inside the trial pack, so it has stock but no price of its own.
      const small = await add(
        { ...base, slug: `${f.key}-12g`, kind: "sample", sort: 100 + i },
        { sku: `VEY-${f.key.toUpperCase()}-12`, label: "12 g", weightG: 12 },
      );
      await receive(small, kwi.id, "KWI-A", 10, 60);
      await receive(small, bom.id, "BOM-A", 10, 80);
    }

    const bundle = async (slug: string, sku: string, label: string, weightG: number, price: [number, number], items: string[], text: Pick<typeof products.$inferInsert, "name" | "shortName" | "tagline" | "description" | "sort">) => {
      const id = await add({
        ...text, slug, kind: "bundle", ingredients: "Mango, apple, kiwi, pineapple, banana",
        colour: "#052C1F", ink: "#F5E6C8", image: `/img/bundle-${slug === "trial-pack" ? "trial" : "family"}.webp`, model: null,
      }, { sku, label, weightG }, price);
      for (const item of items) {
        const itemId = await idOf(item);
        const found = await tx.select().from(bundleItems).where(and(eq(bundleItems.bundleId, id), eq(bundleItems.itemId, itemId)));
        if (!found.length) await tx.insert(bundleItems).values({ bundleId: id, itemId });
      }
    };
    const grams = Object.fromEntries(FRUIT.map((f) => [f.key, f.grams]));
    await bundle("family-pack", "VEY-FAMILY-5", "5 full-size pouches", FIVE.reduce((n, k) => n + grams[k], 0), [8500, 235000],
      FIVE.map((k) => `VEY-${k.toUpperCase()}-${grams[k]}`), {
        name: "Family & Gym Pack", shortName: "Family Pack", sort: 7, tagline: "All five flavours, full size.",
        description: "One full-size pouch each of apple, kiwi, mango, pineapple and banana. Enough for the kitchen, the gym bag and the car.",
      });
    await bundle("trial-pack", "VEY-TRIAL-5", "5 × 12 g pouches", 60, [3250, 89000],
      FIVE.map((k) => `VEY-${k.toUpperCase()}-12`), {
        name: "Trial Pack", shortName: "Trial Pack", sort: 8, tagline: "Five little pouches. Find your favourite.",
        description: "A pocket-size 12 g pouch of every flavour, so you can taste all five before you pick a favourite.",
      });
  });
}
