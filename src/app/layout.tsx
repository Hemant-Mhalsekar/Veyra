import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { BottomBar } from "@/components/phone/bottom-bar";
import { Header } from "@/components/header";
import { KeepSettings } from "@/components/keep-settings";
import { SmoothScroll } from "@/components/smooth-scroll";
import { PathWatcher } from "@/components/use-path";
import { getCatalogue } from "@/lib/catalogue";
import { DEFAULT_MARKET, MARKET_COOKIE, MARKET_CODES } from "@/lib/markets";
import "./globals.css";

const alata = localFont({ src: "../fonts/alata-latin-400-normal.woff2", variable: "--font-alata", weight: "400" });
const instrument = localFont({ src: "../fonts/instrument-sans-latin-wght-normal.woff2", variable: "--font-instrument", weight: "400 700" });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Veyra: real freeze-dried fruit", template: "%s · Veyra" },
  description: "Crisp freeze-dried mango, apple, kiwi, pineapple and banana for Kuwait and India. No added sugar, no preservatives.",
  openGraph: { siteName: "Veyra", type: "website", images: ["/img/share.jpg"] },
};
export const viewport: Viewport = { themeColor: "#0e2f22", viewportFit: "cover" };

// Runs before anything is painted, so the right currency and the right motion setting are there from the first frame.
const early = `(function(d){var m=(document.cookie.match(/(?:^|; )${MARKET_COOKIE}=(${MARKET_CODES.join("|")})(?:;|$)/)||[])[1];if(m)d.dataset.market=m;if(!matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.replace("flat","motion")})(document.documentElement)`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const catalogue = await getCatalogue(), items = catalogue.map(({ slug, name, tagline, label, image, model, price, kind }) => ({ slug, name, tagline, label, image, model, price, kind }));
  return (
    <html lang="en" data-market={DEFAULT_MARKET} className={`flat ${alata.variable} ${instrument.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: early }} /></head>
      <body className="flex min-h-svh flex-col">
        <a href="#main" className="btn fixed left-4 top-2 z-100 -translate-y-24 focus:translate-y-0">Skip to content</a>
        <Suspense fallback={null}><PathWatcher /></Suspense>
        <KeepSettings />
        <SmoothScroll />
        <Header items={items} />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <BottomBar items={catalogue} />
      </body>
    </html>
  );
}
