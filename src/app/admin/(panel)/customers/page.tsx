import Link from "next/link";
import { Nothing, Panel, Title, when } from "@/components/admin/parts";
import { readCustomers } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney } from "@/lib/markets";

export const metadata = { title: "Customers" };

export default async function Customers() {
  const people = await readCustomers(await adminPage());
  return (
    <>
      <Title>Customers</Title>
      <Panel className="p-2! sm:p-3!">{people.length ? <ul className="divide-y divide-forest/12">{people.map((p) => {
        const row = <><span className="min-w-0"><strong className="block truncate">{p.name || "No name yet"}</strong><span className="block truncate text-sm text-moss">{p.email}</span></span><span className="text-sm text-moss">{p.account ? "Has an account" : "Guest"}</span><span className="text-sm">{p.n} order{p.n === 1 ? "" : "s"}</span><span className="font-semibold tabular-nums sm:text-right">{[p.kw && formatMoney(p.kw, "kw"), p.in && formatMoney(p.in, "in")].filter(Boolean).join(" + ") || "–"}</span><span className="text-sm text-moss sm:text-right">{when(p.lastAt)}</span></>;
        const look = "grid gap-x-4 gap-y-1 rounded-2xl p-3 sm:grid-cols-[1.6fr_8rem_5rem_1fr_7rem] sm:items-center";
        return <li key={p.email}>{p.last ? <Link href={`/admin/customers/${p.last}`} className={`${look} hover:bg-forest/6`}>{row}</Link> : <div className={look}>{row}</div>}</li>;
      })}</ul> : <Nothing>No customers yet.</Nothing>}</Panel>
    </>
  );
}
