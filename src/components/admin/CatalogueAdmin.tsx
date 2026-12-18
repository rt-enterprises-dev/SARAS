"use client";
// Phase 1.2 : Academic catalogue management:
// Disciplines, Degrees (linked to disciplines), Programmes (linked to degrees & universities),
// plus a read/jump overview of Universities and Colleges and their structured link counts.
import { useState } from "react";
import Link from "@/shims/next-link";
import {
  deleteDegree,
  deleteDiscipline,
  deleteProgram,
  loadData,
  publicIdForListing,
  saveDegree,
  saveDiscipline,
  saveProgram,
  type AdminDegree,
  type AdminDiscipline,
  type AdminProgram,
} from "@/lib/admin-store";
import {
  Button,
  Card,
  Check,
  Empty,
  Notice,
  PageTitle,
  Select,
  Table,
  Tabs,
  TextArea,
  TextInput,
  useAdminSync,
} from "@/components/admin/ui";

export function CatalogueAdmin() {
  useAdminSync();
  const [tab, setTab] = useState("disciplines");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const d = loadData();
  const report = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });

  return (
    <>
      <PageTitle
        title="Academic catalogue"
        description="Manage disciplines, degrees, programmes and their structured links. Changes update filters, university pages, matching, comparison and Suggested Colleges by Course."
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Tabs
        items={[
          { id: "disciplines", label: `Disciplines (${d.disciplines.length})` },
          { id: "degrees", label: `Degrees (${d.degrees.length})` },
          { id: "programs", label: `Programmes (${d.programs.length})` },
          { id: "affiliations", label: "Universities & colleges" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "disciplines" && <DisciplinesTab onReport={report} />}
      {tab === "degrees" && <DegreesTab onReport={report} />}
      {tab === "programs" && <ProgramsTab onReport={report} />}
      {tab === "affiliations" && <AffiliationsTab />}
    </>
  );
}

function DisciplinesTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminDiscipline | "new" | null>(null);
  const list = [...d.disciplines].sort((a, b) => a.orderNo - b.orderNo || a.title.localeCompare(b.title));

  return (
    <div className="space-y-5">
      <Card title="Disciplines" action={<Button onClick={() => setEditing("new")}>New discipline</Button>}>
        {list.length === 0 ? (
          <Empty title="No disciplines" text="Add a field of study." />
        ) : (
          <Table head={["Order", "Title", "Slug", "Linked degrees", ""]}>
            {list.map((x) => {
              const count = d.degrees.filter((deg) => deg.disciplineIds.includes(x.id)).length;
              return (
                <tr key={x.id}>
                  <td className="px-2 py-2.5 tabular-nums text-[#6e7178]">{x.orderNo}</td>
                  <td className="px-2 py-2.5 font-medium">{x.title}</td>
                  <td className="px-2 py-2.5 font-mono text-[12px] text-[#6e7178]">{x.slug}</td>
                  <td className="px-2 py-2.5 tabular-nums">{count}</td>
                  <td className="px-2 py-2.5 text-right space-x-3">
                    <button type="button" onClick={() => setEditing(x)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                    <button type="button" onClick={() => { if (window.confirm(`Delete discipline “${x.title}”?`)) onReport(deleteDiscipline(x.id), "Discipline deleted."); }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {editing && (
        <DisciplineForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onReport={onReport}
        />
      )}
    </div>
  );
}

function DisciplineForm({ initial, onClose, onReport }: { initial: AdminDiscipline | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [orderNo, setOrderNo] = useState(String(initial?.orderNo ?? 20));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  return (
    <Card title={initial ? `Edit discipline: ${initial.title}` : "New discipline"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Slug" hint="optional" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <TextInput label="Sort order" type="number" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} />
      </div>
      <div className="mt-4 grid gap-4">
        <TextArea label="Short description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <TextArea label="Page HTML content" value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveDiscipline(initial?.id ?? null, { title, slug: slug.trim() || undefined, orderNo: Number(orderNo) || 1, description, content });
          onReport(r, initial ? "Discipline updated." : "Discipline created.");
          if (r.ok) onClose();
        }}>Save discipline</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function DegreesTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminDegree | "new" | null>(null);
  const [q, setQ] = useState("");
  const discById = new Map(d.disciplines.map((x) => [x.id, x.title]));
  const list = d.degrees
    .filter((deg) => !q.trim() || `${deg.title} ${deg.shortName}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.orderNo - b.orderNo || a.title.localeCompare(b.title));

  return (
    <div className="space-y-5">
      <Card
        title="Degrees"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Search degrees" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search degrees" className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]" />
            <Button onClick={() => setEditing("new")}>New degree</Button>
          </div>
        }
      >
        <Table head={["Code", "Title", "Disciplines", "Colleges linked", ""]}>
          {list.map((deg) => {
            const collegeCount = d.listings.filter((l) => (l.degreeIds ?? []).includes(deg.id)).length;
            return (
              <tr key={deg.id}>
                <td className="px-2 py-2.5 font-medium text-[#18307a]">{deg.shortName || "Not listed"}</td>
                <td className="px-2 py-2.5 font-medium">{deg.title}</td>
                <td className="px-2 py-2.5 text-[#424245]">{deg.disciplineIds.map((id) => discById.get(id)).filter(Boolean).join(", ") || "Not listed"}</td>
                <td className="px-2 py-2.5 tabular-nums">{collegeCount}</td>
                <td className="px-2 py-2.5 text-right space-x-3">
                  <button type="button" onClick={() => setEditing(deg)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                  <button type="button" onClick={() => { if (window.confirm(`Delete degree “${deg.title}”?`)) onReport(deleteDegree(deg.id), "Degree deleted."); }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>
      {editing && (
        <DegreeForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function DegreeForm({ initial, onClose, onReport }: { initial: AdminDegree | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [shortName, setShortName] = useState(initial?.shortName ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [orderNo, setOrderNo] = useState(String(initial?.orderNo ?? 50));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [disciplineIds, setDisciplineIds] = useState<number[]>(initial?.disciplineIds ?? []);

  return (
    <Card title={initial ? `Edit degree: ${initial.title}` : "New degree"}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Degree title *" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bachelor of Business Administration" />
        <TextInput label="Short name" value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="e.g. BBA" />
        <TextInput label="Slug" hint="optional" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <TextInput label="Sort order" type="number" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} />
      </div>
      <fieldset className="mt-4">
        <legend className="mb-2 text-[12.5px] font-medium text-[#424245]">Linked disciplines</legend>
        <div className="grid grid-cols-1 gap-2 rounded-[12px] border border-black/[0.07] p-3 sm:grid-cols-2 lg:grid-cols-3">
          {d.disciplines.map((disc) => (
            <Check
              key={disc.id}
              label={disc.title}
              checked={disciplineIds.includes(disc.id)}
              onChange={(v) => setDisciplineIds((prev) => (v ? [...prev, disc.id] : prev.filter((x) => x !== disc.id)))}
            />
          ))}
        </div>
      </fieldset>
      <div className="mt-4 grid gap-4">
        <TextArea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <TextArea label="Detailed HTML content" value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveDegree(initial?.id ?? null, { title, shortName, slug: slug.trim() || undefined, orderNo: Number(orderNo) || 1, description, content, disciplineIds });
          onReport(r, initial ? "Degree updated." : "Degree created.");
          if (r.ok) onClose();
        }}>Save degree</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function ProgramsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminProgram | "new" | null>(null);
  const [q, setQ] = useState("");
  const degById = new Map(d.degrees.map((x) => [x.id, x.shortName || x.title]));
  const list = d.programs
    .filter((p) => !q.trim() || `${p.title} ${p.code} ${p.levelName}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="space-y-5">
      <Card
        title="Programmes & courses"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Search programmes" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search programmes" className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]" />
            <Button onClick={() => setEditing("new")}>New programme</Button>
          </div>
        }
      >
        <Table head={["Code", "Title", "Level", "Duration", "Linked degrees", ""]}>
          {list.map((p) => (
            <tr key={p.id}>
              <td className="px-2 py-2.5 font-medium text-[#18307a]">{p.code || "Not listed"}</td>
              <td className="px-2 py-2.5 font-medium">{p.title}</td>
              <td className="px-2 py-2.5 text-[#424245]">{p.levelName || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{p.duration || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{p.degreeIds.map((id) => degById.get(id)).filter(Boolean).join(", ") || "Not listed"}</td>
              <td className="px-2 py-2.5 text-right space-x-3">
                <button type="button" onClick={() => setEditing(p)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete programme “${p.title}”?`)) onReport(deleteProgram(p.id), "Programme deleted."); }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <ProgramForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function ProgramForm({ initial, onClose, onReport }: { initial: AdminProgram | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const universities = d.listings
    .filter((l) => l.kind === "university" && l.status !== "archived")
    .map((l) => ({ id: publicIdForListing(l), name: l.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const [f, setF] = useState<Omit<AdminProgram, "id" | "slug"> & { slug: string }>({
    title: initial?.title ?? "",
    code: initial?.code ?? "",
    slug: initial?.slug ?? "",
    levelName: initial?.levelName ?? "Bachelor's",
    duration: initial?.duration ?? "4 years",
    credits: initial?.credits ?? "",
    language: initial?.language ?? "English / Nepali",
    fee: initial?.fee ?? "",
    deliveryType: initial?.deliveryType ?? "",
    deliveryMode: initial?.deliveryMode ?? "On campus",
    eligibilityCriteria: initial?.eligibilityCriteria ?? "",
    curriculum: initial?.curriculum ?? "",
    learningOutcomes: initial?.learningOutcomes ?? "",
    careers: initial?.careers ?? "",
    degreeIds: initial?.degreeIds ?? [],
    universityIds: initial?.universityIds ?? [],
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  return (
    <Card title={initial ? `Edit programme: ${initial.title}` : "New programme"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Programme title *" value={f.title} onChange={(e) => set("title", e.target.value)} />
        <TextInput label="Code / short name" value={f.code} onChange={(e) => set("code", e.target.value)} />
        <Select label="Level" value={f.levelName} onChange={(e) => set("levelName", e.target.value)} options={[
          { value: "Higher Secondary (+2)", label: "Higher Secondary (+2)" },
          { value: "Diploma", label: "Diploma" },
          { value: "Bachelor's", label: "Bachelor's" },
          { value: "Master's", label: "Master's" },
          { value: "Doctoral", label: "Doctoral" },
        ]} />
        <TextInput label="Duration" value={f.duration} onChange={(e) => set("duration", e.target.value)} />
        <TextInput label="Credits" value={f.credits} onChange={(e) => set("credits", e.target.value)} />
        <TextInput label="Fee guidance" value={f.fee} onChange={(e) => set("fee", e.target.value)} />
        <TextInput label="Language" value={f.language} onChange={(e) => set("language", e.target.value)} />
        <TextInput label="Delivery type" value={f.deliveryType} onChange={(e) => set("deliveryType", e.target.value)} placeholder="Semester / Yearly" />
        <TextInput label="Delivery mode" value={f.deliveryMode} onChange={(e) => set("deliveryMode", e.target.value)} placeholder="On campus / Distance" />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-[12.5px] font-medium text-[#424245]">Linked degrees ({f.degreeIds.length})</p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-[12px] border border-black/[0.07] p-3">
            {d.degrees.map((deg) => (
              <Check key={deg.id} label={deg.shortName ? `${deg.shortName}: ${deg.title}` : deg.title} checked={f.degreeIds.includes(deg.id)} onChange={(v) => set("degreeIds", v ? [...f.degreeIds, deg.id] : f.degreeIds.filter((x) => x !== deg.id))} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12.5px] font-medium text-[#424245]">Awarding universities ({f.universityIds.length})</p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-[12px] border border-black/[0.07] p-3">
            {universities.map((u) => (
              <Check key={u.id} label={u.name} checked={f.universityIds.includes(u.id)} onChange={(v) => set("universityIds", v ? [...f.universityIds, u.id] : f.universityIds.filter((x) => x !== u.id))} />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextArea label="Eligibility criteria" value={f.eligibilityCriteria} onChange={(e) => set("eligibilityCriteria", e.target.value)} />
        <TextArea label="Curriculum (HTML)" value={f.curriculum} onChange={(e) => set("curriculum", e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveProgram(initial?.id ?? null, { ...f, slug: f.slug.trim() || undefined });
          onReport(r, initial ? "Programme updated." : "Programme created.");
          if (r.ok) onClose();
        }}>Save programme</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function AffiliationsTab() {
  const d = loadData();
  const universities = d.listings.filter((l) => l.kind === "university").sort((a, b) => a.name.localeCompare(b.name));
  const colleges = d.listings.filter((l) => l.kind === "college").sort((a, b) => a.name.localeCompare(b.name));
  const uniNameById = new Map(universities.map((u) => [publicIdForListing(u), u.name]));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title={`Universities (${universities.length})`} action={<Link href="/admin/organizations/new" className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">+ Add university</Link>}>
        <Table head={["University", "Affiliated colleges", ""]}>
          {universities.map((u) => {
            const uid = publicIdForListing(u);
            const count = colleges.filter((c) => (c.universityIds ?? []).includes(uid)).length;
            return (
              <tr key={u.id}>
                <td className="px-2 py-2.5 font-medium">{u.name}</td>
                <td className="px-2 py-2.5 tabular-nums">{count}</td>
                <td className="px-2 py-2.5 text-right"><Link href={`/admin/organizations/${u.id}`} className="font-medium text-[#1f3a93] hover:underline">Manage</Link></td>
              </tr>
            );
          })}
        </Table>
      </Card>
      <Card title={`Colleges (${colleges.length})`} action={<Link href="/admin/organizations" className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">All organizations →</Link>}>
        <p className="mb-3 text-[12.5px] text-[#6e7178]">Open any college and switch to <strong>Academic links</strong> to change its affiliated university, degrees, and programmes.</p>
        <div className="max-h-[480px] overflow-y-auto">
          <Table head={["College", "Affiliation", "Degrees", ""]}>
            {colleges.map((c) => (
              <tr key={c.id}>
                <td className="px-2 py-2.5 font-medium">{c.name}</td>
                <td className="px-2 py-2.5 text-[#424245]">{(c.universityIds ?? []).map((id) => uniNameById.get(id)).filter(Boolean).join(", ") || "Not listed"}</td>
                <td className="px-2 py-2.5 tabular-nums">{c.degreeIds?.length ?? 0}</td>
                <td className="px-2 py-2.5 text-right"><Link href={`/admin/organizations/${c.id}`} className="font-medium text-[#1f3a93] hover:underline">Links</Link></td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </div>
  );
}
