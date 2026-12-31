import Link from "next/link";
import { notFound } from "next/navigation";
import { Panel, Status, Title, when } from "@/components/admin/parts";
import { ordersLike } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney } from "@/lib/markets";
import { DIAL } from "@/lib/order";

export const metadata = { title: "Customer" };

export default async function Customer({ params }: PageProps<"/admin/customers/[number]">) {
  const db = await adminPage(), { number } = await params, who = await ordersLike(db, number);
  if (!who) notFound();
  return (
    <>
      <Link href="/admin/customers" className="mb-3 inline-block text-sm font-semibold underline underline-offset-4">All customers</Link>
      <Title>{who.name}</Title>
      <p className="-mt-3 mb-6 text-moss"><a className="break-all underline underline-offset-4" href={`mailto:${who.email}`}>{who.email}</a> · {DIAL[who.market]} {who.phone}</p>
      <Panel className="p-2! sm:p-3!"><ul className="divide-y divide-forest/12">{who.rows.map((o) => <li key={o.id}><Link href={`/admin/orders/${o.number}`} className="grid grid-cols-2 items-center gap-2 rounded-2xl p-3 hover:bg-forest/6 sm:grid-cols-4"><strong>{o.number}</strong><span className="text-right text-moss sm:text-left">{when(o.createdAt)}</span><span><Status status={o.status} /></span><strong className="text-right tabular-nums">{formatMoney(o.total, o.market)}</strong></Link></li>)}</ul></Panel>
    </>
  );
}
