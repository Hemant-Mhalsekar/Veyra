/* eslint-disable @next/next/no-img-element -- small decorative cutouts, already the right size */
/** Fruit floating at the edges of a section. It moves at its own speed while you scroll, and spins when touched. */
export type Floating = [image: string, left: string, top: string, width: number, speed: number, phone?: boolean];

export function Drift({ items }: { items: Floating[] }) {
  return (
    <div className="drift" aria-hidden>
      {items.map(([image, left, top, width, speed, phone], n) => (
        <span key={image + left} className={phone ? "" : "max-lg:hidden"} style={{ left, top, "--s": `${speed}px`, "--w": `${width}px`, "--n": n } as React.CSSProperties}>
          
          <img src={`/img/${image}.webp`} alt="" loading="lazy" />
        </span>
      ))}
    </div>
  );
}

const WORDS = ["mango", "crunch", "kiwi", "nothing added", "apple", "crackle", "pineapple", "pure fruit", "banana", "snap"];
const ICONS = ["fruit-mango", "fruit-kiwi-half", "fruit-apple", "fruit-pineapple-slice", "fruit-banana"];

/** Two ribbons that run past each other. */
export function Ribbons() {
  return (
    <div className="ribbons" aria-hidden>
      {[0, 1].map((row) => (
        <div key={row} className="ribbon"><div>
          {[0, 1].map((copy) => <span key={copy}>{WORDS.map((w, i) => (
            <span key={w}>{w}<img src={`/img/${ICONS[(i + row) % ICONS.length]}.webp`} alt="" loading="lazy" /></span>
          ))}</span>)}
        </div></div>
      ))}
    </div>
  );
}
