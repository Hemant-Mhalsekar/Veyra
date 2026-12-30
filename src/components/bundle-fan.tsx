import Image from "next/image";

const ORDER = ["apple", "kiwi", "mango", "pineapple", "banana"];

/** A bundle as five separate, full-quality pouches. They fan out when you point at the card, and each one hops. */
export function BundleFan({ sizes = "(max-width: 767px) 40vw, 240px", className = "" }: { sizes?: string; className?: string }) {
  return (
    <div className={`bundle-fan ${className}`} aria-hidden>
      {ORDER.map((f, i) => <Image key={f} src={`/img/pouch-${f}.webp`} alt="" width={800} height={960} sizes={sizes} style={{ "--d": i - 2, "--a": Math.abs(i - 2), "--n": i } as React.CSSProperties} />)}
    </div>
  );
}
