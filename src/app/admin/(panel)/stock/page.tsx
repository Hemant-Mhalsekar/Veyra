import Image from "next/image";
import { countStock, newBatch } from "@/app/admin/actions";
import { ActForm } from "@/components/admin/form";
import { date, Field, Panel, Title, when } from "@/components/admin/parts";
import { LOW, readMovements, readStock, SOON_DAYS } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { MARKET_CODES, MARKETS } from "@/lib/markets";

export const metadata = { title: "Stock" };
const REASONS = { sold: "Sold", received: "Came in", returned: "Came back", damaged: "Damaged", expired: "Expired", correction: "Counted again" };

export default async function Stock() {
  const db = await adminPage(), stock = await readStock(db), moves = await readMovements(db);
  return (
    <>
      <Title>Stock</Title>
      <p className="-mt-3 mb-6 text-moss">The batch that expires first is always sold first. Bundles use the pouches inside them, so they have no stock of their own.</p>
      <div className="grid gap-5">
        <Panel title="New delivery"><ActForm action={newBatch} button="Add to the shelf" clear>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Product"><select name="variantId" required className="field-light">{stock.map((s) => <option key={s.variantId} value={s.variantId}>{s.name.replace("Freeze-Dried ", "")} {s.label}</option>)}</select></Field>
            <Field label="Where"><select name="market" className="field-light">{MARKET_CODES.map((m) => <option key={m} value={m}>{MARKETS[m].name}</option>)}</select></Field>
            <Field label="Batch name"><input name="lot" required maxLength={30} placeholder="KWI-C" className="field-light" /></Field><Field label="Expires on"><input name="expiresOn" type="date" required className="field-light" /></Field><Field label="How many"><input name="quantity" type="number" min={1} max={100000} required className="field-light" /></Field>
          </div></ActForm></Panel>
        <div className="grid gap-3">{stock.map((s) => (
          <Panel key={s.variantId} className="p-0!"><details className="group">
            <summary className="flex list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 sm:p-5 [&::-webkit-details-marker]:hidden"><Image src={s.image} alt="" width={120} height={144} sizes="48px" className="size-12 object-contain" /><span className="min-w-0 flex-1 basis-40"><strong className="block">{s.name}</strong><span className="text-sm text-moss">{s.label}</span></span>
              {MARKET_CODES.map((m) => <span key={m} className="w-20 sm:text-right"><span className={`block text-lg font-bold tabular-nums ${s.good[m] <= LOW ? "text-[#9c2f1b]" : ""}`}>{s.good[m]}</span><span className="text-sm text-moss">{MARKETS[m].name}</span></span>)}<span className="btn btn-line min-h-10! px-4! text-sm! group-open:hidden">Open</span></summary>
            <div className="grid gap-6 border-t border-forest/12 p-4 sm:p-6 lg:grid-cols-2">
              {s.batches.length ? <ul className="grid content-start gap-2">{s.batches.map((b) => <li key={b.id} className="flex justify-between gap-3"><span><strong>{b.lot}</strong> <span className="text-moss">{b.warehouse}</span><span className={`block text-sm ${b.expired || (b.days <= SOON_DAYS && b.onHand) ? "font-semibold text-[#9c2f1b]" : "text-moss"}`}>{b.expired ? "Expired" : "Expires"} {date(b.expiresOn)}</span></span><strong className="tabular-nums">{b.onHand}</strong></li>)}</ul> : <p className="text-moss">No batches yet.</p>}
              {s.batches.length > 0 && <ActForm action={countStock} button="Update stock" clear line>
                <div className="grid grid-cols-2 gap-4"><Field label="Batch" className="col-span-2"><select name="batchId" className="field-light">{s.batches.map((b) => <option key={b.id} value={b.id}>{b.lot}, {b.warehouse} ({b.onHand})</option>)}</select></Field>
                  <Field label="Change"><select name="direction" className="field-light"><option value="take">Take away</option><option value="add">Add</option></select></Field><Field label="How many"><input name="quantity" type="number" min={1} max={100000} required className="field-light" /></Field>
                  <Field label="Why"><select name="reason" className="field-light" defaultValue="correction">{(["correction", "damaged", "expired", "returned", "received"] as const).map((r) => <option key={r} value={r}>{REASONS[r]}</option>)}</select></Field><Field label="Note (optional)"><input name="why" maxLength={120} className="field-light" /></Field></div></ActForm>}
            </div></details></Panel>))}</div>
        <Panel title="Latest changes"><ul className="grid gap-2 text-sm">{moves.map((m) => <li key={m.id} className="flex justify-between gap-4 border-b border-forest/8 pb-2"><span><strong className="inline-block w-12 tabular-nums">{m.change > 0 ? "+" : ""}{m.change}</strong>{m.name.replace("Freeze-Dried ", "")} {m.label}, {m.lot}<span className="block pl-12 text-moss">{REASONS[m.reason]}{m.note ? `: ${m.note}` : ""}</span></span><span className="whitespace-nowrap text-moss">{when(m.at)}</span></li>)}</ul></Panel>
      </div>
    </>
  );
}
