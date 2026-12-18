"use client";
// Shared Super Admin UI primitives. Visual language matches the existing SARAS admin console
// (white cards, hairline borders, pill buttons, system type).
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from "react";
import { LIMITS, getAdminVersion, subscribeAdmin } from "@/lib/admin-store";

export function useAdminSync(): number {
  const [v, setV] = useState(() => getAdminVersion());
  useEffect(() => subscribeAdmin(() => setV(getAdminVersion())), []);
  return v;
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[16px] border border-black/[0.08] bg-white p-5 md:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-[#16181d]">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[1.6rem] font-semibold tracking-[-0.03em] text-[#16181d]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-[#6e7178]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[14px] border border-black/[0.07] bg-white p-4">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#6e7178]">{label}</p>
      <p className="mt-1.5 font-display text-[1.5rem] font-semibold tracking-[-0.03em] text-[#16181d] tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11.5px] text-[#86868b]">{hint}</p>}
    </div>
  );
}

const TONES: Record<string, string> = {
  green: "bg-[#1d8a4e]/10 text-[#1a7a45]",
  blue: "bg-[#1f3a93]/10 text-[#18307a]",
  amber: "bg-[#b88c3e]/14 text-[#8b6829]",
  red: "bg-[#c92a2a]/10 text-[#9b1c1c]",
  gray: "bg-black/[0.05] text-[#424245]",
};

export function Pill({ children, tone = "gray" }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-[3px] text-[11.5px] font-medium ${TONES[tone]}`}>{children}</span>;
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warn"; children: ReactNode }) {
  const map = {
    info: "border-[#1f3a93]/25 bg-[#f3f6fd] text-[#18307a]",
    error: "border-[#c92a2a]/30 bg-[#fdf2f2] text-[#9b1c1c]",
    success: "border-[#1d8a4e]/30 bg-[#f2fbf6] text-[#1a7a45]",
    warn: "border-[#b88c3e]/40 bg-[#fdf8ee] text-[#6d5423]",
  };
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-[12px] border px-4 py-3 text-[13px] leading-relaxed ${map[kind]}`}>{children}</div>;
}

export function Label({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-[12.5px] font-medium text-[#424245]">
      {children}
      {hint && <span className="ml-1.5 font-normal text-[#86868b]">{hint}</span>}
    </label>
  );
}

const inputCls = "mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2.5 text-[14px] text-[#16181d] outline-none focus:border-[#1f3a93] focus:bg-white";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const { label, hint, id, ...rest } = props;
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div>
      <Label htmlFor={fid} hint={hint}>{label}</Label>
      <input id={fid} {...rest} className={inputCls} />
    </div>
  );
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const { label, hint, id, ...rest } = props;
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div>
      <Label htmlFor={fid} hint={hint}>{label}</Label>
      <textarea id={fid} rows={4} {...rest} className={`${inputCls} leading-relaxed`} />
    </div>
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[]; hint?: string }) {
  const { label, options, hint, id, ...rest } = props;
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div>
      <Label htmlFor={fid} hint={hint}>{label}</Label>
      <select id={fid} {...rest} className={inputCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#424245]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#1f3a93]" />
      {label}
    </label>
  );
}

export function Button({
  children,
  variant = "primary",
  type = "button",
  onClick,
  disabled,
  className = "",
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "outline" | "danger";
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const cls =
    variant === "primary"
      ? "btn btn-primary"
      : variant === "outline"
        ? "btn btn-outline"
        : variant === "danger"
          ? "btn !bg-[#c92a2a]/10 !text-[#9b1c1c] hover:!bg-[#c92a2a]/18"
          : "btn btn-secondary";
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${cls} ${disabled ? "opacity-50" : ""} ${className}`}>
      {children}
    </button>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-black/[0.08] text-[11.5px] uppercase tracking-[0.06em] text-[#6e7178]">
            {head.map((h, i) => (
              <th key={i} className="px-2 py-2.5 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.06] text-[#16181d]">{children}</tbody>
      </table>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[14px] border border-dashed border-black/[0.15] bg-[#fbfbfa] px-6 py-10 text-center">
      <p className="font-display text-[1rem] font-semibold text-[#16181d]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[#6e7178]">{text}</p>
    </div>
  );
}

export function Tabs({ items, active, onChange }: { items: { id: string; label: string }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="mb-5 flex flex-wrap gap-1.5 rounded-[12px] bg-[#f5f4f0] p-1">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          aria-pressed={active === t.id}
          className={`rounded-[9px] px-3.5 py-2 text-[13px] font-medium transition-colors ${active === t.id ? "bg-white text-[#16181d] shadow-[0_1px_3px_rgba(0,0,0,0.1)]" : "text-[#424245] hover:text-[#16181d]"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Reads an uploaded image, checks its real type by signature bytes and its size, returns a data URL. */
export async function readImage(file: File, maxBytes: number): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) return { ok: false, error: "Upload a JPG, PNG or WebP image." };
  if (file.size > maxBytes) return { ok: false, error: `Image is larger than ${Math.round(maxBytes / 1024)} KB. Compress it and try again.` };
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isWebp =
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  if (!isJpeg && !isPng && !isWebp) return { ok: false, error: "The file content is not a valid image." };
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read the file."));
    r.readAsDataURL(file);
  });
  if (typeof Image !== "undefined") {
    const dimOk = await new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0 && img.naturalWidth <= 8000 && img.naturalHeight <= 8000);
      img.onerror = () => resolve(false);
      img.src = dataUrl;
    });
    if (!dimOk) return { ok: false, error: "Image could not be decoded or exceeds 8000 × 8000 px." };
  }
  return { ok: true, dataUrl };
}

export function ImageField({
  label,
  value,
  onChange,
  maxBytes = LIMITS.imageBytes,
  hint,
}: {
  label: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  maxBytes?: number;
  hint?: string;
}) {
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const handle = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const res = await readImage(f, maxBytes);
      if (!res.ok) {
        setError(res.error);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      setError("");
      onChange(res.dataUrl);
    } catch {
      setError("Could not read the selected image.");
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  return (
    <div>
      <Label htmlFor={id} hint={hint ?? `JPG, PNG or WebP · max ${Math.round(maxBytes / 1024)} KB`}>{label}</Label>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-16 w-24 rounded-[10px] border border-black/[0.08] object-cover" />
        )}
        <input ref={inputRef} id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={handle} className="text-[13px] text-[#424245] file:mr-3 file:rounded-full file:border-0 file:bg-[#f5f4f0] file:px-3.5 file:py-1.5 file:text-[12.5px] file:font-medium" />
        {value && (
          <button type="button" onClick={() => { onChange(null); if (inputRef.current) inputRef.current.value = ""; }} className="text-[12.5px] font-medium text-[#9b1c1c] hover:underline">
            Remove
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-1.5 text-[12.5px] text-[#9b1c1c]">{error}</p>}
    </div>
  );
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "Not listed";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });
}

export function fmtNpr(n: number): string {
  return `NPR ${Math.round(n).toLocaleString("en-US")}`;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" });
}
