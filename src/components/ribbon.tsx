/* eslint-disable @next/next/no-img-element -- small decorative cutouts, already the right size */
const WORDS = ["mango", "crunch", "kiwi", "nothing added", "apple", "crackle", "pineapple", "pure fruit", "banana", "snap"];
const ICONS = ["slice-mango", "slice-kiwi", "slice-apple", "slice-pineapple", "slice-banana"];

export function Ribbon() {
  return (
    <div className="ribbon" aria-hidden><div>
      {[0, 1].map((copy) => <span key={copy}>{WORDS.map((w, i) => <span key={w}>{w}<img src={`/img/${ICONS[i % ICONS.length]}.webp`} alt="" loading="lazy" /></span>)}</span>)}
    </div></div>
  );
}
