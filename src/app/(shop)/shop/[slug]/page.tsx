import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { BundleStage } from "@/components/bundle-stage";
import { BuyBox } from "@/components/buy-box";
import { FloatingSlices } from "@/components/floating-slices";
import { Edge } from "@/components/edge";
import { Liquid } from "@/components/liquid";
import { ProductReviews } from "@/components/reviews";
import { PouchStage } from "@/components/pouch-stage";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { Letters, Price } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue, getItem } from "@/lib/catalogue";
import { fruitsIn } from "@/lib/fruit";
import type { Flavour } from "@/three/kit";

export async function generateStaticParams() {
  return (await getCatalogue()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const item = await getItem((await params).slug);
  return item ? { title: item.name, description: item.description, openGraph: { images: [item.image] } } : {};
}

/** The cream page appears the moment a pouch is clicked, and the product follows. */
export default function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  return <Suspense fallback={<div className="light min-h-svh" />}><Product params={params} /></Suspense>;
}

async function Product({ params }: Pick<PageProps<"/shop/[slug]">, "params">) {
  const { slug } = await params, items = await getCatalogue(), item = items.find((i) => i.slug === slug);
  if (!item) notFound();
  const p = copy.product, bundle = item.kind === "bundle", flavours = items.filter((i) => i.model);
  const facts = [[bundle ? p.inside : p.ingredients, item.ingredients], [p.weight, bundle ? item.label : `${item.weightG} g`], [p.sugar, "0 g"]];
  const others = items.filter((i) => i.slug !== slug && (i.kind === "bundle" || !bundle ? true : i.model)).slice(0, 3);
  return (
    <>
      <div className="light wet pb-36 pt-8">
        <Liquid />
        <FloatingSlices key={slug} fruits={fruitsIn(item.model)} />
        <Edge colour="var(--color-forest)" />
        <div className="wrap grid items-center gap-10 lg:grid-cols-2">
        <div className="relative">
          <div aria-hidden className="absolute inset-[8%] rounded-full opacity-35 blur-3xl" style={{ background: bundle ? "#d4c26a" : item.colour }} />
          <ViewTransition name={`pouch-${slug}`} share="morph" default="none"><div className="relative">{item.model
            ? <PouchStage key={slug} flavour={item.model as Flavour} name={item.name} />
            : bundle ? <BundleStage names={Object.fromEntries(flavours.map((f) => [f.model, f.shortName]))} />
            : <div className="grid min-h-[26rem] place-items-center py-8 lg:min-h-[38rem]"><Image src={item.image} alt={item.name} width={800} height={960} priority sizes="(max-width: 1024px) 80vw, 480px" className="bob max-h-[34rem] w-auto max-w-full rounded-3xl object-contain" /></div>}</div></ViewTransition>
        </div>
        <div className="relative">
          <p className="eyebrow text-moss">{item.label} · {item.tagline}</p>
          <Reveal as="h1" className="heading mt-2"><Letters key={slug} text={item.name} /></Reveal>
          <p className="mt-5 flex items-baseline gap-3 font-display text-3xl"><Price amounts={item.price} />
            {item.separately && <s className="font-sans text-lg text-moss"><span className="sr-only">Bought one by one: </span><Price amounts={item.separately} /></s>}</p>
          <p className="mt-5 max-w-md text-lg text-moss">{item.description}</p>
          <div className="mt-7"><BuyBox key={slug} item={item} /></div>
          {item.model && (
            <nav aria-label="Other flavours" className="-ml-2 mt-6 flex">
              {flavours.map((f) => (
                <Link key={f.slug} href={`/shop/${f.slug}`} aria-label={f.shortName} aria-current={f.slug === slug ? "page" : undefined} className="group grid size-11 place-items-center">
                  <span className="size-6 rounded-full ring-offset-3 ring-offset-cream transition-[scale] duration-500 ease-spring group-hover:scale-125 group-aria-[current=page]:ring-2 group-aria-[current=page]:ring-forest" style={{ background: f.colour }} />
                </Link>
              ))}
            </nav>
          )}
          <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-forest/20 pt-6">
            {facts.map(([k, v]) => <div key={k}><dt className="text-sm text-moss">{k}</dt><dd className="mt-0.5 font-semibold leading-snug">{v}</dd></div>)}
          </dl>
        </div>
      </div></div>
      <section className="wet relative bg-sand py-24"><Liquid /><div className="wrap"><ProductReviews slug={slug} /></div></section>
      <section className="dark wet py-20"><FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} /><Liquid /><div className="wrap">
        <Reveal as="h2" className="heading mb-10"><Letters text={p.also} /></Reveal>
        <div className="grid gap-8 text-forest sm:grid-cols-2 lg:grid-cols-3">{others.map((o, n) => <ProductCard key={o.slug} item={o} n={n} />)}</div>
      </div></section>
    </>
  );
}
