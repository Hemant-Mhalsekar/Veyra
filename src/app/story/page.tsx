import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Count } from "@/components/count";
import { Drift } from "@/components/drift";
import { Liquid } from "@/components/liquid";
import { PouchStage } from "@/components/pouch-stage";
import { Reveal } from "@/components/reveal";
import { Tilt } from "@/components/tilt";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export const metadata: Metadata = { title: "Our Story", description: copy.story.text };

export default function OurStory() {
  const s = copy.story;
  return (
    <>
      <section className="light wet pb-32 pt-12">
        <Liquid colours={["mango", "kiwi", "apple", "pineapple"]} pool="forest" />
        <Drift items={[["fruit-apple", "44%", "76%", 120, 130, true], ["fruit-pineapple-slice", "92%", "10%", 120, 90]]} /><div className="wrap grid items-center gap-10 lg:grid-cols-2">
        <div>
          <Reveal as="h1" className="display"><Letters text={s.title} /></Reveal>
          <Reveal n={3} className="rise mt-6 max-w-lg text-lg text-moss">{s.text}</Reveal>
          <Reveal n={5} className="rise mt-8 flex flex-wrap gap-3"><a href="#how" className="btn">{s.seeHow}</a><Link href="/shop" className="btn btn-line">{s.shop}</Link></Reveal>
        </div>
        <PouchStage flavour="mixed" name="Mixed Fruits" />
      </div></section>

      <section id="how" className="dark wet scroll-mt-16 pb-40 pt-24">
        <Liquid colours={["kiwi", "mixed", "pineapple"]} pool="cream" />
        <Drift items={[["fruit-kiwi-half", "93%", "6%", 130, 170, true], ["dried-kiwi-chip", "46%", "82%", 90, 120]]} /><div className="wrap grid items-center gap-12 lg:grid-cols-2">
        <Reveal className="rise"><Image src="/img/kiwi-macro.webp" alt="Close-up of a kiwi slice, lit from behind" width={1376} height={768} sizes="(max-width: 1024px) 90vw, 620px" className="grow-in aspect-[5/4] w-full rounded-[2rem] object-cover" /></Reveal>
        <div>
          <Reveal as="h2" className="heading"><Letters text={s.science.title} tone="fresh" /></Reveal>
          <p className="mt-4 max-w-lg text-mint">{s.science.text}</p>
          <ol className="tube mt-8 grid gap-4">{s.science.steps.map((step, n) => (
            <Reveal as="li" key={step.title} n={n * 2} className="rise flex gap-5 rounded-3xl bg-forest-3 p-5"><span className="grid size-11 flex-none place-items-center rounded-full bg-gold text-lg font-bold text-forest">{n + 1}</span><div><h3 className="text-xl">{step.title}</h3><p className="mt-1 text-[0.9375rem] text-mint">{step.text}</p></div></Reveal>
          ))}</ol>
        </div>
      </div></section>

      <section className="light wet pb-40 pt-24">
        <Liquid colours={["apple", "mango", "kiwi", "pineapple"]} pool="forest" />
        <Drift items={[["fruit-mango", "48%", "3%", 130, 150], ["fruit-banana", "90%", "70%", 140, 120]]} /><div className="wrap">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><Reveal as="h2" className="heading"><Letters text={s.morph.title} /></Reveal><p className="max-w-sm text-moss">{s.morph.text}</p></div>
        <Reveal className="rise mt-10"><Image src="/img/fresh-to-dried.webp" alt="Whole apple, mango and kiwi on the left turning into dried slices and cubes on the right" width={1376} height={768} sizes="(max-width: 1280px) 95vw, 1280px" className="grow-in w-full rounded-[2rem] object-cover max-sm:aspect-[4/3] sm:aspect-[21/9]" /></Reveal>
        <dl className="mt-12 grid grid-cols-2 gap-8 lg:grid-cols-4">{s.facts.map((f) => (
          <div key={f.title} className="flex flex-col"><dt className="order-2 mt-1 font-semibold">{f.title}</dt><dd className="order-1 text-6xl font-semibold tracking-tight"><Count to={f.value} unit={f.unit} /></dd><dd className="order-3 text-[0.9375rem] text-moss">{f.text}</dd></div>
        ))}</dl>
      </div></section>

      <section className="dark wet py-24">
        <Liquid colours={["pineapple", "mango", "apple"]} />
        <Drift items={[["fruit-pineapple", "86%", "4%", 170, 160, true]]} />
        <div className="wrap">
        <Reveal as="h2" className="heading"><Letters text={s.markets.title} /></Reveal>
        <div className="mt-10 grid gap-6 md:grid-cols-2">{s.markets.cards.map((c, n) => <Reveal key={c.title} n={n} className="rise"><Tilt data-juice={n ? "mango" : "pineapple"} className="h-full rounded-[2rem] bg-forest-3 p-8"><h3 className="text-3xl text-gold">{c.title}</h3><p className="mt-3 text-mint">{c.text}</p></Tilt></Reveal>)}</div>
        <Link href="/shop" className="btn mt-10">{s.shop}</Link>
      </div></section>
    </>
  );
}
