import { describe, expect, it } from "vitest";
import { createLocalDb } from "@/db/local";
import { queryCatalogue } from "@/lib/catalogue-query";
import { checkoutSchema, deliveryFee, makeOrder, orderNumber, parseOrders, stepOf } from "@/lib/order";

const kw = { name: "Noura", phone: "+965 5123 4567", email: "n@example.com", area: "Salmiya", block: "4", street: "12", building: "7", floor: "" };
const india = { name: "Aarav", phone: "091234 56789", email: "a@example.com", line: "12 MG Road", city: "Pune", state: "Maharashtra", pin: "411001" };

describe("checkout form", () => {
  it("accepts local numbers and removes the country code", () => {
    expect(checkoutSchema("kw").parse(kw).phone).toBe("51234567");
    expect(checkoutSchema("in").parse(india).phone).toBe("9123456789");
  });
  it("refuses the other country's number, a bad PIN and an empty address", () => {
    expect(checkoutSchema("kw").safeParse({ ...kw, phone: "9123456789" }).success).toBe(false);
    expect(checkoutSchema("in").safeParse({ ...india, pin: "41100" }).success).toBe(false);
    expect(checkoutSchema("in").safeParse({ ...india, line: "  " }).success).toBe(false);
  });
});

describe("demo order", () => {
  it("charges delivery below the free limit only", () => {
    expect(deliveryFee(9999, "kw")).toBe(1000);
    expect(deliveryFee(10000, "kw")).toBe(0);
  });
  it("adds up from the catalogue and survives being saved", async () => {
    const items = await queryCatalogue(await createLocalDb());
    const order = makeOrder(checkoutSchema("kw").parse(kw), [{ sku: "VEY-MANGO-40", quantity: 2 }], items, "kw", orderNumber(), 0);
    expect(order).toMatchObject({ subtotal: 4500, delivery: 1000, total: 5500, address: "Salmiya, Block 4, Street 12, 7" });
    expect(order.number).toMatch(/^VY-[2-9A-HJ-NP-Z]{6}$/);
    expect(parseOrders(JSON.stringify([order]))).toEqual([order]);
    expect(parseOrders('[{"number":1}]')).toEqual([]);
  });
  it("moves through the steps", () => expect((["awaiting_payment", "paid", "packed", "on_the_way", "delivered"] as const).map((status) => stepOf({ status }))).toEqual([0, 0, 1, 2, 3]));
});
