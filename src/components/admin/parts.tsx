import Link from "next/link";
import { SHOP_TIME } from "@/db/admin";
import type { OrderStatus } from "@/lib/order";
import { statusName } from "@/lib/order";

export const when = (at: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: SHOP_TIME }).format(at);
export const date = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export const Title = ({ children, side }: { children: React.ReactNode; side?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-4xl">{children}</h1>{side}</div>;
export const Panel = ({ title, side, children, className = "" }: { title?: string; side?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={`rounded-3xl bg-[#fffaf0] p-5 shadow-[0_1px_0_rgb(5_44_31/0.12)] sm:p-6 ${className}`}>{title && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{title}</h2>{side}</div>}{children}</section>
);
export const Nothing = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-moss">{children}</p>;
export const Field = ({ label, children, hint, className = "" }: { label: string; children: React.ReactNode; hint?: string; className?: string }) => <label className={`grid content-start gap-1.5 text-sm font-semibold ${className}`}>{label}{children}{hint && <span className="font-normal text-moss">{hint}</span>}</label>;

const TONES: Record<OrderStatus, string> = { awaiting_payment: "bg-forest/10", paid: "bg-gold", packed: "bg-[#f5b56b]", on_the_way: "bg-[#a9d6e5]", delivered: "bg-[#a9d99a]", cancelled: "bg-[#f0b9ab]" };
export const Status = ({ status }: { status: OrderStatus }) => <span className={`inline-block whitespace-nowrap rounded-full px-3 py-0.5 text-sm font-semibold ${TONES[status]}`}>{status === "paid" ? "To pack" : statusName(status)}</span>;
export const Tabs = ({ label, tabs, now }: { label: string; tabs: { key: string; name: string; href: string }[]; now: string }) => (
  <nav aria-label={label} className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{tabs.map((t) => <Link key={t.key} href={t.href} aria-current={t.key === now ? "page" : undefined} className="flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-forest/25 hover:bg-forest/8 aria-[current=page]:bg-forest aria-[current=page]:text-cream">{t.name}</Link>)}</nav>
);
