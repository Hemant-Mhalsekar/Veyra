import { copy } from "@/content/en";
import { Icon } from "./ui";

export function Faq({ limit }: { limit?: number }) {
  return copy.faq.slice(0, limit).map((f) => (
    <details key={f.q} name="faq" className="faq"><summary>{f.q}<Icon name="plus" /></summary><p className="max-w-prose pb-5 text-moss">{f.a}</p></details>
  ));
}
