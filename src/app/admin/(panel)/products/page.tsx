import Image from "next/image";
import { editProduct } from "@/app/admin/actions";
import { ActForm } from "@/components/admin/form";
import { Field, Panel, Title } from "@/components/admin/parts";
import { readProducts } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { formatMoney, moneyInput } from "@/lib/markets";

export const metadata = { title: "Products" };

export default async function Products() {
  const products = await readProducts(await adminPage());
  return (
    <>
      <Title>Products</Title>
      <p className="-mt-3 mb-6 text-moss">Open a product to change its price or words. Changes show in the shop straight away. Orders that were already placed keep their old price.</p>
      <div className="grid gap-3">{products.map((p) => (
        <Panel key={p.id} className="p-0!">
          <details className="group">
            <summary className="flex list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 sm:p-5 [&::-webkit-details-marker]:hidden"><Image src={p.image} alt="" width={120} height={144} sizes="56px" className={`size-14 object-contain ${p.active ? "" : "opacity-40 grayscale"}`} />
              <span className="min-w-0 flex-1 basis-40"><strong className="block">{p.name}</strong><span className="text-sm text-moss">{p.label}{p.active ? "" : " · Hidden"}</span></span>
              <span className="tabular-nums sm:text-right"><span className="block font-semibold">{formatMoney(p.price.kw, "kw")}</span><span className="text-sm text-moss">{p.left.kw} left</span></span><span className="tabular-nums sm:w-20 sm:text-right"><span className="block font-semibold">{formatMoney(p.price.in, "in")}</span><span className="text-sm text-moss">{p.left.in} left</span></span>
              <span className="btn btn-line min-h-10! px-4! text-sm! group-open:hidden">Edit</span></summary>
            <ActForm action={editProduct} button="Save" className="grid gap-4 border-t border-forest/12 p-4 sm:p-6">
              <input type="hidden" name="id" value={p.id} />
              <div className="grid gap-4 sm:grid-cols-2"><Field label="Price in Kuwait (KWD)" hint="Three decimals, like 2.250"><input name="kw" required inputMode="decimal" defaultValue={moneyInput(p.price.kw, "kw")} className="field-light tabular-nums" /></Field><Field label="Price in India (₹)"><input name="in" required inputMode="decimal" defaultValue={moneyInput(p.price.in, "in")} className="field-light tabular-nums" /></Field>
                <Field label="Name"><input name="name" required maxLength={80} defaultValue={p.name} className="field-light" /></Field><Field label="Short name"><input name="shortName" required maxLength={30} defaultValue={p.shortName} className="field-light" /></Field></div>
              <Field label="Tagline"><input name="tagline" required maxLength={90} defaultValue={p.tagline} className="field-light" /></Field>
              <Field label="Description"><textarea name="description" required maxLength={400} rows={3} defaultValue={p.description} className="field-light" /></Field>
              <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="active" defaultChecked={p.active} className="size-5 accent-[#0e2f22]" />Show in the shop</label>
            </ActForm>
          </details>
        </Panel>))}</div>
    </>
  );
}
