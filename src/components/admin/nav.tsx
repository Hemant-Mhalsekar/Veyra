"use client";
import Link from "next/link";
import { adminLeave } from "@/app/admin/actions";
import { usePath } from "../use-path";
import { Logo } from "../ui";

const PAGES = [["/admin", "Overview"], ["/admin/orders", "Orders"], ["/admin/products", "Products"], ["/admin/stock", "Stock"], ["/admin/customers", "Customers"], ["/admin/reviews", "Reviews"], ["/admin/messages", "Messages"]] as const;

export function Nav() {
  const path = usePath();
  return (
    <header className="bg-[#0e2f22] text-cream lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:p-5">
      <div className="flex items-center justify-between px-4 pt-3 lg:px-2 lg:pt-1"><Link href="/admin" aria-label="Dashboard home"><Logo /></Link><Link href="/" className="text-sm text-mint underline underline-offset-4 lg:hidden">See the shop</Link></div>
      <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-3 py-3 lg:mt-7 lg:flex-col lg:overflow-visible lg:px-0">
        {PAGES.map(([href, name]) => <Link key={href} href={href} aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined} className="flex min-h-11 items-center whitespace-nowrap rounded-xl px-4 font-semibold transition-colors hover:bg-cream/8 aria-[current=page]:bg-gold aria-[current=page]:text-forest">{name}</Link>)}
        <form action={adminLeave} className="lg:mt-6"><button className="flex min-h-11 w-full items-center whitespace-nowrap rounded-xl px-4 text-mint hover:bg-cream/8">Sign out</button></form>
      </nav>
      <Link href="/" className="mt-auto hidden px-4 text-sm text-mint underline underline-offset-4 lg:block">See the shop</Link>
    </header>
  );
}
