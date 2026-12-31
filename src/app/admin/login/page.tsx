import Link from "next/link";
import { AdminLogin } from "@/components/admin/login";
import { Logo } from "@/components/ui";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-[#0e2f22] px-4 py-10 text-cream">
      <div className="w-full max-w-md"><div className="mb-6 flex justify-center"><Logo /></div><AdminLogin /><p className="mt-6 text-center"><Link href="/" className="text-mint underline underline-offset-4">Back to the shop</Link></p></div>
    </main>
  );
}
