import Link from "next/link";
import { date, Nothing, Panel, Title, when } from "@/components/admin/parts";
import { readDashboard } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney, MARKETS } from "@/lib/markets";

export const metadata = { title: "Overview" };

type Days = Awaited<ReturnType<typeof readDashboard>>["markets"][number]["days"];
/** One bar per day for one country, so dinars and rupees never share a scale. */
function Bars({ days, market }: { days: Days; market: "kw" | "in" }) {
  const top = Math.max(...days.map((d) => d.money)), name = (ago: number) => (ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`);
  return (
    <figure className="mt-5">
      <ol className="flex h-28 items-end gap-1" aria-label="Sales per day, last 14 days">{days.map((d) => (
        <li key={d.ago} title={`${name(d.ago)}: ${formatMoney(d.money, market)}, ${d.orders} order${d.orders === 1 ? "" : "s"}`} className="group relative flex h-full flex-1 items-end">
          <span className="w-full rounded-t bg-[#3f7d5f] group-hover:bg-forest" style={{ height: d.money ? `${Math.max(4, (d.money / top) * 100)}%` : "2px", opacity: d.money ? 1 : 0.35 }} /><span className="sr-only">{name(d.ago)}: {formatMoney(d.money, market)}</span>
        </li>))}</ol>
      <figcaption className="mt-1.5 flex justify-between text-xs text-moss"><span>14 days ago</span><span>{top ? `Best day ${formatMoney(top, market)}` : "No sales yet"}</span><span>Today</span></figcaption>
    </figure>
  );
}

export default async function Overview() {
  const d = await readDashboard(await adminPage());
  const todo = [
    { n: d.toPack, text: "to pack", href: "/admin/orders?tab=paid" }, { n: d.toSend, text: "to send", href: "/admin/orders?tab=packed" }, { n: d.onTheWay, text: "on the way", href: "/admin/orders?tab=on_the_way" },
    { n: d.unread, text: d.unread === 1 ? "message to answer" : "messages to answer", href: "/admin/messages" }, ...(d.opinions ? [{ n: d.opinions, text: d.opinions === 1 ? "review to check" : "reviews to check", href: "/admin/reviews" }] : []), ...(d.refundsDue ? [{ n: d.refundsDue, text: "refund stuck", href: "/admin/orders?tab=refund", alarm: true }] : []),
  ] as { n: number; text: string; href: string; alarm?: boolean }[];
  return (
    <>
      <Title>Overview</Title>
      <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">{todo.map((t) => <li key={t.text}><Link href={t.href} className={`block h-full rounded-3xl p-5 transition-colors ${t.alarm ? "bg-[#f0b9ab]" : t.n ? "bg-gold hover:bg-[#e2d07a]" : "bg-[#fffaf0] text-moss hover:bg-white"}`}><span className="block font-display text-4xl leading-none">{t.n}</span><span className="mt-1.5 block font-semibold">{t.text}</span></Link></li>)}</ul>
      {d.sample > 0 && <p className="mb-5 rounded-2xl bg-forest/8 px-5 py-3">These numbers include <strong>{d.sample} sample orders</strong> from made-up customers.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        {d.markets.map((m) => (
          <Panel key={m.market} title={MARKETS[m.market].name}>
            <dl className="grid grid-cols-3 gap-3">{([["Today", m.today], ["7 days", m.week], ["30 days", m.month]] as const).map(([name, v]) => <div key={name}><dt className="text-sm text-moss">{name}</dt><dd className="text-lg font-bold tabular-nums leading-tight sm:text-xl">{formatMoney(v.money, m.market)}</dd><dd className="text-sm text-moss">{v.orders} order{v.orders === 1 ? "" : "s"}</dd></div>)}</dl>
            <Bars days={m.days} market={m.market} />
          </Panel>
        ))}
        <Panel title="Running low" side={<Link href="/admin/stock" className="text-sm font-semibold underline underline-offset-4">Stock</Link>}>
          {d.low.length ? <ul className="grid gap-2">{d.low.slice(0, 8).map((l) => <li key={`${l.name}${l.label}${l.market}`} className="flex justify-between gap-3"><span>{l.name} <span className="text-moss">{l.label}, {MARKETS[l.market].name}</span></span><strong className={l.left ? "" : "text-[#9c2f1b]"}>{l.left ? `${l.left} left` : "Sold out"}</strong></li>)}</ul> : <Nothing>Every shelf has more than 20.</Nothing>}
        </Panel>
        <Panel title="Expiring in 60 days">
          {d.soon.length ? <ul className="grid gap-2">{d.soon.map((s) => <li key={`${s.name}${s.label}${s.lot}`} className="flex justify-between gap-3"><span>{s.onHand} × {s.name} <span className="text-moss">{s.label}, {s.lot}</span></span><strong className={s.expired ? "text-[#9c2f1b]" : ""}>{s.expired ? "Expired" : date(s.expiresOn)}</strong></li>)}</ul> : <Nothing>Nothing expires soon.</Nothing>}
        </Panel>
        <Panel title="Best sellers, 30 days">
          {d.best.length ? <ol className="grid gap-3">{d.best.map((b) => <li key={b.name}><span className="flex justify-between gap-3"><span>{b.name}</span><strong>{b.n}</strong></span><span className="mt-1 block h-1.5 rounded-full bg-forest/10"><span className="block h-full rounded-full bg-[#3f7d5f]" style={{ width: `${(b.n / d.best[0].n) * 100}%` }} /></span></li>)}</ol> : <Nothing>No sales yet.</Nothing>}
        </Panel>
        <Panel title="Last changes">
          {d.log.length ? <ul className="grid gap-2 text-sm">{d.log.map((l) => <li key={l.id} className="flex justify-between gap-4"><span className="min-w-0 break-words">{l.what}</span><span className="whitespace-nowrap text-moss">{when(l.createdAt)}</span></li>)}</ul> : <Nothing>Changes you make here are listed with their time.</Nothing>}
        </Panel>
      </div>
    </>
  );
}
