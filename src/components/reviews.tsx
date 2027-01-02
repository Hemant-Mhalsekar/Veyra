import Link from "next/link";
import { copy } from "@/content/en";
import { SAMPLE_REVIEWS } from "@/content/sample-reviews";
import type { Item } from "@/lib/catalogue-query";
import { getReviews } from "@/lib/reviews";
import { Reveal } from "./reveal";
import { Letters } from "./ui";

const c = copy.reviews;

export function Stars({ n, className = "" }: { n: number; className?: string }) {
  return <span role="img" aria-label={`${n} ${c.of}`} className={`inline-flex gap-0.5 ${className}`}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} width="18" height="18" viewBox="0 0 20 20" aria-hidden className={i <= Math.round(n) ? "fill-[#c08a1e]" : "fill-forest/18"}><path d="m10 1.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 15l-5.2 2.8 1-5.9L1.5 7.8 7.4 7Z" /></svg>)}</span>;
}

type Card = { key: string; name: string; stars: number; body: string; sample: boolean; product?: { slug: string; name: string } };
function Cards({ cards }: { cards: Card[] }) {
  return (
    <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{cards.map((r, n) => (
      <Reveal as="article" key={r.key} n={n % 3} className="rise">
        <figure className="card flex h-full flex-col p-6 text-forest">
          <div className="flex items-center justify-between gap-3"><Stars n={r.stars} />{r.sample && <span className="rounded-full bg-forest/10 px-3 py-0.5 text-sm font-semibold">{c.sample}</span>}</div>
          <blockquote className="mt-4 whitespace-pre-line break-words text-lg leading-snug">{r.body}</blockquote>
          <figcaption className="mt-auto pt-5 text-[0.9375rem] text-moss"><span className="font-semibold text-forest">{r.name}</span>{r.product && <> {c.on} <Link href={`/shop/${r.product.slug}`} className="underline underline-offset-4">{r.product.name}</Link></>}</figcaption>
        </figure>
      </Reveal>
    ))}</div>
  );
}

/** Under a product. Real reviews only, or the labelled examples while there are none. */
export async function ProductReviews({ slug }: { slug: string }) {
  const real = (await getReviews()).filter((r) => r.slug === slug), samples = SAMPLE_REVIEWS.filter((r) => r.slug === slug);
  const average = real.reduce((n, r) => n + r.stars, 0) / (real.length || 1);
  return (
    <div>
      <Reveal as="h2" className="heading"><Letters text={c.title} /></Reveal>
      {real.length ? <p className="mt-3 flex flex-wrap items-center gap-3 text-lg text-moss"><Stars n={average} /><span>{average.toFixed(1)} {c.from} {real.length} {real.length === 1 ? c.one : c.many}</span></p>
        : <p className="mt-3 max-w-2xl text-lg text-moss">{c.none} {samples.length > 0 && c.samples}</p>}
      <Cards cards={real.length ? real.slice(0, 9).map((r) => ({ key: String(r.id), name: r.name, stars: r.stars, body: r.body, sample: false })) : samples.map((r) => ({ ...r, key: r.name, sample: true }))} />
    </div>
  );
}

/** On the home page: the newest real reviews, whatever their stars. */
export async function HomeReviews({ items }: { items: Item[] }) {
  const real = await getReviews(), named = (slug: string) => { const i = items.find((x) => x.slug === slug); return i && { slug, name: i.shortName }; };
  const cards: Card[] = real.length >= 3 ? real.slice(0, 6).map((r) => ({ key: String(r.id), name: r.name, stars: r.stars, body: r.body, sample: false, product: named(r.slug) }))
    : ["mango", "apple", "kiwi"].flatMap((slug) => SAMPLE_REVIEWS.filter((r) => r.slug === slug).slice(0, 1)).map((r) => ({ ...r, key: r.slug, sample: true, product: named(r.slug) }));
  return <><Reveal as="h2" className="heading text-center"><Letters text={c.homeTitle} /></Reveal><Reveal className="rise mt-3 text-center text-lg text-moss">{cards[0]?.sample ? c.samples : c.homeText}</Reveal><Cards cards={cards} /></>;
}
