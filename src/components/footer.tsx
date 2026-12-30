import Link from "next/link";
import { copy, policies } from "@/content/en";
import { Signup } from "./forms";
import { MarketSwitch } from "./header";
import { Logo } from "./ui";

export function Footer() {
  const col = "grid content-start gap-2 text-[0.9375rem] text-mint [&_a:hover]:text-cream";
  return (
    <footer className="wet bg-forest text-cream max-md:pb-20">
      <div className="wrap py-14">
        <div className="flex flex-col justify-between gap-6 border-b border-cream/15 pb-10 md:flex-row md:items-center">
          <div><h2 className="text-3xl text-gold">{copy.signup.title}</h2><p className="mt-2 text-mint">{copy.signup.text}</p></div>
          <Signup />
        </div>
        <div className="grid gap-8 pt-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
          <div><Logo /><p className="mt-3 max-w-60 text-[0.9375rem] text-mint">{copy.footer.line}</p></div>
          <div className={col}><h3 className="text-base text-gold">{copy.footer.shop}</h3><Link href="/shop">{copy.footer.all}</Link><Link href="/shop/family-pack">Family &amp; Gym Pack</Link><Link href="/shop/trial-pack">Trial Pack</Link></div>
          <div className={col}><h3 className="text-base text-gold">{copy.footer.story}</h3><Link href="/story">{copy.nav.story}</Link><Link href="/story#how">{copy.footer.how}</Link><Link href="/faq">{copy.nav.faq}</Link></div>
          <div className={col}><h3 className="text-base text-gold">{copy.footer.help}</h3><Link href="/track">{copy.footer.track}</Link><Link href="/account">{copy.footer.account}</Link>{Object.entries(policies).map(([slug, p]) => <Link key={slug} href={`/policies/${slug}`}>{p.title}</Link>)}</div>
          <div className={col}><h3 className="text-base text-gold">{copy.footer.regions}</h3><div className="justify-self-start"><MarketSwitch /></div></div>
        </div>
        <p className="mt-10 text-sm text-mint">© 2026 Veyra. {copy.footer.note}</p>
      </div>
    </footer>
  );
}
