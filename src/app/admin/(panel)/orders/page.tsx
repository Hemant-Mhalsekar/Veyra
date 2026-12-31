import Link from "next/link";
import { Nothing, Panel, Status, Tabs, Title, when } from "@/components/admin/parts";
import { ORDER_TABS, searchOrders, type OrderTab } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney, isMarket, MARKETS } from "@/lib/markets";

export const metadata = { title: "Orders" };
const NAMES: Record<OrderTab, string> = { todo: "To do", paid: "To pack", packed: "Packed", on_the_way: "On the way", delivered: "Delivered", cancelled: "Cancelled", refund: "Refund stuck", unpaid: "Never paid", all: "All" };

export default async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const db = await adminPage(), s = await searchParams, first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = first(s.q).trim().slice(0, 80), asked = first(s.tab) as OrderTab, tab = ORDER_TABS.includes(asked) ? asked : q ? "all" : "todo", market = isMarket(first(s.market)) ? (first(s.market) as "kw" | "in") : undefined;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(first(s.page)) || 1)), { rows, total, pages } = await searchOrders(db, { tab, q, market, page });
  const link = (to: Record<string, string | undefined>) => { const p = new URLSearchParams(Object.entries({ tab, q, market, ...to }).filter((e): e is [string, string] => Boolean(e[1]))); return `/admin/orders?${p}`; };
  return (
    <>
      <Title side={<form action="/admin/orders" className="flex w-full gap-2 sm:w-auto"><input type="search" name="q" defaultValue={q} aria-label="Search orders" placeholder="Number, name, email or phone" className="field-light min-h-11! min-w-0 sm:w-72!" /><button className="btn">Search</button></form>}>Orders</Title>
      <Tabs label="Which orders" now={tab} tabs={ORDER_TABS.map((t) => ({ key: t, name: NAMES[t], href: link({ tab: t }) }))} />
      <Tabs label="Country" now={market ?? "both"} tabs={[{ key: "both", name: "Both countries", href: link({ market: undefined }) }, { key: "kw", name: "Kuwait", href: link({ market: "kw" }) }, { key: "in", name: "India", href: link({ market: "in" }) }]} />
      <Panel className="p-2! sm:p-3!">
        {rows.length ? <ul className="divide-y divide-forest/12">{rows.map((o) => (
          <li key={o.number}><Link href={`/admin/orders/${o.number}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-2xl p-3 hover:bg-forest/6 sm:grid-cols-[7rem_1fr_7rem_8rem_8.5rem]">
            <strong className="tracking-wide">{o.number}</strong><span className="order-3 min-w-0 truncate sm:order-none">{o.name} <span className="text-moss">· {o.items} item{o.items === 1 ? "" : "s"}</span></span>
            <span className="order-4 text-right text-sm text-moss sm:order-none">{when(o.createdAt)}</span><strong className="order-2 text-right tabular-nums sm:order-none">{formatMoney(o.total, o.market)}</strong>
            <span className="order-5 flex flex-wrap gap-1 sm:order-none sm:justify-end"><Status status={o.status} />{o.payment === "refund_due" && <span className="rounded-full bg-[#9c2f1b] px-3 py-0.5 text-sm font-semibold text-white">Refund stuck</span>}<span className="text-sm text-moss sm:hidden">{MARKETS[o.market].name}</span></span>
          </Link></li>))}</ul>
          : <Nothing>{q ? `Nothing found for “${q}”.` : tab === "todo" ? "All done. No orders are waiting." : "No orders here."}</Nothing>}
      </Panel>
      {pages > 1 && <nav aria-label="Pages" className="mt-4 flex items-center justify-between"><span className="text-moss">Page {page} of {pages}, {total} orders</span><span className="flex gap-2">{page > 1 && <Link className="btn btn-line" href={link({ page: String(page - 1) })}>Back</Link>}{page < pages && <Link className="btn btn-line" href={link({ page: String(page + 1) })}>Next</Link>}</span></nav>}
    </>
  );
}
