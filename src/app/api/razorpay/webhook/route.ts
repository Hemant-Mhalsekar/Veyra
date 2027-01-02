import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { getDb } from "@/db";
import { mailCustomers } from "@/db/mail";
import { noteFailure, noteRefund, settle } from "@/db/payments";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { checkWebhook } from "@/lib/razorpay";

type Event = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; error_description?: string } }; refund?: { entity?: { payment_id?: string } } } };

/** Razorpay calls this by itself, so an order is saved even when the customer closes the page right after paying. */
export async function POST(request: Request) {
  const body = await request.text();
  if (!checkWebhook(body, request.headers.get("x-razorpay-signature") ?? "")) return new Response("Wrong signature", { status: 400 });
  try {
    const { event, payload } = JSON.parse(body) as Event, payment = payload?.payment?.entity, db = await getDb();
    if (["order.paid", "payment.captured", "payment.authorized"].includes(event ?? "") && payment?.id) {
      if ((await settle(db, payment.id)) === "paid") {
        revalidateTag(CATALOGUE_TAG, { expire: 0 });
        after(() => mailCustomers(db).catch((error) => console.error("Order emails failed", error)));
      }
    } else if (event === "payment.failed" && payment?.order_id) await noteFailure(db, payment.order_id, payment.error_description ?? "Payment failed");
    else if ((event === "refund.processed" || event === "refund.failed") && payload?.refund?.entity?.payment_id) await noteRefund(db, payload.refund.entity.payment_id, event === "refund.processed");
    return new Response("ok"); // also for events of other shops on the same account
  } catch (error) {
    console.error("Razorpay webhook failed", error);
    return new Response("Try again", { status: 500 });
  }
}
