import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Count } from "@/components/count";
import { Drift, type Floating } from "@/components/drift";
import { Edge } from "@/components/edge";
import { Liquid } from "@/components/liquid";
import { PouchStage } from "@/components/pouch-stage";
import { Reveal } from "@/components/reveal";
import { Tilt } from "@/components/tilt";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export const metadata: Metadata = { title: "Our Story", description: copy.story.text };

const HERO: Floating[] = [
  { img: "fruit-apple", at: "L", top: 16, size: 116 },
  { img: "fruit-banana", at: "R", top: 74, size: 126, phone: true },
  { img: "fruit-pineapple-slice", at: 49, top: 14, size: 62, far: true },
];
// These start fresh and flip into their freeze-dried selves on the way up the screen.
const HOW: Floating[] = [
  { img: "fruit-kiwi-half", at: "R", top: 22, size: 112, phone: true, dry: "dried-kiwi-chip" },
  { img: "fruit-banana", at: "L", top: 80, size: 116, dry: "dried-banana-chip" },
];
const ORCHARD: Floating[] = [
  { img: "fruit-mango-slice", at: "L", top: 26, size: 112, dry: "dried-mango-chunk" },
  { img: "fruit-apple-slice", at: "R", top: 52, size: 112, phone: true, dry: "dried-apple-dice" },
  { img: "fruit-pineapple-slice", at: "L", top: 82, size: 108, dry: "dried-pineapple-chunk" },
];
const HOMES: Floating[] = [
  { img: "fruit-pineapple", at: 88, top: 20, size: 150, phone: true },
  { img: "fruit-mango", at: "L", top: 78, size: 112 },
];

export default function OurStory() {
  const s = copy.story;
  return (
    <>
      <section className="light wet pb-32 pt-12">
        <Liquid />
        <Drift items={HERO} />
        <Edge colour="var(--color-forest)" /><div className="wrap grid items-center gap-10 lg:grid-cols-2">
        <div>
          <Reveal as="h1" className="display"><Letters text={s.title} /></Reveal>
          <Reveal n={3} className="rise mt-6 max-w-lg text-lg text-moss">{s.text}</Reveal>
          <Reveal n={5} className="rise mt-8 flex flex-wrap gap-3"><a href="#how" className="btn">{s.seeHow}</a><Link href="/shop" className="btn btn-line">{s.shop}</Link></Reveal>
        </div>
        <PouchStage flavour="mixed" name="Mixed Fruits" />
      </div></section>

      <section id="how" className="dark wet scroll-mt-16 pb-40 pt-24">
        <Drift items={HOW} />
        <Edge colour="var(--color-cream)" /><div className="wrap grid items-center gap-12 lg:grid-cols-2">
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
        <Drift items={ORCHARD} />
        <Edge colour="var(--color-forest)" /><div className="wrap">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><Reveal as="h2" className="heading"><Letters text={s.morph.title} /></Reveal><p className="max-w-sm text-moss">{s.morph.text}</p></div>
        <Reveal className="rise mt-10"><Image src="/img/fresh-to-dried.webp" alt="Whole apple, mango and kiwi on the left turning into dried slices and cubes on the right" width={1376} height={768} sizes="(max-width: 1280px) 95vw, 1280px" className="grow-in w-full rounded-[2rem] object-cover max-sm:aspect-[4/3] sm:aspect-[21/9]" /></Reveal>
        <dl className="mt-12 grid grid-cols-2 gap-8 lg:grid-cols-4">{s.facts.map((f) => (
          <div key={f.title} className="flex flex-col"><dt className="order-2 mt-1 font-semibold">{f.title}</dt><dd className="order-1 text-6xl font-semibold tracking-tight"><Count to={f.value} unit={f.unit} /></dd><dd className="order-3 text-[0.9375rem] text-moss">{f.text}</dd></div>
        ))}</dl>
      </div></section>

      <section className="dark wet py-24">
        <Drift items={HOMES} />
        <div className="wrap">
        <Reveal as="h2" className="heading"><Letters text={s.markets.title} /></Reveal>
        <div className="mt-10 grid gap-6 md:grid-cols-2">{s.markets.cards.map((c, n) => <Reveal key={c.title} n={n} className="rise"><Tilt className="h-full rounded-[2rem] bg-forest-3 p-8"><h3 className="text-3xl text-gold">{c.title}</h3><p className="mt-3 text-mint">{c.text}</p></Tilt></Reveal>)}</div>
        <Link href="/shop" className="btn mt-10">{s.shop}</Link>
      </div></section>
    </>
  );
}
