"use client";
// Lists and edits every kind of content. The fields come from server/entities.ts, so adding a
// field there adds it here as well.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import { api } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";
import { choices, day, FilterRow, FormDialog, Go, History, linkCls, Loading, Message, money, Pager, PictureField, plainAmount, Status, useAction, useFilters, useLoad, words, type Row } from "./kit";
import { Button, Card, Check, Empty, Label, Notice, PageTitle, Select, Table, Tabs, TextArea, TextInput } from "./ui";

type Column = { name: string; label: string; type?: string };
type Field = { name: string; label: string; type: string; group: string; required?: boolean; options?: { value: string; label: string }[]; help?: string; columns?: Column[]; linked?: string; max?: number };
export type Definition = { key: string; label: string; singular: string; description: string; section: string; title: string; status?: string; verify?: boolean; canCreate: boolean; fields: Field[]; list: { name: string; label: string }[]; relations: { name: string; label: string; target: string }[] };

let cached: Definition[] | null = null;
export function useDefinition(key: string): { def: Definition | null; error: string } {
  const { data, error } = useLoad<{ entities: Definition[] }>(cached ? null : "/api/admin/definitions");
  if (data) cached = data.entities;
  return { def: cached?.find((d) => d.key === key) ?? null, error };
}

const cell = (v: unknown): string => (v === null || v === undefined || v === "" ? "–" : v === true ? "Yes" : v === false ? "No" : Array.isArray(v) ? v.join(", ") : /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? day(String(v)) : /^[a-z]+(_[a-z]+)+$/.test(String(v)) ? words(v) : String(v));

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */
export function RecordList({ name, level }: { name: string; level?: string }) {
  const { def, error: defError } = useDefinition(name);
  const f = useFilters({ level: level ?? "" });
  const { data, error, reload } = useLoad<Row>(`/api/admin/records/${name}${f.query}`);
  const [picked, setPicked] = useState<number[]>([]);
  const { busy, message, run } = useAction();
  useEffect(() => setPicked([]), [f.query]);
  if (!def) return <Loading error={defError} />;
  const publish = (status: string) => run(() => api("POST", `/api/admin/records/${name}/publish`, { ids: picked, status }), (r) => `${r.changed} changed.`).then((ok) => { if (ok) { setPicked([]); reload(); } });
  return (
    <>
      <PageTitle title={def.label} description={def.description} action={def.canCreate ? <Go to={`/admin/records/${name}/new`}><span className="btn btn-primary">Add {def.singular}</span></Go> : undefined} />
      <Card>
        <FilterRow f={f} selects={[
          ...(name === "institutions" ? [{ name: "level", label: "Level", options: [{ value: "School", label: "Schools" }, { value: "College", label: "Colleges" }, { value: "Early Childhood", label: "Early childhood" }] }] : []),
          ...(def.status ? [{ name: "status", label: "Status", options: choices("published", "draft", "archived") }] : []),
          ...(def.verify ? [{ name: "verification", label: "Verification", options: choices("unverified", "pending_review", "verified", "needs_correction", "rejected", "expired") }] : []),
        ]} />
        <div className="space-y-3">
          <Message value={message} />
          {def.status && picked.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-[#f5f4f0] px-3 py-2 text-[13px]">
              <span className="mr-1">{picked.length} selected</span>
              {[["published", "Publish"], ["draft", "Unpublish"], ["archived", "Archive"]].map(([s, label]) => <Button key={s} variant="secondary" className="!min-h-[34px] !px-3 !text-[12.5px]" disabled={busy} onClick={() => void publish(s)}>{label}</Button>)}
            </div>
          )}
          {!data ? <Loading error={error} /> : data.items.length === 0 ? <Empty title="Nothing found" text="Try another search, or add a new record." /> : (
            <Table head={[...(def.status ? [""] : []), "Name", ...def.list.map((l) => l.label), ...(def.status ? ["Status"] : []), ...(def.verify ? ["Verification"] : [])]}>
              {data.items.map((r: Row) => (
                <tr key={r.id}>
                  {def.status && <td className="px-2 py-2.5"><input type="checkbox" aria-label={`Select ${r.title}`} className="h-4 w-4 accent-[#1f3a93]" checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} /></td>}
                  <td className="px-2 py-2.5"><Go to={`/admin/records/${name}/${r.id}`}>{r.title}</Go></td>
                  {def.list.map((l) => <td key={l.name} className="px-2 py-2.5 text-[#424245]">{l.name === "amount_minor" ? money(r[l.name], r.currency ?? "NPR") : cell(r[l.name])}</td>)}
                  {def.status && <td className="px-2 py-2.5"><Status value={r.publish} /></td>}
                  {def.verify && <td className="px-2 py-2.5"><Status value={r.verification_status} /></td>}
                </tr>
              ))}
            </Table>
          )}
          {data && <Pager page={f.page} pages={data.pages} total={data.total} onPage={f.setPage} />}
        </div>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Field editors                                                       */
/* ------------------------------------------------------------------ */
export function RowsEditor({ label, columns, value, hint, onChange }: { label: string; columns: Column[]; value: Row[]; hint?: string; onChange: (v: Row[]) => void }) {
  const update = (i: number, name: string, v: string | null) => onChange(value.map((r, n) => (n === i ? { ...r, [name]: v } : r)));
  const move = (i: number, by: number) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="text-[12.5px] font-medium text-[#424245]">{label}{hint && <span className="ml-1.5 font-normal text-[#6e7178]">{hint}</span>}</legend>
      <div className="mt-1 space-y-2">
        {value.map((row, i) => (
          <div key={i} className="rounded-[12px] border border-black/[0.08] bg-[#fbfbfa] p-3">
            <div className={`grid gap-3 ${columns.length > 1 ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
              {columns.map((c) => c.type === "image" ? <PictureField key={c.name} label={c.label} value={row[c.name] ?? null} onChange={(v) => update(i, c.name, v)} />
                : c.type === "textarea" ? <TextArea key={c.name} label={c.label} rows={2} value={row[c.name] ?? ""} onChange={(e) => update(i, c.name, e.target.value)} />
                : <TextInput key={c.name} label={c.label} value={row[c.name] ?? ""} onChange={(e) => update(i, c.name, e.target.value)} />)}
            </div>
            <div className="mt-2 flex gap-3 text-[12px] font-medium">
              {i > 0 && <button type="button" className="text-[#1f3a93] hover:underline" onClick={() => move(i, -1)}>Move up</button>}
              {i < value.length - 1 && <button type="button" className="text-[#1f3a93] hover:underline" onClick={() => move(i, 1)}>Move down</button>}
              <button type="button" className="text-[#9b1c1c] hover:underline" onClick={() => onChange(value.filter((_, n) => n !== i))}>Remove</button>
            </div>
          </div>
        ))}
        <Button variant="secondary" className="!min-h-[36px] !px-3.5 !text-[12.5px]" onClick={() => onChange([...value, {}])}>Add</Button>
      </div>
    </fieldset>
  );
}

function LinkedSelect({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: string) => void }) {
  const { data } = useLoad<Row>(`/api/admin/records/${field.linked}/options`);
  return <Select label={field.label} value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value)} options={[{ value: "", label: "None" }, ...(data?.items ?? []).map((o: Row) => ({ value: String(o.id), label: o.hint ? `${o.label} (${o.hint})` : o.label }))]} />;
}

function JsonField({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const [raw, setRaw] = useState(() => JSON.stringify(value ?? [], null, 2));
  const [bad, setBad] = useState(false);
  return (
    <div>
      <TextArea label={field.label} hint={field.help} rows={12} spellCheck={false} style={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }} value={raw} onChange={(e) => {
        setRaw(e.target.value);
        try { onChange(JSON.parse(e.target.value)); setBad(false); } catch { setBad(true); }
      }} />
      {bad && <p className="mt-1 text-[12.5px] text-[#9b1c1c]">This is not complete yet, so the last correct version will be saved.</p>}
    </div>
  );
}

/** Plain writing becomes paragraphs, so nobody has to know HTML. */
const paragraphs = (s: string) => (!s.trim() || /<\w+[^>]*>/.test(s) ? s : s.trim().split(/\n\s*\n/).map((p) => `<p>${p.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br />")}</p>`).join("\n"));

export function FieldInput({ field, value, currency, onChange }: { field: Field; value: unknown; currency: string; onChange: (v: unknown) => void }) {
  const text = value == null ? "" : String(value);
  const common = { label: `${field.label}${field.required ? " *" : ""}`, hint: field.help };
  switch (field.type) {
    case "textarea": return <TextArea {...common} value={text} onChange={(e) => onChange(e.target.value)} />;
    case "html": return <TextArea {...common} hint={field.help ?? "Leave an empty line between paragraphs."} rows={8} value={text} onChange={(e) => onChange(e.target.value)} onBlur={(e) => onChange(paragraphs(e.target.value))} />;
    case "bool": return <div className="pt-6"><Check label={field.label} checked={value === true} onChange={onChange} /></div>;
    case "image": return <PictureField label={common.label} hint={field.help} documents={/pdf/i.test(field.name)} value={text || null} onChange={onChange} />;
    case "select": return field.linked ? <LinkedSelect field={field} value={value} onChange={onChange} /> : <Select {...common} value={text} onChange={(e) => onChange(e.target.value)} options={[{ value: "", label: "Not set" }, ...(field.options ?? [])]} />;
    case "list": {
      const list = Array.isArray(value) ? (value as string[]) : [];
      if (!field.options) return <TextInput {...common} hint={field.help ?? "Separate with commas"} value={typeof value === "string" ? value : list.join(", ")} onChange={(e) => onChange(e.target.value)} />;
      return (
        <fieldset>
          <legend className="text-[12.5px] font-medium text-[#424245]">{common.label}{field.help && <span className="ml-1.5 font-normal text-[#6e7178]">{field.help}</span>}</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{field.options.map((o) => <Check key={o.value} label={o.label} checked={list.includes(o.value)} onChange={(on) => onChange(on ? [...list, o.value] : list.filter((x) => x !== o.value))} />)}</div>
        </fieldset>
      );
    }
    case "rows": return <RowsEditor label={common.label} hint={field.help} columns={field.columns ?? []} value={Array.isArray(value) ? (value as Row[]) : []} onChange={onChange} />;
    case "object": {
      const row = (value ?? {}) as Row;
      return <div className="grid gap-3 sm:grid-cols-3">{(field.columns ?? []).map((c) => <TextInput key={c.name} label={c.label} value={row[c.name] ?? ""} onChange={(e) => onChange({ ...row, [c.name]: e.target.value })} />)}</div>;
    }
    case "json": return <JsonField field={field} value={value} onChange={onChange} />;
    case "money": return <TextInput {...common} label={`${common.label} (${currency})`} inputMode="decimal" value={typeof value === "number" ? plainAmount(value, currency) : text} onChange={(e) => onChange(e.target.value)} />;
    default: return <TextInput {...common} type={field.type === "int" ? "number" : field.type === "date" ? "date" : field.type === "email" ? "email" : "text"} value={text} onChange={(e) => onChange(e.target.value)} />;
  }
}

function RelationPicker({ label, target, value, onChange }: { label: string; target: string; value: number[]; onChange: (v: number[]) => void }) {
  const { data } = useLoad<Row>(`/api/admin/records/${target}/options`);
  const [q, setQ] = useState("");
  const items: Row[] = data?.items ?? [];
  const shown = items.filter((o) => !q || String(o.label).toLowerCase().includes(q.toLowerCase()));
  return (
    <fieldset className="rounded-[12px] border border-black/[0.08] p-3">
      <legend className="px-1 text-[12.5px] font-medium text-[#424245]">{label} ({value.length})</legend>
      <TextInput label="Find" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
        {[...shown].sort((a, b) => Number(value.includes(b.id)) - Number(value.includes(a.id))).map((o) => <Check key={o.id} label={o.label} checked={value.includes(o.id)} onChange={(on) => onChange(on ? [...value, o.id] : value.filter((x) => x !== o.id))} />)}
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */
export function RecordEditor({ name, id }: { name: string; id: number | null }) {
  const router = useRouter();
  const { def, error: defError } = useDefinition(name);
  const { data, error, reload } = useLoad<Row>(id ? `/api/admin/records/${name}/${id}` : null);
  const settings = useLoad<Row>(name === "ad-packages" ? "/api/admin/settings" : null);
  const [edits, setEdits] = useState<Row>({});
  const [relations, setRelations] = useState<Record<string, number[]>>({});
  const [tab, setTab] = useState("");
  const [keep, setKeep] = useState(false);
  const [removing, setRemoving] = useState(false);
  const { busy, message, run } = useAction();
  const groups = useMemo(() => [...new Set((def?.fields ?? []).map((f) => f.group))], [def]);
  if (!def || (id && !data)) return <Loading error={defError || error} />;

  const record: Row = { ...(data?.record ?? { publish_status: "draft", is_active: true }), ...edits };
  const links = { ...(data?.relations ?? {}), ...relations } as Record<string, number[]>;
  const dirty = Object.keys(edits).length > 0 || Object.keys(relations).length > 0;
  const group = tab || groups[0];
  const extra = [...(def.relations.length ? ["Links"] : []), ...(id && def.verify ? ["Verification"] : []), ...(id && ["institutions", "universities"].includes(name) ? ["Score"] : []), ...(id && name === "consultancies" ? ["University claims"] : []), ...(id ? ["History"] : [])];
  const status = def.status ? record[def.status] : null;

  const save = async () => {
    let newId = id;
    const ok = await run(async () => {
      const body = { record: id ? edits : Object.fromEntries(def.fields.filter((x) => record[x.name] !== undefined).map((x) => [x.name, record[x.name]])), relations: id ? relations : links, keepVerified: keep };
      const r = await api<Row>(id ? "PUT" : "POST", `/api/admin/records/${name}${id ? `/${id}` : ""}`, body);
      newId = r.id;
      return r;
    }, (r) => (r.sentBackToReview ? "Saved. Verified facts changed, so this now says “Pending review”. Check it again under Verification." : "Saved."));
    if (!ok) return;
    setEdits({});
    setRelations({});
    setKeep(false);
    if (id) reload();
    else router.replace(`/admin/records/${name}/${newId}`);
  };
  const publish = (to: string) => run(() => api("POST", `/api/admin/records/${name}/publish`, { ids: [id], status: to }), to === "published" ? "Published." : "The website no longer shows this.").then((ok) => ok && reload());

  return (
    <>
      <p className="mb-3 text-[13px]"><Go to={`/admin/records/${name}`}>← {def.label}</Go></p>
      <PageTitle
        title={record[def.title] || `New ${def.singular}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {status && <Status value={status} />}
            {def.verify && id && <Status value={record.verification_status} />}
            {id && data?.publicPath && status === "published" && <a className={`text-[13px] ${linkCls}`} href={SERVER_MODE ? data.publicPath : `#${data.publicPath}`} target={SERVER_MODE ? "_blank" : undefined} rel="noopener noreferrer">View on website</a>}
            {id && data?.publicPath && status === "draft" && <a className={`text-[13px] ${linkCls}`} href={SERVER_MODE ? `${data.publicPath}?preview=1` : `#${data.publicPath}?preview=1`} target={SERVER_MODE ? "_blank" : undefined} rel="noopener noreferrer">Preview draft</a>}
            {id && def.status && status !== "published" && <Button variant="secondary" disabled={busy || dirty} onClick={() => void publish("published")}>Publish</Button>}
            {id && def.status && status === "published" && <Button variant="secondary" disabled={busy || dirty} onClick={() => void publish("draft")}>Unpublish</Button>}
            <Button disabled={busy || (Boolean(id) && !dirty)} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        }
      />
      <div className="space-y-4">
        <Message value={message} />
        {def.verify && record.verification_status === "verified" && dirty && <Check label="I checked these changes against the official source, so keep this verified" checked={keep} onChange={setKeep} />}
        <Tabs items={[...groups, ...extra].map((g) => ({ id: g, label: g }))} active={group} onChange={setTab} />
        {groups.includes(group) && (
          <Card>
            <div className="grid gap-4 md:grid-cols-2">
              {def.fields.filter((x) => x.group === group).map((x) => (
                <div key={x.name} className={["textarea", "html", "rows", "json", "list", "object"].includes(x.type) ? "md:col-span-2" : ""}>
                  <FieldInput field={x} value={record[x.name]} currency={settings.data?.settings.currency ?? "NPR"} onChange={(v) => setEdits((e) => ({ ...e, [x.name]: v }))} />
                </div>
              ))}
            </div>
          </Card>
        )}
        {group === "Links" && <Card><div className="grid gap-4 md:grid-cols-2">{def.relations.map((r) => <RelationPicker key={r.name} label={r.label} target={r.target} value={links[r.name] ?? []} onChange={(v) => setRelations((x) => ({ ...x, [r.name]: v }))} />)}</div></Card>}
        {group === "Verification" && id && data && <Verification name={name} id={id} record={data.record} history={data.history} onDone={reload} />}
        {group === "Score" && id && <Score type={name === "institutions" ? "institution" : "university"} id={id} />}
        {group === "University claims" && id && data && <Claims id={id} items={data.representations ?? []} onDone={reload} />}
        {group === "History" && data && (
          <Card title="Changes">
            <History items={data.edits} />
            {def.status !== undefined && status !== "published" && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-black/[0.07] pt-4">
                {status !== "archived" && <Button variant="secondary" disabled={busy} onClick={() => void publish("archived")}>Archive</Button>}
                <Button variant="danger" onClick={() => setRemoving(true)}>Delete</Button>
              </div>
            )}
            {def.status === undefined && def.canCreate && <div className="mt-6 border-t border-black/[0.07] pt-4"><Button variant="danger" onClick={() => setRemoving(true)}>Delete</Button></div>}
          </Card>
        )}
      </div>
      {removing && (
        <FormDialog title={`Delete ${def.singular}`} action="Delete" danger onClose={() => setRemoving(false)} submit={() => api("DELETE", `/api/admin/records/${name}/${id}`)} onDone={() => router.replace(`/admin/records/${name}`)}>
          <p className="text-[13.5px] leading-relaxed text-[#424245]">This deletes “{record[def.title]}”. The activity log keeps a copy. If you may need it again, archive it instead.</p>
        </FormDialog>
      )}
    </>
  );
}

function Verification({ name, id, record, history, onDone }: { name: string; id: number; record: Row; history: Row[]; onDone: () => void }) {
  const { busy, message, run } = useAction();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Verification">
        <form className="grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget));
          void run(() => api("POST", `/api/admin/records/${name}/${id}/verification`, v), "Verification saved.").then((ok) => ok && onDone());
        }}>
          <Notice>“Verified” means you compared this record with an official source. Payment never changes it.</Notice>
          <Select key={record.verification_status} label="Status" name="status" defaultValue={record.verification_status} options={choices("unverified", "pending_review", "verified", "needs_correction", "rejected", "expired")} />
          <TextInput label="Official source link" name="sourceUrl" type="url" placeholder="https://" defaultValue={record.source_url ?? ""} />
          <TextInput label="Source" name="sourceNote" hint="For example: official admission notice, page 2" defaultValue={record.source_note ?? ""} />
          <TextInput label="Check again on" name="nextReviewOn" type="date" hint="After this day the website stops saying “Verified”." defaultValue={record.next_review_on ?? ""} />
          <TextArea label="Private note" name="note" rows={3} defaultValue={record.reviewer_notes ?? ""} />
          <Message value={message} />
          <div><Button type="submit" disabled={busy}>Save verification</Button></div>
        </form>
      </Card>
      <Card title="Verification history">
        <p className="mb-3 text-[13px] text-[#6e7178]">Last verified: {record.verified_at ? day(record.verified_at) : "never"}</p>
        <History items={history.map((h) => ({ ...h, text: `${words(h.from_status ?? "new")} to ${words(h.to_status).toLowerCase()}${h.source_url || h.source_note ? `. Source: ${h.source_note ?? h.source_url}` : ""}${h.note ? `. ${h.note}` : ""}` }))} />
      </Card>
    </div>
  );
}

const CRITERIA = [["academic_performance", "academic", "Academic results"], ["infrastructure", "infrastructure", "Buildings and equipment"], ["faculty_quality", "faculty", "Teaching staff"], ["course_availability", "course", "Choice of courses"], ["practical_extracurricular", "practical", "Practical work and activities"], ["student_support", "support", "Student support"], ["accessibility_environment", "accessibility", "Access and environment"]] as const;
function Score({ type, id }: { type: string; id: number }) {
  const { data, error, reload } = useLoad<Row>(`/api/admin/scores/${type}/${id}`);
  const [edits, setEdits] = useState<Record<string, Row>>({});
  const { busy, message, run } = useAction();
  if (!data) return <Loading error={error} />;
  const s = data.score ?? {};
  const value = (key: string, prefix: string): Row => ({ score: s[key] ?? "", verified: s[`${prefix}_verified`] ?? false, note: s[`${prefix}_note`] ?? "", source: s[`${prefix}_source`] ?? "", ...edits[key] });
  const set = (key: string, patch: Row) => setEdits((e) => ({ ...e, [key]: { ...e[key], ...patch } }));
  return (
    <Card title={`Score: ${s.overall_score ?? "not published"}`}>
      <p className="mb-4 text-[13px] leading-relaxed text-[#6e7178]">Only criteria with a score, a note, a source and a tick are counted. The result is their average.</p>
      <div className="space-y-3">
        {CRITERIA.map(([key, prefix, label]) => {
          const v = value(key, prefix);
          return (
            <div key={key} className="grid gap-3 rounded-[12px] border border-black/[0.08] p-3 md:grid-cols-[1.2fr_90px_2fr_2fr_auto] md:items-end">
              <Label>{label}</Label>
              <TextInput label="0 to 100" type="number" min={0} max={100} value={v.score} onChange={(e) => set(key, { score: e.target.value })} />
              <TextInput label="Note" value={v.note} onChange={(e) => set(key, { note: e.target.value })} />
              <TextInput label="Source" value={v.source} onChange={(e) => set(key, { source: e.target.value })} />
              <Check label="Checked" checked={v.verified} onChange={(on) => set(key, { verified: on })} />
            </div>
          );
        })}
      </div>
      <div className="mt-4 space-y-3">
        <Message value={message} />
        <Button disabled={busy} onClick={() => void run(() => api("PUT", `/api/admin/scores/${type}/${id}`, Object.fromEntries(CRITERIA.map(([key, prefix]) => [key, value(key, prefix)]))), "Score saved.").then((ok) => { if (ok) { setEdits({}); reload(); } })}>Save score</Button>
      </div>
    </Card>
  );
}

function Claims({ id, items, onDone }: { id: number; items: Row[]; onDone: () => void }) {
  const [adding, setAdding] = useState(false);
  const { message, run } = useAction();
  return (
    <Card title="Universities this consultancy says it represents" action={<Button variant="secondary" onClick={() => setAdding(true)}>Add claim</Button>}>
      <Message value={message} />
      {items.length === 0 ? <p className="text-[13px] text-[#6e7178]">No claims recorded.</p> : (
        <Table head={["University", "Country", "Checked", ""]}>
          {items.map((r) => (
            <tr key={r.id}><td className="px-2 py-2.5">{r.university_name}</td><td className="px-2 py-2.5">{r.country ?? "–"}</td><td className="px-2 py-2.5"><Status value={r.is_verified ? "verified" : "unverified"} /></td><td className="px-2 py-2.5 text-right"><button type="button" className="text-[12.5px] font-medium text-[#9b1c1c] hover:underline" onClick={() => void run(() => api("DELETE", `/api/admin/claims/${r.id}`)).then((ok) => ok && onDone())}>Remove</button></td></tr>
          ))}
        </Table>
      )}
      {adding && (
        <FormDialog title="Add a university claim" action="Add" onClose={() => setAdding(false)} submit={(v) => api("POST", `/api/admin/consultancies/${id}/claims`, { ...v, verified: v.verified === "yes" })} onDone={() => { setAdding(false); onDone(); }}>
          <TextInput label="University" name="universityName" required />
          <TextInput label="Country" name="country" />
          <TextInput label="Where the claim comes from" name="claimSource" />
          <Select label="Checked with the university?" name="verified" options={[{ value: "no", label: "No, it is only a claim" }, { value: "yes", label: "Yes, I checked it" }]} />
          <TextArea label="How it was checked" name="evidenceNote" rows={3} />
        </FormDialog>
      )}
    </Card>
  );
}

