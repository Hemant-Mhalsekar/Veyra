import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addBatch, addProduct, cancelOrder, inkOn, moveOrder, readCustomers, readDashboard, readOrder, readProducts, readStock, saveProduct, slugOf } from "@/db/admin";
import { forget, readMe, signIn } from "@/db/customers";
import { createLocalDb } from "@/db/local";
import { mailCustomers } from "@/db/mail";
import { createOrder, payOrder } from "@/db/orders";
import { addReview, judgeReview, publicName, readShown } from "@/db/reviews";
import { addSamples, PEOPLE, removeSamples, sampleEmail } from "@/db/sample";
import { customers, orders, photos, reviews } from "@/db/schema";
import type { Db } from "@/db/types";
import { queryCatalogue } from "@/lib/catalogue-query";
import { orderMail } from "@/lib/email";
import { SAMPLE_REVIEWS } from "@/content/sample-reviews";

let db: Db, n = 0, mails: { to: string; subject: string; textContent: string; htmlContent: string }[] = [], works = true;
beforeEach(async () => {
  db = await createLocalDb(); mails = []; works = true;
  vi.stubEnv("BREVO_API_KEY", "k"); vi.stubEnv("BREVO_SENDER", "shop@veyra.test"); vi.spyOn(console, "error").mockImplementation(() => undefined); vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => { if (!works) return new Response("no", { status: 500 }); const b = JSON.parse(String(init.body)); mails.push({ ...b, to: b.to[0].email }); return new Response("{}", { status: 201 }); });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const buy = async (email: string, name = "Noura Ali", pay = true) => {
  const r = await createOrder(db, { requestId: `g${++n}`, market: "kw", bag: [{ sku: "VEY-MANGO-40", quantity: 1 }], total: 3250, form: { name, phone: String(52000000 + n), email, area: "Salmiya", block: "4", street: "12", building: "7" } });
  if ("problem" in r) throw new Error(r.problem);
  if (pay) await payOrder(db, r.order.number, "demo");
  return r.order.number;
};
const deliver = async (o: string) => { await moveOrder(db, o, "paid", false); await moveOrder(db, o, "packed", false, { courier: "Aramex", trackingCode: "77" }); await moveOrder(db, o, "on_the_way", false); };
const person = async (email: string, name: string) => (await db.insert(customers).values({ email, name }).returning())[0];
const shelves = async () => (await readStock(db)).map((s) => s.batches.map((b) => b.onHand));
const explained = async () => ((await db.execute(sql`select count(*)::int as n from stock_batches b where on_hand <> (select coalesce(sum(change), 0) from stock_movements m where m.batch_id = b.id)`)) as unknown as { rows: { n: number }[] }).rows[0].n;

describe("emails to customers", () => {
  it("writes once about each important step, also when called together", async () => {
    const o = await buy("noura@shop.test");
    await Promise.all([mailCustomers(db), mailCustomers(db), mailCustomers(db)]);
    expect(mails.map((m) => m.subject)).toEqual([`We've got your order ${o}`]);
    expect(mails[0].textContent).toMatch(/1 × Freeze-Dried Mango, 40 g: 2\.250 KWD[\s\S]*Total: 3\.250 KWD[\s\S]*demo shop/);
    await deliver(o); await mailCustomers(db); await mailCustomers(db);
    expect(mails.slice(1).map((m) => m.subject)).toEqual([`Your order ${o} is on the way`, `Your order ${o} has arrived`]); // nothing about "packed"
    expect(mails[1].textContent).toContain("Aramex, tracking number 77");
  });
  it("tries again after a failure, but not for ever", async () => {
    await buy("noura@shop.test"); works = false;
    await mailCustomers(db); works = true; await mailCustomers(db);
    expect(mails).toHaveLength(1);
    await buy("other@shop.test"); works = false;
    for (let i = 0; i < 5; i++) await mailCustomers(db);
    works = true; await mailCustomers(db);
    expect(mails).toHaveLength(1);
  });
  it("leaves unpaid orders and made-up addresses alone", async () => {
    await buy("noura@shop.test", "N", false); await buy("asha.gupta@example.com");
    await mailCustomers(db);
    expect(mails).toEqual([]);
  });
  it("tells about a cancelled order, and never trusts what people typed", async () => {
    const o = await buy("noura@shop.test", '<img src=x onerror="alert(1)">');
    await cancelOrder(db, o, "paid", true); await mailCustomers(db);
    expect(mails.at(-1)!.textContent).toContain("haven't been charged");
    expect(mails.map((m) => m.htmlContent).join()).not.toContain("<img");
    const base = { number: "VY-AAAAAA", name: "A", address: "x", market: "kw" as const, subtotal: 2250, delivery: 1000, total: 3250, courier: null, trackingCode: null, lines: [] };
    expect(orderMail("cancelled", { ...base, refund: true }).text).toContain("3.250 KWD back");
  });
});

describe("reviews", () => {
  it("come only from someone who received the product, and wait for the owner", async () => {
    const o = await buy("noura@shop.test"), who = await person("noura@shop.test", "Noura Ali"), stranger = await person("x@shop.test", "X"), r = { number: o, slug: "mango", stars: 4, body: "Good crunch." };
    expect(await addReview(db, who, r)).toBe("no"); // not delivered yet
    await deliver(o);
    expect(await addReview(db, stranger, r)).toBe("no");
    expect(await addReview(db, who, { ...r, slug: "kiwi" })).toBe("no"); // never bought
    expect(await addReview(db, who, r)).toBe("ok");
    expect(await addReview(db, who, r)).toBe("twice");
    expect(await readShown(db)).toEqual([]);
    expect((await readDashboard(db)).opinions).toBe(1);
    expect((await readMe(db, who)).reviewed).toEqual([`${o}/mango`]);
    const [{ id }] = await db.select().from(reviews);
    expect(await judgeReview(db, id, "shown")).toBe("ok");
    expect(await readShown(db)).toMatchObject([{ name: "Noura A.", stars: 4, slug: "mango" }]);
    expect(JSON.stringify(await readShown(db))).not.toMatch(/shop\.test|Ali|VY-/);
    await forget(db, who.id);
    expect(await readShown(db)).toEqual([]);
  });
  it("shorten names, and samples exist for every product", async () => {
    expect([publicName("Asha Gupta"), publicName("Noura"), publicName("  María José  García ")]).toEqual(["Asha G.", "Noura", "María G."]);
    for (const i of await queryCatalogue(db)) expect(SAMPLE_REVIEWS.filter((s) => s.slug === i.slug), i.slug).toHaveLength(2);
  });
});

describe("new products", () => {
  const photo = { type: "image/webp", data: new Uint8Array([82, 73, 70, 70]) }, fresh = { name: "Freeze-Dried Dragon Fruit", shortName: "Dragon Fruit", tagline: "Pink.", description: "Pink and light.", ingredients: "Dragon fruit", grams: 30, colour: "#d9477b", active: true, price: { kw: 2600, in: 72000 }, photo };
  it("go on sale with a photo, and can be bought once there is stock", async () => {
    expect(await addProduct(db, fresh)).toBe("ok");
    expect(await addProduct(db, fresh)).toBe("name");
    expect(await db.select().from(photos)).toHaveLength(1); // the refused one left no photo behind
    const item = (await queryCatalogue(db)).find((i) => i.slug === "dragon-fruit")!;
    expect(item).toMatchObject({ sku: "VEY-DRAGON-FRUIT-30", label: "30 g", model: null, kind: "single", available: { kw: 0, in: 0 } });
    expect((await queryCatalogue(db)).at(-1)?.slug).toBe("dragon-fruit");
    const order = () => createOrder(db, { requestId: `d${++n}`, market: "kw", bag: [{ sku: item.sku, quantity: 1 }], total: 3600, form: { name: "N", phone: String(n), email: "n@shop.test", area: "a", block: "1", street: "1", building: "1" } });
    expect(await order()).toMatchObject({ problem: "short" });
    await addBatch(db, { variantId: (await readStock(db)).find((s) => s.name === fresh.name)!.variantId, market: "kw", lot: "A", expiresOn: "2099-01-01", quantity: 5 });
    expect(await order()).toHaveProperty("order");
  });
  it("can get another photo, while a 3D pouch keeps its own", async () => {
    await addProduct(db, fresh);
    const all = await readProducts(db), mine = all.find((p) => p.slug === "dragon-fruit")!, mango = all.find((p) => p.slug === "mango")!;
    for (const p of [mine, mango]) await saveProduct(db, p.id, { name: p.name, shortName: p.shortName, tagline: p.tagline, description: p.description, active: true, price: p.price, photo });
    const now = await readProducts(db);
    expect(now.find((p) => p.slug === "dragon-fruit")!.image).not.toBe(mine.image);
    expect(now.find((p) => p.slug === "mango")!.image).toBe(mango.image);
  });
  it("get a clean address and readable text", () => {
    expect([slugOf("Freeze-Dried Açaí & Berry!"), slugOf("Freeze Dried Fig"), slugOf("فراولة")]).toEqual(["acai-berry", "fig", ""]);
    expect([inkOn("#f2c94c"), inkOn("#8c5a3c")]).toEqual(["#052C1F", "#FFFFFF"]);
  });
});

describe("sample customers", () => {
  it("fill the dashboard, cannot sign in, get no email, and leave no trace", async () => {
    const before = await shelves(), real = await buy("noura@shop.test"), withReal = await shelves();
    expect(await addSamples(db)).toBe(25);
    expect(await addSamples(db)).toBe(0);
    const d = await readDashboard(db), people = await readCustomers(db);
    expect(d).toMatchObject({ sample: 25, toPack: 4, toSend: 3, onTheWay: 3 });
    expect(d.markets.every((m) => m.month.orders > 5)).toBe(true);
    expect(people.filter((p) => p.email.endsWith("@example.com"))).toHaveLength(10);
    expect(await signIn(db, sampleEmail(PEOPLE[0].name), "", "1", true)).toBe("wrong");
    await mailCustomers(db);
    expect(mails.map((m) => m.to)).toEqual(["noura@shop.test"]);
    expect(await explained()).toBe(0);
    for (const o of await db.select().from(orders).where(eq(orders.paidWith, "sample"))) {
      const { events } = (await readOrder(db, o.number))!, at = events.map((e) => e.createdAt.getTime());
      expect(at, o.number).toEqual([...at].sort((a, b) => a - b));
      expect(Math.max(...at)).toBeLessThanOrEqual(Date.now());
    }
    const [one] = await db.select().from(orders).where(sql`${orders.paidWith} = 'sample' and ${orders.status} = 'paid'`);
    await cancelOrder(db, one.number, "paid", true); // also after someone played with them
    expect(await removeSamples(db)).toBe(25);
    expect(await shelves()).toEqual(withReal);
    expect((await readCustomers(db)).map((p) => p.last)).toEqual([real]);
    expect(await explained()).toBe(0);
    expect(before).not.toEqual(withReal);
  });
});
