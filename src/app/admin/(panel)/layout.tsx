import { Suspense } from "react";
import { Nav } from "@/components/admin/nav";

/** Only the frame. Each page asks `adminPage()` for the database, and that is where the door is. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[14.5rem_1fr]">
      <Nav />
      <main id="main" className="min-w-0 px-4 pb-20 pt-6 sm:px-8 lg:pt-10"><div className="mx-auto max-w-6xl"><Suspense fallback={<p role="status" className="py-20 text-center text-moss">Loading…</p>}>{children}</Suspense></div></main>
    </div>
  );
}
