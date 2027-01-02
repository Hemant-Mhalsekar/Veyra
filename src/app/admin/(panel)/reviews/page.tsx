import Link from "next/link";
import { deleteReview, setReview } from "@/app/admin/actions";
import { ActButton } from "@/components/admin/form";
import { Nothing, Panel, Title, when } from "@/components/admin/parts";
import { Stars } from "@/components/reviews";
import { readReviews } from "@/db/reviews";
import { adminPage } from "@/lib/admin";

export const metadata = { title: "Reviews" };
const STATE = { waiting: "Waiting for you", shown: "In the shop", hidden: "Hidden" };

export default async function Reviews() {
  const list = await readReviews(await adminPage());
  return (
    <>
      <Title>Reviews</Title>
      <p className="-mt-3 mb-6 max-w-3xl text-moss">Customers can review what was delivered to them. A review appears in the shop after you press Show. Hide spam and insults, but leave honest criticism up: people trust a shop more when not everything is perfect.</p>
      <div className="grid gap-3">{list.length ? list.map((r) => (
        <Panel key={r.id} className={r.status === "waiting" ? "ring-2 ring-gold" : r.status === "hidden" ? "opacity-70" : ""}>
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex flex-wrap items-center gap-3"><Stars n={r.stars} /><strong>{r.product}</strong></span><span className="text-sm text-moss">{STATE[r.status]} · {when(r.at)}</span></div>
          <p className="mt-3 whitespace-pre-line break-words">{r.body}</p><p className="mt-2 text-sm text-moss">{r.name} · <Link href={`/admin/orders/${r.number}`} className="underline underline-offset-4">{r.number}</Link></p>
          <div className="mt-4 flex flex-wrap items-start gap-2">{r.status !== "shown" && <ActButton small action={setReview} fields={{ id: r.id, status: "shown" }} button="Show in the shop" />}{r.status !== "hidden" && <ActButton small action={setReview} fields={{ id: r.id, status: "hidden" }} button="Hide" />}<ActButton small danger action={deleteReview} fields={{ id: r.id }} button="Delete" sure="This deletes the review for good. The customer could then write a new one." yes="Yes, delete it" /></div>
        </Panel>)) : <Panel><Nothing>No reviews from customers yet. Until then the shop shows samples, marked as samples.</Nothing></Panel>}</div>
    </>
  );
}
