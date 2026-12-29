import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Edge } from "@/components/edge";
import { FloatingSlices } from "@/components/floating-slices";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { policies, type PolicyName } from "@/content/en";

const known = (slug: string): slug is PolicyName => Object.hasOwn(policies, slug);
export const generateStaticParams = () => Object.keys(policies).map((slug) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return known(slug) ? { title: policies[slug].title, description: policies[slug].intro } : {};
}

export default function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  return <Suspense fallback={<div className="light min-h-svh" />}><Policy params={params} /></Suspense>;
}
async function Policy({ params }: Pick<PageProps<"/policies/[slug]">, "params">) {
  const { slug } = await params;
  if (!known(slug)) notFound();
  const p = policies[slug];
  return (
    <div className="light wet min-h-[80svh] pb-40 pt-14">
      <FloatingSlices fruits={["kiwi", "apple", "mango", "pineapple", "banana"]} perScreen={5} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap grid items-start gap-10 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Policies" className="flex flex-wrap gap-2 lg:sticky lg:top-24 lg:flex-col">
          {Object.entries(policies).map(([s, x]) => <Link key={s} href={`/policies/${s}`} aria-current={s === slug ? "page" : undefined} className="btn btn-line aria-[current=page]:bg-forest aria-[current=page]:text-cream lg:justify-start">{x.title}</Link>)}
        </nav>
        <div className="max-w-2xl">
          <Reveal as="h1" className="heading"><Letters key={slug} text={p.title} /></Reveal>
          <p className="mt-3 text-lg text-moss">{p.intro}</p>
          <div className="mt-9 grid gap-4">{p.sections.map((s, n) => <Reveal key={slug + s.title} n={n} className="rise"><section className="card p-6 sm:p-8"><h2 className="text-2xl">{s.title}</h2><p className="mt-2 text-moss">{s.text}</p></section></Reveal>)}</div>
          <p className="mt-6 text-sm text-moss">Sample text for a portfolio project.</p>
        </div>
      </div>
    </div>
  );
}
