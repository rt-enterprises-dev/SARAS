// Shared admin form controls and layout primitives (server components).
import Link from "next/link";
import type { ReactNode } from "react";
import type { AdminField } from "@/lib/admin/entities";

export function Flash({ error, saved, deleted, notice }: { error?: string; saved?: string; deleted?: string; notice?: string }) {
  if (!error && !saved && !deleted && !notice) return null;
  const tone = error ? "border-[#c92a2a]/30 bg-[#fdf2f2] text-[#9b1c1c]" : "border-[#1d8a4e]/30 bg-[#f2fbf6] text-[#1a7a45]";
  return (
    <div className={`mb-5 rounded-[12px] border px-4 py-3 text-[13px] font-medium ${tone}`}>
      {error || notice || (deleted ? "Record deleted." : "Changes saved.")}
    </div>
  );
}

export function AdminCard({ title, description, action, children }: { title?: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[16px] border border-black/[0.08] bg-white p-5">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#16181d]">{title}</h2>}
            {description && <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-[#6e7178]">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, href, hint }: { label: string; value: number | string; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-[#6e7178]">{label}</p>
      <p className="mt-1.5 font-display text-[1.7rem] font-semibold leading-none tracking-[-0.03em] text-[#16181d] tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-[11.5px] text-[#6e7178]">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-[14px] border border-black/[0.08] bg-white p-4 transition-colors hover:border-[#1f3a93]/40 hover:bg-[#fbfbfa]">
      {body}
    </Link>
  ) : (
    <div className="rounded-[14px] border border-black/[0.08] bg-white p-4">{body}</div>
  );
}

const inputBase =
  "w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13.5px] text-[#16181d] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white";

export function FieldInput({ field, value }: { field: AdminField; value: unknown }) {
  const name = `field__${field.name}`;
  const id = `field-${field.name}`;
  const label = (
    <label htmlFor={id} className="block text-[12.5px] font-medium text-[#424245]">
      {field.label}
      {field.required && <span className="ml-1 text-[#c92a2a]">*</span>}
    </label>
  );

  if (field.type === "boolean") {
    return (
      <div className="flex items-start gap-2.5 py-1">
        <input id={id} name={name} type="checkbox" defaultChecked={Boolean(value)} className="mt-0.5 h-4 w-4 accent-[#1f3a93]" />
        <div>
          <label htmlFor={id} className="text-[13px] font-medium text-[#16181d]">
            {field.label}
          </label>
        </div>
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div>
        {label}
        <select id={id} name={name} defaultValue={(value as string) ?? ""} className={`${inputBase} mt-1`}>
          <option value="">—</option>
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {field.help && <p className="mt-1 text-[11.5px] text-[#6e7178]">{field.help}</p>}
      </div>
    );
  }

  if (field.type === "textarea" || field.type === "richtext") {
    return (
      <div className="md:col-span-2">
        {label}
        <textarea
          id={id}
          name={name}
          rows={field.type === "richtext" ? 8 : 3}
          defaultValue={(value as string) ?? ""}
          className={`${inputBase} mt-1 font-${field.type === "richtext" ? "mono text-[12.5px]" : "normal"}`}
        />
        {field.help && <p className="mt-1 text-[11.5px] text-[#6e7178]">{field.help}</p>}
        {field.type === "richtext" && <p className="mt-1 text-[11px] text-[#6e7178]">Basic HTML is allowed (p, h3, ul, li, strong, a).</p>}
      </div>
    );
  }

  if (field.type === "json") {
    const text = value === null || value === undefined ? "" : JSON.stringify(value, null, 2);
    return (
      <div className="md:col-span-2">
        {label}
        <textarea id={id} name={name} rows={10} defaultValue={text} spellCheck={false} className={`${inputBase} mt-1 font-mono text-[12px]`} />
        {field.help && <p className="mt-1 text-[11.5px] text-[#6e7178]">{field.help}</p>}
      </div>
    );
  }

  if (field.type === "list") {
    const text = Array.isArray(value) ? (value as string[]).join(", ") : (value as string) ?? "";
    return (
      <div>
        {label}
        <input id={id} name={name} type="text" defaultValue={text} className={`${inputBase} mt-1`} />
        {field.help && <p className="mt-1 text-[11.5px] text-[#6e7178]">{field.help}</p>}
      </div>
    );
  }

  return (
    <div>
      {label}
      <input
        id={id}
        name={name}
        type={field.type === "number" ? "number" : "text"}
        defaultValue={value === null || value === undefined ? "" : String(value)}
        readOnly={field.readOnly}
        className={`${inputBase} mt-1 ${field.readOnly ? "opacity-60" : ""}`}
      />
      {field.help && <p className="mt-1 text-[11.5px] text-[#6e7178]">{field.help}</p>}
    </div>
  );
}
