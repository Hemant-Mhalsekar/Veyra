import { sql } from "drizzle-orm";
import {
  boolean, check, customType, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, unique, uniqueIndex,
} from "drizzle-orm/pg-core";

export const marketEnum = pgEnum("market", ["kw", "in"]);
export const productKind = pgEnum("product_kind", ["single", "mixed", "bundle", "sample"]);
export const movementReason = pgEnum("movement_reason", ["received", "sold", "returned", "damaged", "expired", "correction"]);
/** awaiting_payment holds stock until holdUntil. After that the stock is free again, with nothing to clean up. */
export const orderStatus = pgEnum("order_status", ["awaiting_payment", "paid", "packed", "on_the_way", "delivered", "cancelled"]);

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
  /** When it was dealt with in the dashboard. */
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Orders keep their own copy of the address, names and prices, so they never change when the shop does. */
export const orders = pgTable("orders", {
  id: serial().primaryKey(),
  number: text().notNull().unique(),
  /** Made once per checkout by the browser, so pressing the button twice, or a retry, never makes two orders. */
  requestId: text("request_id").notNull().unique(),
  market: marketEnum().notNull(),
  status: orderStatus().notNull().default("awaiting_payment"),
  name: text().notNull(),
  phone: text().notNull(),
  email: text().notNull(),
  /** The fields as typed (they differ per country), and the same address as one readable line. */
  addressFields: jsonb("address_fields").$type<Record<string, string>>().notNull(),
  address: text().notNull(),
  subtotal: integer().notNull(),
  delivery: integer().notNull(),
  total: integer().notNull(),
  holdUntil: timestamp("hold_until", { withTimezone: true }).notNull(),
  /** How it was paid: "demo" until Razorpay is connected. */
  paidWith: text("paid_with"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  /** Filled in when the parcel leaves, if there is one. */
  courier: text(),
  trackingCode: text("tracking_code"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("orders_email").on(sql`lower(${t.email})`),
  index().on(t.phone),
  index().on(t.status, t.createdAt),
  check("orders_total_adds_up", sql`${t.total} = ${t.subtotal} + ${t.delivery} and ${t.subtotal} > 0 and ${t.delivery} >= 0`),
]);

/** What happened to an order and when. The tracking page shows exactly this. */
export const orderEvents = pgTable("order_events", {
  id: serial().primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: orderStatus().notNull(),
  /** When the customer was emailed about this step. Empty means: still to do. */
  mailedAt: timestamp("mailed_at", { withTimezone: true }),
  mailTries: integer("mail_tries").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.orderId)]);

export const orderItems = pgTable("order_items", {
  id: serial().primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  variantId: integer("variant_id").notNull().references(() => variants.id),
  sku: text().notNull(),
  slug: text().notNull(),
  name: text().notNull(),
  label: text().notNull(),
  image: text().notNull(),
  model: text(),
  quantity: integer().notNull(),
  total: integer().notNull(),
}, (t) => [index().on(t.orderId), check("order_items_positive", sql`${t.quantity} > 0 and ${t.total} > 0`)]);

/** Which pouches, from which batch, an unpaid order is holding. Removed when the order is paid. */
export const stockHolds = pgTable("stock_holds", {
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  batchId: integer("batch_id").notNull().references(() => stockBatches.id),
  quantity: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.orderId, t.batchId] }), index().on(t.batchId), check("stock_holds_positive", sql`${t.quantity} > 0`)]);

/** created: waiting for the customer. refund_due: paid for something we could not send, and the refund still has to be made. */
export const paymentStatus = pgEnum("payment_status", ["created", "failed", "paid", "refund_due", "refunding", "refunded"]);

/** One Razorpay order per shop order. A customer may try several cards on it; only the one that worked is kept here. */
export const payments = pgTable("payments", {
  id: serial().primaryKey(),
  orderId: integer("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  gatewayOrder: text("gateway_order").notNull().unique(),
  gatewayPayment: text("gateway_payment").unique(),
  /** What Razorpay was asked to charge. Differs from the order's currency only when it cannot take dinars. */
  currency: text().notNull(),
  amount: integer().notNull(),
  status: paymentStatus().notNull().default("created"),
  problem: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [check("payments_positive", sql`${t.amount} > 0`)]);

/** Someone with an account. It is only made after they proved that the email is theirs. Orders are found through the email, so earlier guest orders belong to them too. */
export const customers = pgTable("customers", {
  id: serial().primaryKey(),
  /** Always lower case. */
  email: text().notNull().unique(),
  name: text().notNull().default(""),
  /** Scrypt, never the password itself. Empty only for accounts from before passwords, which set one through "Forgot password". */
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One saved address per country, with the phone number used there. */
export const addresses = pgTable("addresses", {
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  market: marketEnum().notNull(),
  phone: text().notNull(),
  fields: jsonb().$type<Record<string, string>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.customerId, t.market] })]);

/** Only a fingerprint of each sign-in token is kept, so nobody can sign in with what is in this table. */
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  /** True only for the dashboard. The two kinds never open each other's doors. */
  admin: boolean().notNull().default(false),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index().on(t.customerId)]);

/** What an emailed code is for. "nothing" codes are never sent: they only count towards the limits. */
export const codePurpose = pgEnum("code_purpose", ["signup", "reset", "nothing", "admin"]);

/** Emailed codes. Kept for a day (used or not) to count how many were sent, then removed. */
export const loginCodes = pgTable("login_codes", {
  /** Ties a code to the browser that asked for it. */
  tryHash: text("try_hash").primaryKey(),
  email: text().notNull(),
  codeHash: text("code_hash").notNull(),
  purpose: codePurpose().notNull(),
  /** Waiting for the code: the account that someone is making. */
  name: text(),
  passwordHash: text("password_hash"),
  from: text().notNull(),
  tries: integer().notNull().default(0),
  used: boolean().notNull().default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.email, t.createdAt), index().on(t.from, t.createdAt)]);

/** Wrong passwords of the last day, to slow down guessing. A correct one removes its own row. */
export const signInTries = pgTable("sign_in_tries", {
  id: serial().primaryKey(),
  email: text().notNull(),
  from: text().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.email, t.createdAt), index().on(t.from, t.createdAt)]);

/** What was changed in the dashboard. Rows are only ever added. */
export const adminLog = pgTable("admin_log", {
  id: serial().primaryKey(),
  what: text().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.createdAt)]);

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea", toDriver: (v) => Buffer.from(v) });
/** Photos uploaded in the dashboard. Never changed after saving: a new photo is a new row, so old orders keep their picture. */
export const photos = pgTable("photos", {
  id: text().primaryKey(),
  type: text().notNull(),
  data: bytes().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviewStatus = pgEnum("review_status", ["waiting", "shown", "hidden"]);
/** Written by someone whose order was delivered, one per product and order. Public only after the owner has read it. */
export const reviews = pgTable("reviews", {
  id: serial().primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  name: text().notNull(),
  stars: integer().notNull(),
  body: text().notNull(),
  status: reviewStatus().notNull().default("waiting"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.orderId, t.productId), index().on(t.productId, t.status), check("reviews_stars", sql`${t.stars} between 1 and 5`)]);
