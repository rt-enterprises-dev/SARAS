"use client";
// Website text, menus, policies, brand and search settings. Everything can be saved as a draft,
// previewed on the real page, published, and brought back from its history.
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { DEFAULT_LANDING_SECTIONS } from "@/lib/landing-cms";
import { SERVER_MODE } from "@/lib/runtime";
import { FOOTER_GROUPS, LEGAL_PAGES, LIST_PAGES, NAV_MORE, NAV_PRIMARY, STATIC_PAGES, TOOL_PAGES } from "@/lib/site";
import { linkCls, Loading, Message, PictureField, useAction, useLoad, when, words, type Row } from "./kit";
import { RowsEditor } from "./Records";
import { Button, Card, Check, Notice, PageTitle, Pill, Select, Table, Tabs, TextArea, TextInput } from "./ui";

const TABS = [["home", "Homepage"], ["notice", "Notice"], ["contact", "Contact"], ["menus", "Menus"], ["faq", "FAQs"], ["pages", "Policies and pages"], ["brand", "Brand"], ["seo", "Search engines"], ["history", "History"]].map(([id, label]) => ({ id, label }));
type Run = ReturnType<typeof useAction>["run"];
type Shared = { data: Row; busy: boolean; run: Run; reload: () => void };

const previewHref = (path: string) => (SERVER_MODE ? `${path}?preview=1` : `#${path}?preview=1`);
const PreviewLink = ({ path }: { path: string }) => <a className={`text-[13px] ${linkCls}`} href={previewHref(path)} target={SERVER_MODE ? "_blank" : undefined} rel="noopener noreferrer">Preview drafts</a>;

export function SitePage() {
  const { data, error, reload } = useLoad<Row>("/api/admin/site");
  const [tab, setTab] = useState("home");
  const { busy, message, run, clear } = useAction();
  if (!data) return <Loading error={error} />;
  const shared = { data, busy, run, reload };
  return (
    <>
      <PageTitle title="Website content" description="Save a draft to see it first. Visitors only see what you publish." />
      <Tabs items={TABS} active={tab} onChange={(id) => { clear(); setTab(id); }} />
      <div className="space-y-4">
        <Message value={message} />
        {data.drafts.length > 0 && <Notice kind="warn">Not published yet: {data.drafts.map((d: Row) => words(d.entity_key)).join(", ")}. <PreviewLink path="/" /></Notice>}
        {tab === "home" && <Homepage {...shared} />}
        {tab === "notice" && (
          <>
            <Notice>A short message under the menu on every page. Leave the text empty to show nothing.</Notice>
            <TextGroup {...shared} preview="/" fields={[["site_notice_text", "Message"], ["site_notice_link", "Link (optional)"], ["site_notice_until", "Last day (optional)", "date"]]} />
          </>
        )}
        {tab === "contact" && <TextGroup {...shared} preview="/contact" fields={[["contact_email", "Email"], ["contact_phone", "Phone"], ["contact_address", "Address"], ["social_facebook", "Facebook link"], ["social_instagram", "Instagram link"], ["social_linkedin", "LinkedIn link"]]} />}
        {tab === "menus" && <Menus {...shared} />}
        {tab === "faq" && <Faqs {...shared} />}
        {tab === "pages" && <Policies {...shared} />}
        {tab === "brand" && <Brand {...shared} />}
        {tab === "seo" && <Seo {...shared} />}
        {tab === "history" && <Versions {...shared} />}
      </div>
    </>
  );
}

const draftOf = (data: Row, key: string): unknown => data.drafts.find((d: Row) => d.entity === "config" && d.entity_key === key)?.data;
const current = (data: Row, key: string): string => String(draftOf(data, key) ?? data.config[key] ?? "");

function Actions({ data, keys, values, busy, run, reload, preview, onSaved }: Shared & { keys: string[]; values: Row; preview: string; onSaved: () => void }) {
  const dirty = Object.keys(values).length > 0;
  const drafted = keys.filter((k) => draftOf(data, k) !== undefined);
  const send = (mode: string, v: Row, done: string) => run(() => api("POST", "/api/admin/site", { entity: "config", mode, values: v }), done).then((ok) => { if (ok) { onSaved(); reload(); } });
  const publishable = { ...Object.fromEntries(drafted.map((k) => [k, draftOf(data, k)])), ...values };
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/[0.07] pt-4">
      <Button disabled={busy || Object.keys(publishable).length === 0} onClick={() => void send("publish", publishable, "Published.")}>Publish</Button>
      <Button variant="secondary" disabled={busy || !dirty} onClick={() => void send("draft", values, "Draft saved. Visitors cannot see it yet.")}>Save draft</Button>
      {drafted.length > 0 && <Button variant="secondary" disabled={busy} onClick={() => void send("discard", Object.fromEntries(drafted.map((k) => [k, ""])), "Draft removed.")}>Discard draft</Button>}
      {drafted.length > 0 && <PreviewLink path={preview} />}
    </div>
  );
}

function TextGroup({ fields, preview, ...s }: Shared & { fields: [string, string, string?][]; preview: string }) {
  const [edits, setEdits] = useState<Row>({});
  return (
    <Card>
      <div className="grid gap-4 md:grid-cols-2">{fields.map(([key, label, type]) => <TextInput key={key} label={label} type={type ?? "text"} value={edits[key] ?? current(s.data, key)} onChange={(e) => setEdits((v) => ({ ...v, [key]: e.target.value }))} />)}</div>
      <Actions {...s} keys={fields.map(([k]) => k)} values={edits} preview={preview} onSaved={() => setEdits({})} />
    </Card>
  );
}

/* Homepage sections */
type Section = Row & { key: string };
const fromDefault = (d: (typeof DEFAULT_LANDING_SECTIONS)[number]): Section => ({ key: d.key, label: d.label, eyebrow: d.eyebrow, title: d.title, title_line_2: d.titleLine2, subtitle: d.subtitle, primary_cta_label: d.primaryCtaLabel, primary_cta_href: d.primaryCtaHref, secondary_cta_label: d.secondaryCtaLabel, secondary_cta_href: d.secondaryCtaHref, image_url: d.imageUrl, image_alt: d.imageAlt, is_visible: d.isVisible, sort_order: d.sortOrder, config: d.config });
const OPTION_LABEL: Record<string, string> = { showCrest: "Show the SARAS mark", showSearch: "Show the search box", showStats: "Show the numbers", limit: "How many to show", duration: "Slideshow speed in seconds", maxCourses: "How many courses", collegesPerCourse: "Colleges for each course", examLimit: "How many exams", methodologyNote: "Explanation under the list" };

function Homepage({ data, busy, run, reload }: Shared) {
  const merged = DEFAULT_LANDING_SECTIONS.map((d) => {
    const base = fromDefault(d);
    const row = data.sections.find((x: Row) => x.key === d.key);
    const draft = data.drafts.find((x: Row) => x.entity === "section" && x.entity_key === d.key)?.data;
    const layer = (over?: Row) => (over ? Object.fromEntries(Object.entries(over).filter(([, v]) => v !== null)) : {});
    return { ...base, ...layer(row), ...layer(draft), config: { ...base.config, ...(row?.config ?? {}), ...(draft?.config ?? {}) }, key: d.key, drafted: Boolean(draft) } as Section;
  }).sort((a, b) => a.sort_order - b.sort_order);
  const [key, setKey] = useState("hero");
  const [edits, setEdits] = useState<Row>({});
  useEffect(() => setEdits({}), [key]);
  const s = { ...(merged.find((x) => x.key === key) as Section), ...edits };
  const set = (k: string, v: unknown) => setEdits((e) => ({ ...e, [k]: v }));
  const setOption = (k: string, v: unknown) => set("config", { ...s.config, [k]: v });
  const simple = Object.entries(s.config ?? {}).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v));
  const send = (mode: string, done: string) => run(() => api("POST", "/api/admin/site", { entity: "section", key, mode, value: s }), done).then((ok) => { if (ok) { setEdits({}); reload(); } });
  const text = (k: string, label: string, area?: boolean) => area ? <TextArea label={label} rows={3} value={s[k] ?? ""} onChange={(e) => set(k, e.target.value)} /> : <TextInput label={label} value={s[k] ?? ""} onChange={(e) => set(k, e.target.value)} />;
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card title="Sections">
        <ul className="space-y-0.5">
          {merged.map((x) => <li key={x.key}><button type="button" aria-pressed={x.key === key} onClick={() => setKey(x.key)} className={`flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left text-[13px] ${x.key === key ? "bg-[#f5f4f0] font-medium" : "hover:bg-[#fbfbfa]"}`}><span className={x.is_visible ? "" : "text-[#6e7178] line-through"}>{x.label}</span>{x.drafted && <Pill tone="amber">Draft</Pill>}</button></li>)}
        </ul>
      </Card>
      <Card title={s.label}>
        <div className="grid gap-4 md:grid-cols-2">
          <Check label="Show this section" checked={s.is_visible !== false} onChange={(v) => set("is_visible", v)} />
          <TextInput label="Position" type="number" min={0} value={s.sort_order} hint="Lower comes first" onChange={(e) => set("sort_order", Number(e.target.value))} />
          {text("eyebrow", "Small heading")}
          {text("title", "Heading")}
          {(s.title_line_2 || key === "hero") && text("title_line_2", "Heading, second line")}
          <div className="md:col-span-2">{text("subtitle", "Text", true)}</div>
          {text("primary_cta_label", "Button text")}
          {text("primary_cta_href", "Button link")}
          {text("secondary_cta_label", "Second button text")}
          {text("secondary_cta_href", "Second button link")}
          <PictureField label="Picture" value={s.image_url ?? null} onChange={(v) => set("image_url", v)} />
          {text("image_alt", "Picture description")}
          {simple.map(([k, v]) => (typeof v === "boolean" ? <Check key={k} label={OPTION_LABEL[k] ?? words(k)} checked={v} onChange={(on) => setOption(k, on)} /> : <TextInput key={k} label={OPTION_LABEL[k] ?? words(k)} type={typeof v === "number" ? "number" : "text"} value={String(v)} onChange={(e) => setOption(k, typeof v === "number" ? Number(e.target.value) : e.target.value)} />))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/[0.07] pt-4">
          <Button disabled={busy || (!s.drafted && !Object.keys(edits).length)} onClick={() => void send("publish", "Published.")}>Publish</Button>
          <Button variant="secondary" disabled={busy || !Object.keys(edits).length} onClick={() => void send("draft", "Draft saved. Visitors cannot see it yet.")}>Save draft</Button>
          {s.drafted && <Button variant="secondary" disabled={busy} onClick={() => void send("discard", "Draft removed.")}>Discard draft</Button>}
          {s.drafted && <PreviewLink path="/" />}
        </div>
      </Card>
    </div>
  );
}

/* Menus */
const parse = <T,>(raw: string, fallback: T): T => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) && v.length ? (v as T) : fallback;
  } catch {
    return fallback;
  }
};
function Menus(s: Shared) {
  const [edits, setEdits] = useState<Row>({});
  const value = <T,>(key: string, fallback: T): T => parse<T>(edits[key] ?? current(s.data, key), fallback);
  const set = (key: string, v: unknown) => setEdits((e) => ({ ...e, [key]: JSON.stringify(v) }));
  const link = [{ name: "label", label: "Text" }, { name: "href", label: "Link" }];
  const groups = value<Row[]>("footer_groups", FOOTER_GROUPS as unknown as Row[]);
  return (
    <Card>
      <div className="space-y-6">
        <RowsEditor label="Top menu" columns={link} value={value<Row[]>("nav_primary", NAV_PRIMARY)} onChange={(v) => set("nav_primary", v)} />
        <RowsEditor label="“More” menu" columns={link} value={value<Row[]>("nav_more", NAV_MORE)} onChange={(v) => set("nav_more", v)} />
        {groups.map((g, i) => (
          <div key={i} className="rounded-[14px] border border-black/[0.08] p-4">
            <TextInput label="Footer column" value={g.header} onChange={(e) => set("footer_groups", groups.map((x, n) => (n === i ? { ...x, header: e.target.value } : x)))} />
            <div className="mt-3"><RowsEditor label="Links" columns={[{ name: "title", label: "Text" }, { name: "href", label: "Link" }]} value={g.links ?? []} onChange={(links) => set("footer_groups", groups.map((x, n) => (n === i ? { ...x, links } : x)))} /></div>
          </div>
        ))}
      </div>
      <Actions {...s} keys={["nav_primary", "nav_more", "footer_groups"]} values={edits} preview="/" onSaved={() => setEdits({})} />
    </Card>
  );
}

function Faqs(s: Shared) {
  const [edit, setEdit] = useState<Row[] | null>(null);
  const items = edit ?? parse<Row[]>(current(s.data, "site_faq"), []);
  return (
    <Card>
      <RowsEditor label="Questions" columns={[{ name: "question", label: "Question" }, { name: "answer", label: "Answer", type: "textarea" }]} value={items} onChange={setEdit} />
      <Actions {...s} keys={["site_faq"]} values={edit ? { site_faq: JSON.stringify(edit) } : {}} preview="/faqs" onSaved={() => setEdit(null)} />
    </Card>
  );
}

function Policies(s: Shared) {
  const [path, setPath] = useState("terms-and-conditions");
  const [edits, setEdits] = useState<Row>({});
  const page = LEGAL_PAGES[path];
  return (
    <Card>
      <div className="grid gap-4">
        <Select label="Page" value={path} onChange={(e) => { setPath(e.target.value); setEdits({}); }} options={Object.entries(LEGAL_PAGES).map(([value, p]) => ({ value, label: p.title }))} />
        <Notice kind="warn">Policies should be read by a lawyer in Nepal before launch. Remove the “Draft policy notice” line only after that.</Notice>
        <TextArea key={path} label="Text" hint="Simple HTML: h2, h3, p, ul, li, a, strong" rows={22} value={edits[page.configKey] ?? current(s.data, page.configKey)} onChange={(e) => setEdits({ [page.configKey]: e.target.value })} />
      </div>
      <Actions {...s} keys={[page.configKey]} values={edits} preview={`/${path}`} onSaved={() => setEdits({})} />
    </Card>
  );
}

function Brand(s: Shared) {
  const [edits, setEdits] = useState<Row>({});
  const v = (k: string) => edits[k] ?? current(s.data, k);
  const set = (k: string, value: string | null) => setEdits((e) => ({ ...e, [k]: value ?? "" }));
  return (
    <Card>
      <Notice>Leave these empty to keep the original SARAS design.</Notice>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <PictureField label="Logo" value={v("brand_logo") || null} onChange={(x) => set("brand_logo", x)} />
        <PictureField label="Browser icon" value={v("brand_favicon") || null} onChange={(x) => set("brand_favicon", x)} />
        <TextInput label="Main colour" value={v("brand_accent")} placeholder="#1f3a93" onChange={(e) => set("brand_accent", e.target.value)} />
        <Select label="Heading style" value={v("brand_heading_font")} onChange={(e) => set("brand_heading_font", e.target.value)} options={[{ value: "", label: "Original" }, { value: "serif", label: "Serif" }]} />
        <div className="md:col-span-2"><TextArea label="Sentence in the footer" rows={2} value={v("brand_statement")} onChange={(e) => set("brand_statement", e.target.value)} /></div>
      </div>
      <Actions {...s} keys={["brand_logo", "brand_favicon", "brand_accent", "brand_heading_font", "brand_statement"]} values={edits} preview="/" onSaved={() => setEdits({})} />
    </Card>
  );
}

function Seo(s: Shared) {
  const pages: Record<string, { title: string; description: string }> = { home: { title: "", description: "" }, ...LIST_PAGES, ...STATIC_PAGES, ...TOOL_PAGES, ...LEGAL_PAGES };
  const [page, setPage] = useState("home");
  const [edits, setEdits] = useState<Row>({});
  const prefix = page === "home" ? "seo_home" : `seo_page_${page}`;
  const keys = [`${prefix}_title`, `${prefix}_description`];
  const title = edits[keys[0]] ?? current(s.data, keys[0]);
  const description = edits[keys[1]] ?? current(s.data, keys[1]);
  return (
    <Card>
      <div className="grid gap-4">
        <Select label="Page" value={page} onChange={(e) => { setPage(e.target.value); setEdits({}); }} options={Object.keys(pages).map((value) => ({ value, label: value === "home" ? "Homepage" : words(value) }))} />
        <TextInput label="Title" hint={`${title.length} characters. Search engines show about 60.`} value={title} placeholder={pages[page].title} onChange={(e) => setEdits((x) => ({ ...x, [keys[0]]: e.target.value }))} />
        <TextArea label="Description" hint={`${description.length} characters. Search engines show about 160.`} rows={3} value={description} placeholder={pages[page].description} onChange={(e) => setEdits((x) => ({ ...x, [keys[1]]: e.target.value }))} />
        <p className="text-[12.5px] text-[#6e7178]">Leave a field empty to use the built-in text. Search engines decide by themselves when to show a page.</p>
      </div>
      <Actions {...s} keys={keys} values={edits} preview={page === "home" ? "/" : `/${page}`} onSaved={() => setEdits({})} />
    </Card>
  );
}

function Versions({ data, busy, run, reload }: Shared) {
  if (!data.history.length) return <Card><p className="text-[13px] text-[#6e7178]">Earlier versions appear here after you publish a change.</p></Card>;
  return (
    <Card title="Earlier versions">
      <Table head={["Content", "Replaced on", "By", ""]}>
        {data.history.map((h: Row) => (
          <tr key={h.id}><td className="px-2 py-2.5">{words(h.entity_key)}</td><td className="px-2 py-2.5">{when(h.created_at)}</td><td className="px-2 py-2.5">{h.actor_email}</td>
            <td className="px-2 py-2.5 text-right">{h.entity !== "pages" && <button type="button" disabled={busy} className={`text-[12.5px] ${linkCls}`} onClick={() => void run(() => api("POST", `/api/admin/site/restore/${h.id}`, {}), "The earlier version is live again.").then((ok) => ok && reload())}>Bring back</button>}</td></tr>
        ))}
      </Table>
    </Card>
  );
}
