import { copy } from "@/content/en";
import type { Field } from "@/lib/order";

/** One labelled field with its error, for checkout and the profile. */
export function FieldInput({ field, error, prefix, value, scope = "f" }: { field: Field; error?: string; prefix?: string; value?: string; scope?: string }) {
  const id = `${scope}-${field.name}`;
  return (
    <div className={field.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="text-sm font-semibold">{field.label}{field.optional && <span className="font-normal text-moss"> ({copy.checkout.optional})</span>}</label>
      <div className="relative mt-1.5">
        {prefix && <span className="absolute inset-y-0 left-4 grid place-items-center text-moss">{prefix}</span>}
        <input id={id} name={field.name} defaultValue={value} autoComplete={field.autoComplete} inputMode={field.inputMode} maxLength={120} required={!field.optional} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} className={`field-light ${prefix ? "pl-16" : ""}`} />
      </div>
      {error && <p id={`${id}-e`} className="swap mt-1 text-sm font-semibold text-[#9c2f1b]">{error}</p>}
    </div>
  );
}
