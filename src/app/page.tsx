import Image from "next/image";
import Link from "next/link";
import { AddButton } from "@/components/add-button";
import { Drift, Ribbons } from "@/components/drift";
import { Faq } from "@/components/faq";
import { Liquid } from "@/components/liquid";
import { Reveal } from "@/components/reveal";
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
      {order.length > 0 && <Story items={order} />}

      <section className="light wet pb-24 pt-20">
        <Liquid colours={["mango", "apple", "pineapple", "kiwi"]} />
        <Drift items={[["fruit-mango", "88%", "20%", 150, 190, true], ["fruit-kiwi-half", "-2%", "44%", 130, 120], ["fruit-banana", "62%", "86%", 120, 90]]} />
        <Ribbons />
        <div className="wrap">
          <Reveal as="h2" className="heading"><Letters text={day.title} /></Reveal>
          <Reveal className="rise mt-3 text-lg text-moss">{day.text}</Reveal>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {day.cards.map((c, n) => (
              <Reveal as="article" key={c.title} n={n} className="rise group">
                <Tilt data-juice={c.pouch} className="card relative h-full p-5 pb-7">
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

      <section className="wet bg-sand pb-44 pt-10">
        <Liquid colours={["pineapple", "mango", "kiwi", "apple"]} pool="forest" />
        <Drift items={[["fruit-pineapple", "4%", "3%", 170, 170], ["fruit-apple-slice", "90%", "8%", 130, 110], ["fruit-pineapple-slice", "47%", "77%", 110, 80]]} />
        <div className="wrap">
          <div className="text-center"><Reveal as="h2" className="heading"><Letters text={b.title} /></Reveal><Reveal className="rise mt-3 text-lg text-moss">{b.text}</Reveal></div>
          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {bundles.map((item, n) => (
              <Reveal as="article" key={item.sku} n={n} className="rise">
                <Tilt data-juice={n ? "pineapple" : "mango"} className={`card relative flex h-full flex-col p-6 sm:p-8 ${n ? "bg-forest! text-cream" : "bg-cream!"}`}>
                  <div className="card-art min-h-64"><Image src={item.image} alt="" width={960} height={400} sizes="(max-width: 1024px) 90vw, 600px" className="pouch max-h-60 w-full object-contain" /></div>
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

      <section className="dark wet pb-44 pt-28 text-center">
        <Liquid colours={["mango", "kiwi", "apple", "pineapple"]} pool="cream" />
        <Drift items={[["fruit-apple", "6%", "16%", 140, 160], ["fruit-mango-slice", "86%", "12%", 130, 120, true], ["fruit-kiwi-half", "90%", "66%", 120, 200]]} />
        <div className="wrap">
          <Reveal as="h2" className="display"><Letters text={closing.title} tone="glow" /></Reveal>
          <Reveal className="rise mt-4 text-lg text-mint">{closing.text}</Reveal>
          <Reveal className="fan mx-auto mt-10">
            {FAN.map((p, i) => <Link key={p} data-juice={p} href={`/shop/${p}`} aria-label={`Freeze-dried ${p}`} style={{ "--d": i - 2, "--a": Math.abs(i - 2), "--n": i } as React.CSSProperties}><Image src={`/img/pouch-${p}.webp`} alt="" width={400} height={480} sizes="240px" /></Link>)}
          </Reveal>
          <Link href="/shop" className="btn mt-14 px-8! text-base!">{closing.cta}</Link>
        </div>
      </section>

      <section className="light wet pb-44 pt-24">
        <Liquid colours={["kiwi", "mango", "pineapple"]} pool="forest" />
        <Drift items={[["fruit-kiwi-half", "7%", "24%", 130, 150], ["fruit-banana", "84%", "46%", 150, 110]]} />
        <div className="wrap max-w-3xl!"><Reveal as="h2" className="heading mb-8 text-center"><Letters text={copy.faqTitle} /></Reveal><Faq limit={4} /></div>
      </section>
    </>
  );
}
