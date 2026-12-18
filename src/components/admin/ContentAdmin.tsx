"use client";
// Phase 1.4 : Homepage and CMS management:
// Homepage sections (visibility, order, copy, limits, course selection, featured picks),
// FAQs, CMS editorial guides (/p/[slug]), Legal & trust pages, and Categories.
import { useState } from "react";
import Link from "@/shims/next-link";
import { getLandingSections, type LandingSectionData } from "@/lib/landing-cms";
import { PreviewFrame, sitePreviewUrl } from "@/components/admin/PreviewFrame";
import { getSiteConfig } from "@/lib/queries";
import { LEGAL_PAGES } from "@/lib/site";
import {
  deleteResource,
  discardLandingSectionDraft,
  loadData,
  saveCmsPage,
  saveFaqs,
  saveLandingSection,
  saveLandingSectionDraft,
  setCategories,
  setSettings,
  type AdminCmsPage,
  type LandingSectionOverride,
  type ResourcePublishStatus,
} from "@/lib/admin-store";
import {
  Button,
  Card,
  Check,
  ImageField,
  Notice,
  PageTitle,
  Pill,
  Select,
  Table,
  Tabs,
  TextArea,
  TextInput,
  useAdminSync,
} from "@/components/admin/ui";

export function ContentAdmin() {
  useAdminSync();
  const [tab, setTab] = useState("homepage");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const report = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Could not save." });
  const d = loadData();

  return (
    <>
      <PageTitle
        title="Website content"
        description="Manage existing homepage sections, Suggested Colleges by Course, FAQs, CMS guide pages, legal & trust pages, and categories: using the existing layout and design."
        action={<Link href="/admin/advertising" className="chip">Manage homepage banners →</Link>}
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Tabs
        items={[
          { id: "homepage", label: "Homepage sections" },
          { id: "faqs", label: `FAQs (${d.faqs.length})` },
          { id: "guides", label: `CMS guides (${d.cmsPages.length})` },
          { id: "legal", label: `Legal & trust (${Object.keys(LEGAL_PAGES).length})` },
          { id: "categories", label: "Categories" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "homepage" && <HomepageSectionsTab onReport={report} />}
      {tab === "faqs" && <FaqsTab onReport={report} />}
      {tab === "guides" && <GuidesTab onReport={report} />}
      {tab === "legal" && <LegalTab onReport={report} />}
      {tab === "categories" && <InlineCategoriesTab onReport={report} />}
    </>
  );
}

function HomepageSectionsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const sections = getLandingSections(true);
  const [editing, setEditing] = useState<LandingSectionData | null>(null);

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Toggle visibility, reorder, edit copy, choose which degrees appear in <strong>Suggested Colleges by Course</strong>, or enable/configure <strong>Featured Universities</strong>. Promotional banners are managed in <strong>Advertising</strong> (with approval and payment checks).
      </Notice>
      <Card title="Homepage sections">
        <Table head={["Order", "Section", "Heading", "Status", ""]}>
          {sections.map((sec) => (
            <tr key={sec.key}>
              <td className="px-2 py-2.5 tabular-nums text-[#6e7178]">{sec.sortOrder}</td>
              <td className="px-2 py-2.5 font-medium">{sec.label}</td>
              <td className="px-2 py-2.5 text-[#424245]">{sec.title || sec.eyebrow || "Not listed"}</td>
              <td className="px-2 py-2.5">
                <Pill tone={sec.isVisible ? "green" : "gray"}>{sec.isVisible ? "Visible" : "Hidden"}</Pill>{" "}{loadData().landingSectionDrafts?.[sec.key] && <Pill tone="amber">Draft saved</Pill>}
              </td>
              <td className="px-2 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => {
                    const sectionDraft = loadData().landingSectionDrafts?.[sec.key];
                    setEditing(sectionDraft ? ({ ...sec, ...sectionDraft } as LandingSectionData) : sec);
                  }}
                  className="font-medium text-[#1f3a93] hover:underline"
                >
                  Edit
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <SectionEditor key={editing.key} section={editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function SectionEditor({ section, onClose, onReport }: { section: LandingSectionData; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [eyebrow, setEyebrow] = useState(section.eyebrow);
  const [title, setTitle] = useState(section.title);
  const [titleLine2, setTitleLine2] = useState(section.titleLine2);
  const [subtitle, setSubtitle] = useState(section.subtitle);
  const [primaryCtaLabel, setPrimaryCtaLabel] = useState(section.primaryCtaLabel);
  const [primaryCtaHref, setPrimaryCtaHref] = useState(section.primaryCtaHref);
  const [secondaryCtaLabel, setSecondaryCtaLabel] = useState(section.secondaryCtaLabel);
  const [secondaryCtaHref, setSecondaryCtaHref] = useState(section.secondaryCtaHref);
  const [imageUrl, setImageUrl] = useState(section.imageUrl);
  const [imageAlt, setImageAlt] = useState(section.imageAlt);
  const [isVisible, setIsVisible] = useState(section.isVisible);
  const [sortOrder, setSortOrder] = useState(String(section.sortOrder));
  const [limit, setLimit] = useState(String(section.config.limit ?? ""));
  const [collegesPerCourse, setCollegesPerCourse] = useState(String(section.config.collegesPerCourse ?? 5));
  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    Array.isArray(section.config.courses) ? (section.config.courses as string[]) : [],
  );
  const [methodologyNote, setMethodologyNote] = useState(typeof section.config.methodologyNote === "string" ? section.config.methodologyNote : "");
  const [showScholarships, setShowScholarships] = useState(section.config.showScholarships !== false);
  const [showJobs, setShowJobs] = useState(section.config.showJobs !== false);
  const [showExams, setShowExams] = useState(section.config.showExams !== false);

  const hasLimit = ["featured_colleges", "featured_universities", "suggested_schools", "featured_schools", "disciplines", "degrees_rail", "marquee"].includes(section.key);

  const draft = loadData().landingSectionDrafts?.[section.key] ?? null;
  const [previewOpen, setPreviewOpen] = useState(false);

  const buildOverride = (): LandingSectionOverride => {
    const config: Record<string, unknown> = { ...section.config };
    if (hasLimit && limit) config.limit = Number(limit);
    if (section.key === "top_colleges_by_course") {
      config.courses = selectedCourses;
      config.maxCourses = Math.max(1, selectedCourses.length || 6);
      config.collegesPerCourse = Math.max(1, Math.min(6, Number(collegesPerCourse) || 5));
      if (methodologyNote.trim()) config.methodologyNote = methodologyNote.trim();
    }
    if (section.key === "ledger") {
      config.showScholarships = showScholarships;
      config.showJobs = showJobs;
      config.showExams = showExams;
    }
    return {
      key: section.key,
      label: section.label,
      eyebrow,
      title,
      titleLine2,
      subtitle,
      primaryCtaLabel,
      primaryCtaHref,
      secondaryCtaLabel,
      secondaryCtaHref,
      imageUrl,
      imageAlt,
      isVisible,
      sortOrder: Number(sortOrder) || section.sortOrder,
      config,
    };
  };

  const save = () => {
    const r = saveLandingSection(buildOverride());
    if (r.ok) discardLandingSectionDraft(section.key);
    onReport(r, `Homepage section “${section.label}” published.`);
    if (r.ok) onClose();
  };

  const saveDraft = () => {
    const r = saveLandingSectionDraft(buildOverride());
    onReport(r, `Draft saved for “${section.label}”. Use Preview to check it before publishing.`);
    if (r.ok) onClose();
  };

  const previewDraft = () => {
    const r = saveLandingSectionDraft(buildOverride());
    if (!r.ok) {
      onReport(r, "Could not save the draft for preview.");
      return;
    }
    setPreviewOpen(true);
  };

  return (
    <Card title={`Edit section: ${section.label}`}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Eyebrow" value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
        <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Sort order" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        {section.key === "hero" && <TextInput label="Title line 2" value={titleLine2} onChange={(e) => setTitleLine2(e.target.value)} />}
        {hasLimit && <TextInput label={section.key === "suggested_schools" ? "Schools shown per category (1-6)" : "Items shown (limit)"} type="number" min={1} max={400} value={limit} onChange={(e) => setLimit(e.target.value)} />}
      </div>
      <div className="mt-4"><TextArea label="Subtitle / description" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} /></div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextInput label="Primary CTA label" value={primaryCtaLabel} onChange={(e) => setPrimaryCtaLabel(e.target.value)} />
        <TextInput label="Primary CTA link" value={primaryCtaHref} onChange={(e) => setPrimaryCtaHref(e.target.value)} />
        <TextInput label="Secondary CTA label" value={secondaryCtaLabel} onChange={(e) => setSecondaryCtaLabel(e.target.value)} />
        <TextInput label="Secondary CTA link" value={secondaryCtaHref} onChange={(e) => setSecondaryCtaHref(e.target.value)} />
      </div>

      {(section.key === "hero" || section.key === "workspace_tools" || Boolean(section.imageUrl)) && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <ImageField
            label="Section photograph"
            value={imageUrl || null}
            onChange={(value) => setImageUrl(value ?? "")}
            hint="JPG, PNG or WebP. Saved drafts appear only in the admin preview until published."
          />
          <TextInput label="Photograph alternative text" value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} />
        </div>
      )}

      {section.key === "top_colleges_by_course" && (
        <div className="mt-5 space-y-4 rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4">
          <div className="max-w-xs">
            <TextInput label="Colleges shown per course (1–6)" type="number" min={1} max={6} value={collegesPerCourse} onChange={(e) => setCollegesPerCourse(e.target.value)} />
          </div>
          <div>
            <p className="mb-2 text-[12.5px] font-medium text-[#424245]">Courses displayed ({selectedCourses.length})</p>
            <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {d.degrees.map((deg) => (
                <Check
                  key={deg.id}
                  label={deg.shortName ? `${deg.shortName}: ${deg.title}` : deg.title}
                  checked={selectedCourses.includes(deg.title)}
                  onChange={(v) => setSelectedCourses((prev) => (v ? [...prev, deg.title] : prev.filter((x) => x !== deg.title)))}
                />
              ))}
            </div>
          </div>
          <TextArea label="Methodology note (shown under cards)" value={methodologyNote} onChange={(e) => setMethodologyNote(e.target.value)} />
        </div>
      )}

      {section.key === "ledger" && (
        <div className="mt-4 flex flex-wrap gap-5">
          <Check label="Show entrance exams column" checked={showExams} onChange={setShowExams} />
          <Check label="Show scholarships column" checked={showScholarships} onChange={setShowScholarships} />
          <Check label="Show student jobs column" checked={showJobs} onChange={setShowJobs} />
        </div>
      )}

      <div className="mt-4">
        <Check label="Section visible on homepage" checked={isVisible} onChange={setIsVisible} />
      </div>
      {draft && (
        <div className="mt-4">
          <Notice kind="info">An unpublished draft is saved for this section. Preview shows the draft exactly as it would look; Publish replaces the live section.</Notice>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={save}>Publish section</Button>
        <Button variant="secondary" onClick={saveDraft}>Save draft</Button>
        <Button variant="secondary" onClick={previewDraft}>Preview draft</Button>
        {draft && (
          <button
            type="button"
            className="text-[13px] font-medium text-[#9b1c1c] hover:underline"
            onClick={() => {
              const r = discardLandingSectionDraft(section.key);
              onReport(r, "Draft discarded.");
              if (r.ok) onClose();
            }}
          >
            Discard draft
          </button>
        )}
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
      {previewOpen && (
        <PreviewFrame title={`Homepage preview: ${section.label}`} src={sitePreviewUrl("/?preview=1")} onClose={() => setPreviewOpen(false)} />
      )}
    </Card>
  );
}

function FaqsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [items, setItems] = useState<{ question: string; answer: string }[]>(() => loadData().faqs.map((f) => ({ ...f })));
  const update = (i: number, field: "question" | "answer", val: string) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, [field]: val } : it)));

  return (
    <Card title="Frequently asked questions" action={<Button variant="secondary" onClick={() => setItems((p) => [...p, { question: "", answer: "<p></p>" }])}>+ Add FAQ</Button>}>
      <div className="space-y-4">
        {items.map((f, i) => (
          <div key={i} className="rounded-[12px] border border-black/[0.07] bg-[#fbfbfa] p-4 space-y-3">
            <TextInput label={`Question ${i + 1}`} value={f.question} onChange={(e) => update(i, "question", e.target.value)} />
            <TextArea label="Answer (HTML)" value={f.answer} onChange={(e) => update(i, "answer", e.target.value)} />
            <button type="button" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))} className="text-[12px] font-medium text-[#9b1c1c] hover:underline">Remove</button>
          </div>
        ))}
      </div>
      <div className="mt-5">
        <Button onClick={() => onReport(saveFaqs(items), "FAQs saved and published.")}>Save FAQs</Button>
      </div>
    </Card>
  );
}

function GuidesTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminCmsPage | "new" | null>(null);
  return (
    <div className="space-y-5">
      <Card title="CMS guide pages (/p/[slug])" action={<Button onClick={() => setEditing("new")}>New guide page</Button>}>
        <Table head={["Title", "URL", "Status", ""]}>
          {d.cmsPages.map((p) => (
            <tr key={p.id}>
              <td className="px-2 py-2.5 font-medium">{p.title}</td>
              <td className="px-2 py-2.5 font-mono text-[12px] text-[#6e7178]">/p/{p.slug}</td>
              <td className="px-2 py-2.5"><Pill tone={p.status === "published" ? "green" : "gray"}>{p.status}</Pill></td>
              <td className="px-2 py-2.5 text-right space-x-3">
                <Link href={`/p/${p.slug}`} className="text-[#424245] hover:underline">View ↗</Link>
                <button type="button" onClick={() => setEditing(p)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete guide “${p.title}”?`)) { onReport(deleteResource("cmsPage", p.id), "Guide deleted."); if (editing !== "new" && editing?.id === p.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <GuideForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function GuideForm({ initial, onClose, onReport }: { initial: AdminCmsPage | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [eyebrow, setEyebrow] = useState(initial?.eyebrow ?? "SARAS Guide");
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? "");
  const [metaDescription, setMetaDescription] = useState(initial?.metaDescription ?? "");
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");
  const [bodyHtml, setBodyHtml] = useState(() => {
    if (!initial) return "<p>Write original, reviewed guidance here.</p>";
    const firstRich = initial.blocks.find((b) => b.type === "rich_text");
    return firstRich && "body" in firstRich ? String(firstRich.body ?? "") : "";
  });

  return (
    <Card title={initial ? `Edit guide: ${initial.title}` : "New guide page"}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Eyebrow" value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
        <TextInput label="Subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={[
          { value: "draft", label: "Draft" },
          { value: "published", label: "Published" },
          { value: "archived", label: "Archived" },
        ]} />
      </div>
      <div className="mt-4 grid gap-4">
        <TextInput label="Meta description" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} />
        <TextArea label="Main body HTML (preserves other blocks on existing pages)" value={bodyHtml} onChange={(e) => setBodyHtml(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const blocks = initial ? [...initial.blocks] : [];
          const idx = blocks.findIndex((b) => b.type === "rich_text");
          if (idx >= 0) blocks[idx] = { ...blocks[idx], body: bodyHtml };
          else blocks.unshift({ id: "intro", type: "rich_text", body: bodyHtml });
          const r = saveCmsPage(initial?.id ?? null, {
            title,
            eyebrow,
            subtitle,
            heroImage: initial?.heroImage ?? "/images/edu-campus-life.jpg",
            heroImageAlt: initial?.heroImageAlt ?? title,
            metaTitle: initial?.metaTitle ?? "",
            metaDescription: metaDescription || subtitle || title,
            keywords: initial?.keywords ?? [],
            noIndex: initial?.noIndex ?? false,
            blocks,
            status,
          });
          onReport(r, initial ? "Guide updated." : "Guide created.");
          if (r.ok) onClose();
        }}>Save guide</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function LegalTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const entries = Object.entries(LEGAL_PAGES);
  const [selectedSlug, setSelectedSlug] = useState(entries[0][0]);
  const meta = LEGAL_PAGES[selectedSlug];
  const cfg = getSiteConfig();
  const [html, setHtml] = useState(cfg[meta.configKey] ?? "");

  const choose = (slug: string) => {
    setSelectedSlug(slug);
    setHtml(getSiteConfig()[LEGAL_PAGES[slug].configKey] ?? "");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[0.4fr_0.6fr]">
      <Card title="Legal & trust pages">
        <ul className="divide-y divide-black/[0.06]">
          {entries.map(([slug, info]) => (
            <li key={slug}>
              <button type="button" onClick={() => choose(slug)} className={`flex w-full items-center justify-between py-2.5 text-left text-[13.5px] ${selectedSlug === slug ? "font-semibold text-[#1f3a93]" : "text-[#424245]"}`}>
                <span>{info.title}</span>
                <span aria-hidden>›</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={meta.title} action={<Link href={`/${selectedSlug}`} className="text-[12.5px] font-medium text-[#1f3a93] hover:underline">Open page ↗</Link>}>
        <p className="mb-3 text-[12.5px] text-[#6e7178]">These pages are working drafts written in plain language. Have a qualified Nepal lawyer review them before commercial launch.</p>
        <TextArea label="HTML body" rows={14} value={html} onChange={(e) => setHtml(e.target.value)} />
        <div className="mt-4">
          <Button onClick={() => onReport(setSettings({ [meta.configKey]: html }), `${meta.title} saved.`)}>Save page</Button>
        </div>
      </Card>
    </div>
  );
}

function InlineCategoriesTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [org, setOrg] = useState(d.categories.org.join("\n"));
  const [job, setJob] = useState(d.categories.job.join("\n"));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Organization categories">
        <TextArea label="One per line" value={org} onChange={(e) => setOrg(e.target.value)} />
        <div className="mt-4"><Button onClick={() => onReport(setCategories("org", org.split("\n")), "Organization categories saved.")}>Save</Button></div>
      </Card>
      <Card title="Job categories">
        <TextArea label="One per line" value={job} onChange={(e) => setJob(e.target.value)} />
        <div className="mt-4"><Button onClick={() => onReport(setCategories("job", job.split("\n")), "Job categories saved.")}>Save</Button></div>
      </Card>
    </div>
  );
}
