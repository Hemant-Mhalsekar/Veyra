import { getCatalogue } from "@/lib/catalogue";
import { Footer } from "./footer";
import { Header } from "./header";
import { BottomBar } from "./phone/bottom-bar";
import { SmoothScroll } from "./smooth-scroll";

/** Header, footer and the phone bar around every shop page. */
export async function ShopFrame({ children }: { children: React.ReactNode }) {
  const catalogue = await getCatalogue(), items = catalogue.map(({ slug, name, tagline, label, image, model, price, kind }) => ({ slug, name, tagline, label, image, model, price, kind }));
  return (
    <>
      <SmoothScroll />
      <Header items={items} />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
      <BottomBar items={catalogue} />
    </>
  );
}
