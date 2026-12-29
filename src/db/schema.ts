import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, pgEnum, pgTable, primaryKey, serial, text, timestamp, unique, uniqueIndex,
} from "drizzle-orm/pg-core";

export const marketEnum = pgEnum("market", ["kw", "in"]);
export const productKind = pgEnum("product_kind", ["single", "mixed", "bundle", "sample"]);
export const movementReason = pgEnum("movement_reason", ["received", "sold", "returned", "damaged", "expired", "correction"]);

export const products = pgTable("products", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  kind: productKind().notNull(),
  name: text().notNull(),
  shortName: text("short_name").notNull(),
  tagline: text().notNull(),
  description: text().notNull(),
  ingredients: text().notNull(),
  /** Background colour of the flavour, and the text colour that is readable on it. */
  colour: text().notNull(),
  ink: text().notNull(),
  image: text().notNull(),
  /** Flavour key of the 3D pouch, or null when the product has none. */
  model: text(),
  sort: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const variants = pgTable("variants", {
  id: serial().primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sku: text().notNull().unique(),
  label: text().notNull(),
  weightG: integer("weight_g").notNull(),
  active: boolean().notNull().default(true),
}, (t) => [index().on(t.productId), check("variants_weight_positive", sql`${t.weightG} > 0`)]);

/** One hand-set price per variant and market. Prices are never converted between currencies. */
export const prices = pgTable("prices", {
  variantId: integer("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  market: marketEnum().notNull(),
  amount: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.variantId, t.market] }), check("prices_positive", sql`${t.amount} > 0`)]);

/** What is inside a bundle. A bundle has no stock of its own: it is available while every item is. */
export const bundleItems = pgTable("bundle_items", {
  bundleId: integer("bundle_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  itemId: integer("item_id").notNull().references(() => variants.id),
  quantity: integer().notNull().default(1),
}, (t) => [
  primaryKey({ columns: [t.bundleId, t.itemId] }),
  check("bundle_items_positive", sql`${t.quantity} > 0`),
  check("bundle_items_not_self", sql`${t.bundleId} <> ${t.itemId}`),
]);

export const warehouses = pgTable("warehouses", {
  id: serial().primaryKey(),
  code: text().notNull().unique(),
  name: text().notNull(),
  market: marketEnum().notNull(),
});

export const stockBatches = pgTable("stock_batches", {
  id: serial().primaryKey(),
  warehouseId: integer("warehouse_id").notNull().references(() => warehouses.id),
  variantId: integer("variant_id").notNull().references(() => variants.id),
  lot: text().notNull(),
  expiresOn: date("expires_on").notNull(),
  onHand: integer("on_hand").notNull(),
}, (t) => [
  unique().on(t.warehouseId, t.variantId, t.lot),
  index().on(t.variantId, t.expiresOn),
  check("stock_never_negative", sql`${t.onHand} >= 0`),
]);

/** Every change to stock, so any number can be explained later. Rows are only ever added. */
export const stockMovements = pgTable("stock_movements", {
  id: serial().primaryKey(),
  batchId: integer("batch_id").notNull().references(() => stockBatches.id),
  change: integer().notNull(),
  reason: movementReason().notNull(),
  note: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.batchId)]);

export const subscribers = pgTable("subscribers", {
  id: serial().primaryKey(),
  email: text().notNull(),
  market: marketEnum().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("subscribers_email").on(sql`lower(${t.email})`)]);

export const messages = pgTable("messages", {
  id: serial().primaryKey(),
  name: text().notNull(),
  email: text().notNull(),
  body: text().notNull(),
  market: marketEnum().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
