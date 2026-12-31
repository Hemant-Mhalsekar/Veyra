import Link from "next/link";
export default function Missing() {
  return <div className="py-20 text-center"><h1 className="text-3xl">Nothing here.</h1><Link href="/admin/orders" className="btn mt-6">All orders</Link></div>;
}
