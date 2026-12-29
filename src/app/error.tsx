"use client";
import Image from "next/image";
import { useEffect } from "react";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export default function Problem({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="light grid min-h-[75svh] place-items-center py-16 text-center"><div className="wrap">
      <span className="lonely grid justify-items-center"><Image src="/img/slice-kiwi.webp" alt="" width={320} height={318} sizes="180px" /></span>
      <Reveal as="h1" className="heading mt-8"><Letters text={copy.problem.title} /></Reveal>
      <p className="mt-4 text-lg text-moss">{copy.problem.text}</p><button type="button" onClick={reset} className="btn mt-8">{copy.problem.again}</button>
    </div></div>
  );
}
