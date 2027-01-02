import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { erase, payBack, stepOrder, stopOrder } from "@/app/admin/actions";
import { ActButton, ActForm, CopyButton } from "@/components/admin/form";
import { date, Field, Panel, Status, Title, when } from "@/components/admin/parts";
import { readOrder } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney, MARKETS, type Market } from "@/lib/markets";
import { DIAL, statusName, STEPS, stepOf } from "@/lib/order";

export const metadata = { title: "Order" };
const PAYMENT = { created: "Waiting for the customer", failed: "Failed", paid: "Paid", refund_due: "Refund stuck", refunding: "Refund on its way", refunded: "Refunded" };
const NEXT = ["Mark as packed", "Mark as on the way", "Mark as delivered"];

export default async function OrderPage({ params }: PageProps<"/admin/orders/[number]">) {
  const db = await adminPage(), { number } = await params, found = await readOrder(db, number);
  if (!found) notFound();
  const { order: o, lines, events, payment, taken, others } = found, bought = Boolean(o.paidAt), live = bought && o.status !== "cancelled", step = stepOf(o), fields = { number: o.number, from: o.status };
  const erased = !o.email, phone = `${DIAL[o.market]} ${o.phone}`, label = `${o.name}\n${o.address}\n${MARKETS[o.market].name}\n${phone}`;
  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-block text-sm font-semibold underline underline-offset-4">All orders</Link>
      <Title side={<Status status={o.status} />}>{o.number}</Title>
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          {live && step < 3 && <Panel title="Next step" className="ring-2 ring-gold">
            <ActForm action={stepOrder} button={NEXT[step]}>
              <input type="hidden" name="number" value={o.number} /><input type="hidden" name="from" value={o.status} />
              {o.status === "packed" && <div className="grid gap-4 sm:grid-cols-2"><Field label="Courier (optional)"><input name="courier" maxLength={60} className="field-light" placeholder={o.market === "kw" ? "Aramex" : "Delhivery"} /></Field><Field label="Tracking number (optional)"><input name="trackingCode" maxLength={60} className="field-light" /></Field></div>}
              <p className="text-sm text-moss">{["Pack the batches listed below.", "The customer sees the courier and number on the tracking page.", "Press this once the parcel has arrived."][step]}</p>
            </ActForm>
          </Panel>}
          <Panel title="Items">
            <ul className="grid gap-3">{lines.map((l) => <li key={l.id} className="flex items-center gap-4"><Image src={l.image} alt="" width={120} height={144} sizes="56px" className="size-14 object-contain" /><span className="flex-1 leading-snug"><strong>{l.name}</strong><span className="block text-sm text-moss">{l.label} × {l.quantity} · {l.sku}</span></span><span className="tabular-nums">{formatMoney(l.total, o.market)}</span></li>)}</ul>
            <dl className="mt-4 grid gap-1 border-t border-forest/15 pt-4 tabular-nums [&>div]:flex [&>div]:justify-between"><div><dt>Items</dt><dd>{formatMoney(o.subtotal, o.market)}</dd></div><div><dt>Delivery</dt><dd>{o.delivery ? formatMoney(o.delivery, o.market) : "Free"}</dd></div><div className="text-lg font-bold"><dt>Total</dt><dd>{formatMoney(o.total, o.market)}</dd></div></dl>
          </Panel>
          {taken.length > 0 && <Panel title="Batches to pack"><ul className="grid gap-2">{taken.map((t) => <li key={`${t.name}${t.label}${t.lot}`} className="flex justify-between gap-3"><span><strong>{t.quantity} ×</strong> {t.name} <span className="text-moss">{t.label}</span></span><span className="text-right">Batch <strong>{t.lot}</strong> <span className="block text-sm text-moss sm:inline">expires {date(t.expiresOn)}</span></span></li>)}</ul></Panel>}
        </div>
        <div className="grid gap-5">
          <Panel title="Customer" side={!erased && <CopyButton text={label} button="Copy address" />}>
            {erased ? <p className="text-moss">The customer&apos;s details were removed.</p> : <><p className="font-semibold">{o.name}</p><p>{o.address}</p><p className="text-moss">{MARKETS[o.market].name}</p>
              <p className="mt-3 grid gap-1 [&_a]:underline [&_a]:underline-offset-4"><a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a><a className="break-all" href={`mailto:${o.email}?subject=${encodeURIComponent(`Your Veyra order ${o.number}`)}`}>{o.email}</a></p>
              {others > 0 && <Link href={`/admin/customers/${o.number}`} className="mt-3 inline-block font-semibold underline underline-offset-4">{others} other order{others === 1 ? "" : "s"}</Link>}</>}
          </Panel>
          <Panel title="Payment">
            {payment ? <dl className="grid gap-1 [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&_dt]:text-moss"><div><dt>Razorpay (test)</dt><dd className={`font-semibold ${payment.status === "refund_due" ? "text-[#9c2f1b]" : ""}`}>{PAYMENT[payment.status]}</dd></div><div><dt>Charged</dt><dd>{formatMoney(payment.amount, (payment.currency === "KWD" ? "kw" : "in") as Market)}</dd></div>{payment.gatewayPayment && <div><dt>Payment</dt><dd className="break-all text-right text-sm">{payment.gatewayPayment}</dd></div>}{payment.problem && <div><dt>Note</dt><dd className="text-right text-sm">{payment.problem}</dd></div>}</dl>
              : <p className="text-moss">{o.paidWith === "sample" ? "A sample order from a made-up customer. No money moved." : o.paidWith === "demo" ? "Placed before payments were connected. No money moved." : "No payment was started."}</p>}
            {payment?.status === "refund_due" && <div className="mt-4"><ActButton action={payBack} fields={{ number: o.number }} button="Send the refund" /></div>}
          </Panel>
          <Panel title="History">
            <ol className="grid gap-2"><li className="flex justify-between gap-3"><span>Checkout started</span><span className="text-moss">{when(o.createdAt)}</span></li>{events.map((e) => <li key={e.id} className="flex justify-between gap-3"><span>{e.status === "paid" ? "Paid" : statusName(e.status)}</span><span className="text-moss">{when(e.createdAt)}</span></li>)}</ol>
            {o.courier && <p className="mt-3 text-sm">Sent with <strong>{o.courier}</strong>{o.trackingCode && <> · <span className="break-all">{o.trackingCode}</span></>}</p>}
          </Panel>
          {(live || !erased) && <Panel title="If something went wrong"><div className="grid gap-3">
            {live && step > 0 && <ActButton small action={stepOrder} fields={{ ...fields, back: "1" }} button={`Back to “${STEPS[step - 1].name}”`} />}
            {live && <ActButton small danger action={stopOrder} fields={fields} button="Cancel and refund" yes="Yes, cancel it" sure={`This cancels ${o.number} and sends ${formatMoney(o.total, o.market)} back to the customer. It can't be undone.`}><label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="restock" defaultChecked={step < 2} className="size-5 accent-[#0e2f22]" />Put the pouches back on the shelf</label></ActButton>}
            {!erased && (!bought || o.status === "delivered" || o.status === "cancelled") && <ActButton small danger action={erase} fields={{ number: o.number }} button="Remove customer details" yes="Yes, remove them" sure="This deletes the name, phone, email and address from this order for good. The items and amounts stay." />}
          </div></Panel>}
        </div>
      </div>
    </>
  );
}
