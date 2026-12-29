import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { FruitRain } from "@/components/fruit-rain";
import { Liquid } from "@/components/liquid";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export default function NotFound() {
  return (
    <div className="light wet grid min-h-[82svh] place-items-center pb-36 pt-16 text-center"><Liquid colours={["apple", "pineapple", "kiwi", "mango"]} pool="forest" /><FruitRain /><div className="wrap">
      <div className="mb-8 flex justify-center gap-4">{["mango-chunk", "kiwi-chip", "apple-dice"].map((p, n) => <Image key={p} src={`/img/dried-${p}.webp`} alt="" width={90} height={90} className="bob" style={{ "--n": n } as React.CSSProperties} />)}</div>
      <Reveal as="h1" className="heading"><Letters text={copy.notFound.title} /></Reveal>
      <p className="mt-4 text-lg text-moss">{copy.notFound.text}</p><Link href="/shop" className="btn mt-8">{copy.notFound.cta}</Link>
    </div></div>
  );
}
