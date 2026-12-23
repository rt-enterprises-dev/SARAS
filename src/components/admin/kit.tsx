"use client";
// Loading, saving, dialogs, pictures and formatting shared by every admin screen.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "@/shims/next-link";
import { api, ApiError, loadCatalogue, request } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";
import { imageSrc } from "@/lib/site";
import { Button, Card, Empty, Label, Notice, Pill, Select, TextArea, TextInput } from "./ui";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

/* ------------------------------------------------------------------ */
/* Loading and saving                                                  */
/* ------------------------------------------------------------------ */
export const signedOut = new Set<() => void>();
const noteSignOut = (error: unknown) => {
  if (error instanceof ApiError && error.status === 401) for (const fn of signedOut) fn();
};

export function useLoad<T = Row>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({ path: null, data: null, error: "" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>("GET", path).then(
      (data) => live && setState({ path, data, error: "" }),
      (error: Error) => {
        noteSignOut(error);
        if (live) setState({ path, data: null, error: error.message });
      },
    );
    return () => {
      live = false;
    };
  }, [path, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : "", loading: Boolean(path) && !fresh, reload };
}

/** Runs one change at a time, so a double click can never send the same thing twice. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success" | "warn"; text: string } | null>(null);
  const running = useRef(false);
  const run = useCallback(async (fn: () => Promise<unknown>, done?: string | ((result: Row) => string)): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = (await fn()) as Row;
      if (done) setMessage({ kind: "success", text: typeof done === "string" ? done : done(result) });
      if (!SERVER_MODE) void loadCatalogue().catch(() => undefined); // show the change on the preview's public pages
      return true;
    } catch (error) {
      noteSignOut(error);
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Something went wrong." });
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, message, run, clear: () => setMessage(null) };
}

export const Message = ({ value }: { value: { kind: "error" | "success" | "warn"; text: string } | null }) => (value ? <Notice kind={value.kind}>{value.text}</Notice> : null);
export const Loading = ({ error }: { error?: string }) => (error ? <Notice kind="error">{error}</Notice> : <p className="py-10 text-center text-[13px] text-[#6e7178]" role="status">Loading…</p>);

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */
export const words = (s: unknown) => {
  const t = String(s ?? "").replace(/[_-]/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const day = (d: string | null | undefined) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "Not set");
export const when = (d: string | null | undefined) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never");
export const before = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const digits = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
export const money = (minor: number | null | undefined, currency: string) => (minor == null ? "Not set" : `${currency} ${(minor / 10 ** digits(currency)).toLocaleString("en-US", { minimumFractionDigits: minor % 10 ** digits(currency) ? digits(currency) : 0, maximumFractionDigits: digits(currency) })}`);
export const plainAmount = (minor: number, currency: string) => (minor / 10 ** digits(currency)).toFixed(minor % 10 ** digits(currency) ? digits(currency) : 0);

const TONE: Record<string, "green" | "blue" | "amber" | "red" | "gray"> = {
  published: "green", verified: "green", active: "green", approved: "green", resolved: "green", new: "blue", scheduled: "blue", pending: "amber", pending_review: "amber", expiring: "amber", awaiting_payment: "amber", payment_reported: "amber", verification_pending: "amber",
  in_progress: "blue", waiting_response: "amber", needs_correction: "amber", paused: "amber", partially_refunded: "amber", limit_reached: "amber", rejected: "red", expired: "red", cancelled: "red", refunded: "red",
};
export const Status = ({ value }: { value: string }) => <Pill tone={TONE[value] ?? "gray"}>{words(value)}</Pill>;

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
        <div key={k}>
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#6e7178]">{k}</dt>
          <dd className="mt-0.5 break-words text-[13.5px] text-[#16181d]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function History({ items }: { items: Row[] }) {
  if (!items.length) return <p className="text-[13px] text-[#6e7178]">Nothing recorded yet.</p>;
  return (
    <ol className="space-y-2.5">
      {items.map((h, i) => (
        <li key={i} className="border-l-2 border-black/[0.1] pl-3 text-[13px]">
          <p className="text-[#16181d]">{h.text ?? h.summary}</p>
          <p className="text-[11.5px] text-[#6e7178]">{when(h.created_at)} · {h.actor_email}</p>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */
export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (n: number) => void }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#6e7178]">
      <span>{total} {total === 1 ? "record" : "records"}</span>
      {pages > 1 && (
        <span className="flex items-center gap-2">
          <Button variant="secondary" className="!min-h-[34px] !px-3 !text-[12.5px]" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
          Page {page} of {pages}
          <Button variant="secondary" className="!min-h-[34px] !px-3 !text-[12.5px]" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
        </span>
      )}
    </div>
  );
}

/** Search box and filters that keep their values in the page state. */
export function useFilters(initial: Record<string, string> = {}) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [page, setPage] = useState(1);
  const [typed, setTyped] = useState(initial.q ?? "");
  useEffect(() => {
    const t = setTimeout(() => setValues((v) => (v.q === typed || (!v.q && !typed) ? v : (setPage(1), { ...v, q: typed }))), 300);
    return () => clearTimeout(t);
  }, [typed]);
  const query = useMemo(() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(values)) if (v) p.set(k, v);
    if (page > 1) p.set("page", String(page));
    const s = p.toString();
    return s ? `?${s}` : "";
  }, [values, page]);
  const set = (k: string, v: string) => {
    setPage(1);
    setValues((old) => ({ ...old, [k]: v }));
  };
  return { values, set, page, setPage, query, typed, setTyped };
}

export function FilterRow({ f, selects = [] }: { f: ReturnType<typeof useFilters>; selects?: { name: string; label: string; options: { value: string; label: string }[] }[] }) {
  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <TextInput label="Search" type="search" value={f.typed} onChange={(e) => f.setTyped(e.target.value)} />
      {selects.map((s) => (
        <Select key={s.name} label={s.label} value={f.values[s.name] ?? ""} onChange={(e) => f.set(s.name, e.target.value)} options={[{ value: "", label: "All" }, ...s.options]} />
      ))}
    </div>
  );
}
export const choices = (...values: string[]) => values.map((v) => ({ value: v, label: words(v) }));
export const linkCls = "font-medium text-[#1f3a93] hover:underline";
export const Go = ({ to, children }: { to: string; children: ReactNode }) => <Link href={to} className={linkCls}>{children}</Link>;

/* ------------------------------------------------------------------ */
/* Dialogs                                                             */
/* ------------------------------------------------------------------ */
export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className={`m-auto max-h-[90vh] overflow-y-auto rounded-[18px] border border-black/[0.08] bg-white p-6 text-[#16181d] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.5)] backdrop:bg-black/35 ${wide ? "w-[min(960px,calc(100vw-2rem))]" : "w-[min(560px,calc(100vw-2rem))]"}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.02em]">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="rounded-full px-2.5 py-1 text-[18px] leading-none text-[#6e7178] hover:bg-black/[0.05]">×</button>
      </div>
      {children}
    </dialog>
  );
}

/** A form in a dialog. The dialog stays open and shows the reason when the server says no. */
export function FormDialog({ title, action, submit, onClose, onDone, danger, wide, children }: { title: string; action: string; submit: (values: Record<string, string>) => Promise<unknown>; onClose: () => void; onDone: (result: Row) => void; danger?: boolean; wide?: boolean; children?: ReactNode }) {
  const { busy, message, run } = useAction();
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
    let result: Row = {};
    if (await run(async () => (result = ((await submit(values)) ?? {}) as Row))) onDone(result);
  };
  return (
    <Dialog title={title} onClose={onClose} wide={wide}>
      <form onSubmit={go} className="grid gap-4">
        {children}
        <Message value={message} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={danger ? "danger" : "primary"} disabled={busy}>{busy ? "Please wait…" : action}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export const CheckField = ({ name, label }: { name: string; label: string }) => (
  <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-snug text-[#424245]">
    <input type="checkbox" name={name} required className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f3a93]" />
    {label}
  </label>
);

/* ------------------------------------------------------------------ */
/* Pictures and files                                                  */
/* ------------------------------------------------------------------ */
/** Makes large photos smaller before sending, which saves the visitor's data and the free storage space. */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 500_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.84));
    return blob && blob.type === "image/webp" && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, ".webp"), { type: "image/webp" }) : file;
  } catch {
    return file; // the server checks the file and explains what is wrong
  }
}

export async function uploadFile(file: File, fields: Record<string, string>): Promise<Row> {
  const form = new FormData();
  form.set("file", await shrink(file));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return api<Row>("POST", "/api/admin/media", form);
}

/** Opens a private file or a spreadsheet through the signed-in session. */
export async function openFile(path: string, download?: string): Promise<void> {
  const url = URL.createObjectURL(await (await request("GET", path)).blob());
  const a = document.createElement("a");
  a.href = url;
  if (download) a.download = download;
  else a.target = "_blank";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function Upload({ label, fields, accept = "image/png,image/jpeg,image/webp", onDone }: { label: string; fields: Record<string, string>; accept?: string; onDone: (file: Row) => void }) {
  const { busy, message, run } = useAction();
  return (
    <div>
      <label className={`btn btn-secondary cursor-pointer ${busy ? "opacity-50" : ""}`}>
        {busy ? "Uploading…" : label}
        <input
          type="file"
          accept={accept}
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(async () => onDone(await uploadFile(file, fields)));
          }}
        />
      </label>
      {message && <p role="alert" className="mt-2 text-[12.5px] text-[#9b1c1c]">{message.text}</p>}
    </div>
  );
}

export function MediaPicker({ documents, onPick, onClose }: { documents?: boolean; onPick: (url: string) => void; onClose: () => void }) {
  const f = useFilters();
  const { data, error, reload } = useLoad<Row>(`/api/admin/media${f.query}${f.query ? "&" : "?"}visibility=public`);
  const items = (data?.items ?? []).filter((m: Row) => (documents ? m.mime_type === "application/pdf" : m.mime_type.startsWith("image/")));
  return (
    <Dialog title={documents ? "Choose a document" : "Choose a picture"} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1"><TextInput label="Search" type="search" value={f.typed} onChange={(e) => f.setTyped(e.target.value)} /></div>
        <Upload label="Upload new" accept={documents ? "application/pdf" : undefined} fields={{ visibility: "public", category: documents ? "document" : "image" }} onDone={(file) => { reload(); onPick(file.url); }} />
      </div>
      {!data ? <Loading error={error} /> : items.length === 0 ? <Empty title="Nothing here yet" text="Upload a file to use it here." /> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.map((m: Row) => (
            <li key={m.id}>
              <button type="button" onClick={() => onPick(m.url)} className="w-full overflow-hidden rounded-[12px] border border-black/[0.08] text-left hover:border-[#1f3a93]">
                {documents ? <span className="flex h-24 items-center justify-center bg-[#f5f4f0] text-[13px] font-medium">PDF</span> : <img src={imageSrc(m.url)} alt={m.alt_text ?? ""} className="h-24 w-full bg-[#f5f4f0] object-cover" loading="lazy" />}
                <span className="block truncate px-2 py-1.5 text-[12px]">{m.original_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
    </Dialog>
  );
}

export function PictureField({ label, value, hint, documents, onChange }: { label: string; value: string | null; hint?: string; documents?: boolean; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const src = imageSrc(value);
  return (
    <div>
      <Label hint={hint}>{label}</Label>
      <div className="mt-1 flex items-center gap-3">
        {value ? documents ? <span className="max-w-[220px] truncate text-[13px]">{value.split("/").pop()}</span> : <img src={src} alt="" className="h-16 w-24 rounded-[10px] border border-black/[0.08] bg-[#f5f4f0] object-contain" /> : <span className="text-[13px] text-[#6e7178]">None</span>}
        <Button variant="secondary" className="!min-h-[36px] !px-3.5 !text-[12.5px]" onClick={() => setOpen(true)}>{value ? "Change" : "Choose"}</Button>
        {value && <button type="button" onClick={() => onChange(null)} className="text-[12.5px] font-medium text-[#9b1c1c] hover:underline">Remove</button>}
      </div>
      {open && <MediaPicker documents={documents} onClose={() => setOpen(false)} onPick={(url) => { onChange(url); setOpen(false); }} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Emails: SARAS prepares them, the admin sends them from Gmail        */
/* ------------------------------------------------------------------ */
export function EmailComposer({ to, values, suggested, enquiryId, subscriptionId, today, onLogged }: { to: string; values: Row; suggested: string; enquiryId?: number; subscriptionId?: number; today: string; onLogged: () => void }) {
  const { data } = useLoad<Row>("/api/admin/settings");
  const [key, setKey] = useState(suggested);
  const [copied, setCopied] = useState("");
  const { busy, message, run } = useAction();
  const template = data?.templates.find((t: Row) => t.key === key);
  const all: Row = { ...values, business_name: data?.settings.business_name, business_email: data?.settings.business_email, account_name: data?.settings.payment_account_name, payment_instructions: data?.settings.payment_instructions };
  const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (all[k] ? String(all[k]) : m));
  const [draft, setDraft] = useState<{ key: string; subject: string; body: string } | null>(null);
  const shown = draft?.key === key ? draft : template ? { key, subject: fill(template.subject), body: fill(template.body) } : null;
  const gaps = shown ? [...new Set(`${shown.subject} ${shown.body}`.match(/\{\{\w+\}\}/g) ?? [])] : [];
  const copy = async (what: string, value: string) => {
    await navigator.clipboard.writeText(value).catch(() => undefined);
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  };
  if (!data || !shown) return <Loading />;
  return (
    <div className="grid gap-3">
      <Select label="Template" value={key} onChange={(e) => setKey(e.target.value)} options={data.templates.map((t: Row) => ({ value: t.key, label: t.name }))} />
      <TextInput label="Subject" value={shown.subject} onChange={(e) => setDraft({ ...shown, subject: e.target.value })} />
      <TextArea label="Message" rows={11} value={shown.body} onChange={(e) => setDraft({ ...shown, body: e.target.value })} />
      {gaps.length > 0 && <Notice kind="warn">Fill in before sending: {gaps.join(", ")}</Notice>}
      {key === "payment_instructions" && <Notice>Attach the QR picture from Settings, Payments.</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <a className="btn btn-primary" target="_blank" rel="noopener noreferrer" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(shown.subject)}&body=${encodeURIComponent(shown.body)}`}>Open in Gmail</a>
        <Button variant="secondary" onClick={() => void copy("all", `${shown.subject}\n\n${shown.body}`)}>{copied ? "Copied" : "Copy text"}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void run(() => api("POST", "/api/admin/communications", { enquiryId, subscriptionId, channel: key === "payment_instructions" ? "payment_instructions" : "email_sent", summary: shown.subject, happenedOn: today }), "Saved in the log.").then((ok) => ok && onLogged())}>I sent this email</Button>
      </div>
      <Message value={message} />
    </div>
  );
}

const CHANNELS = [["email_sent", "Email sent"], ["email_received", "Email received"], ["phone", "Phone call"], ["follow_up", "Follow-up"], ["payment_instructions", "Payment details sent"], ["other", "Other"]];
export function CommunicationLog({ items, enquiryId, subscriptionId, today, onChange }: { items: Row[]; enquiryId?: number; subscriptionId?: number; today: string; onChange: () => void }) {
  const { busy, message, run } = useAction();
  return (
    <Card title="Communication">
      <form
        className="mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          void run(() => api("POST", "/api/admin/communications", { enquiryId, subscriptionId, channel: fd.get("channel"), summary: fd.get("summary"), happenedOn: fd.get("happenedOn") })).then((ok) => {
            if (ok) { form.reset(); onChange(); }
          });
        }}
      >
        <Select label="Type" name="channel" options={CHANNELS.map(([value, label]) => ({ value, label }))} />
        <TextInput label="Date" name="happenedOn" type="date" defaultValue={today} required />
        <TextInput label="What was said" name="summary" required />
        <Button type="submit" variant="secondary" disabled={busy}>Add</Button>
      </form>
      <Message value={message} />
      <History items={items.map((x) => ({ ...x, text: `${CHANNELS.find(([v]) => v === x.channel)?.[1]}, ${day(x.happened_on)}: ${x.summary}` }))} />
    </Card>
  );
}
