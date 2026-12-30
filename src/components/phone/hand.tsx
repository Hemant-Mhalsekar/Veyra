/** A small moving hand that shows what a finger can do here. It leaves after the first try. */
export function Hand({ move, text, high = false }: { move: "swipe" | "rub"; text: string; high?: boolean }) {
  return (
    <div className="hand" data-move={move} style={high ? { top: "10%" } : undefined} aria-hidden>
      <svg width="44" height="44" viewBox="0 0 24 24" fill="#fffaf0" stroke="#052c1f" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11.5V4.7a1.7 1.7 0 0 1 3.4 0v5.1l4.9 1c1.5.3 2.4 1.6 2.1 3.1l-.8 4.3a3.6 3.6 0 0 1-3.5 2.9h-2.8c-1.1 0-2.1-.5-2.8-1.3l-4-5c-1.1-1.5.8-3.300 2.200-2.200L9 14" /></svg>
      <span>{text}</span>
    </div>
  );
}
