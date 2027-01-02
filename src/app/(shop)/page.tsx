import Image from "next/image";
import Link from "next/link";
import { AddButton } from "@/components/add-button";
import { FloatingSlices } from "@/components/floating-slices";
import { BundleFan } from "@/components/bundle-fan";
import { CardStack } from "@/components/phone/card-stack";
import { PhoneHome } from "@/components/phone/phone-home";
import { Edge } from "@/components/edge";
import { Faq } from "@/components/faq";
import { Liquid } from "@/components/liquid";
import { HomeReviews } from "@/components/reviews";
import { Reveal } from "@/components/reveal";
import { Ribbon } from "@/components/ribbon";
import { Story } from "@/components/story";
import { Tilt } from "@/components/tilt";
import { Letters, Price } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";

const FAN = ["apple", "kiwi", "mango", "pineapple", "banana"];

export default async function Home() {
  const items = await getCatalogue(), pouches = items.filter((i) => i.model), bundles = items.filter((i) => i.kind === "bundle");
  // Start on apple: red makes the strongest first splash of colour.
  const order = ["apple", "kiwi", "pineapple", "mango", "banana", "mixed"].flatMap((m) => pouches.filter((p) => p.model === m));
  const { day, bundles: b, closing } = copy;
  return (
    <>
      {order.length > 0 && <><div className="max-md:hidden"><Story items={order} /></div><div className="md:hidden"><PhoneHome items={[...order.filter((i) => i.model === "mango"), ...order.filter((i) => i.model !== "mango")]} /></div></>}

      <section className="light wet pb-24 pt-14 md:pt-36">
        <Liquid />
        <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
        <div className="max-md:hidden"><Edge colour="var(--pick, #D93829)" hang /></div>
        <Ribbon />
        <div className="wrap">
          <Reveal as="h2" className="heading"><Letters text={day.title} /></Reveal>
          <Reveal className="rise mt-3 text-lg text-moss">{day.text}</Reveal>
          <div className="mt-8 md:hidden"><CardStack /></div>
          <div className="mt-12 grid gap-8 max-md:hidden md:grid-cols-3">
            {day.cards.map((c, n) => (
              <Reveal as="article" key={c.title} n={n} className="rise group">
                <Tilt className="card relative h-full p-5 pb-7">
                  <div className="overflow-hidden rounded-[1.4rem]"><Image src={c.image} alt={c.alt} width={900} height={672} sizes="(max-width: 768px) 90vw, 400px" className="aspect-[4/3] w-full object-cover transition-[scale] duration-1000 ease-soft group-hover:scale-106" /></div>
                  <h3 className="mt-5 text-2xl">{c.title}</h3><p className="mt-1 max-w-[62%] text-[0.9375rem] text-moss">{c.text}</p>
                  <div className="absolute -bottom-4 right-3 w-28 rotate-6 transition-[rotate,translate,scale] duration-700 ease-spring group-hover:-translate-y-5 group-hover:-rotate-6 group-hover:scale-115">
                    <Image src={`/img/pouch-${c.pouch}.webp`} alt="" width={300} height={360} sizes="120px" className="bob drop-shadow-xl" style={{ "--n": n } as React.CSSProperties} />
                  </div>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="wet bg-sand pb-40 pt-10">
        <Liquid />
        <FloatingSlices fruits={["pineapple", "apple", "mango", "kiwi", "banana"]} />
        <Edge colour="var(--color-forest)" />
        <div className="wrap">
          <div className="text-center"><Reveal as="h2" className="heading"><Letters text={b.title} /></Reveal><Reveal className="rise mt-3 text-lg text-moss">{b.text}</Reveal></div>
          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {bundles.map((item, n) => (
              <Reveal as="article" key={item.sku} n={n} className="rise">
                <Tilt data-juice={n ? "pineapple" : "mango"} className={`card relative flex h-full flex-col p-6 sm:p-8 ${n ? "bg-forest! text-cream" : "bg-cream!"}`}>
                  <div className="card-art min-h-64"><BundleFan /></div>
                  <h3 className="mt-2 text-3xl"><Link href={`/shop/${item.slug}`} className="after:absolute after:inset-0">{item.name}</Link></h3>
                  <p className={`mt-2 ${n ? "text-mint" : "text-moss"}`}>{item.description}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6">
                    <div className="flex items-baseline gap-3"><Price amounts={item.price} className="text-2xl font-semibold" />
                      {item.separately && <span className="rounded-full bg-gold px-3 py-0.5 text-sm font-semibold text-forest">{b.save} <Price amounts={{ kw: item.separately.kw - item.price.kw, in: item.separately.in - item.price.in }} /></span>}
                    </div>
                    <AddButton item={item} className="relative z-10" />
                  </div>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="dark wet pb-40 pt-28 text-center">
        <Liquid />
        <FloatingSlices fruits={["kiwi", "mango", "apple", "pineapple", "banana"]} />
        <Edge colour="var(--color-cream)" />
        <div className="wrap">
          <Reveal as="h2" className="display"><Letters text={closing.title} tone="glow" /></Reveal>
          <Reveal className="rise mt-4 text-lg text-mint">{closing.text}</Reveal>
          <Reveal className="fan mx-auto mt-10">
            {FAN.map((p, i) => <Link key={p} data-juice={p} href={`/shop/${p}`} aria-label={`Freeze-dried ${p}`} style={{ "--d": i - 2, "--a": Math.abs(i - 2), "--n": i } as React.CSSProperties}><Image src={`/img/pouch-${p}.webp`} alt="" width={400} height={480} sizes="240px" /></Link>)}
          </Reveal>
          <Link href="/shop" className="btn mt-14 px-8! text-base!">{closing.cta}</Link>
        </div>
      </section>

      <section className="light wet pb-40 pt-24">
        <FloatingSlices fruits={["banana", "kiwi", "pineapple", "apple", "mango"]} />
        <Edge colour="var(--color-forest)" />
        <div className="wrap mb-28"><HomeReviews items={items} /></div>
        <div className="wrap max-w-3xl!"><Reveal as="h2" className="heading mb-8 text-center"><Letters text={copy.faqTitle} /></Reveal><Faq limit={4} /></div>
      </section>
    </>
  );
}
