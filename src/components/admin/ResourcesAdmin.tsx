"use client";
// Phase 1.3 : Academic resource management:
// Study notes, Subjects, Syllabuses, Examination papers & model questions (with solutions),
// Scholarships, Entrance examinations, and Short courses.
// Enforces source and review/authenticity gates before publishing factual resources.
import { useState } from "react";
import { NOTE_LEVELS, NOTE_TYPES, PAPER_KINDS } from "@/lib/queries";
import {
  deleteResource,
  loadData,
  publicIdForListing,
  saveExam,
  saveExamPaper,
  saveScholarship,
  saveShortCourse,
  saveStudyNote,
  setSubjects,
  type AdminExam,
  type AdminExamPaper,
  type AdminScholarship,
  type AdminShortCourse,
  type AdminStudyNote,
  type ResourcePublishStatus,
  type ResourceReviewStatus,
} from "@/lib/admin-store";
import {
  Button,
  Card,
  Check,
  Empty,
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

const REVIEW_OPTIONS: { value: ResourceReviewStatus; label: string }[] = [
  { value: "draft", label: "Draft (not reviewed)" },
  { value: "pending_review", label: "Pending review" },
  { value: "reviewed", label: "Reviewed" },
];

const PUBLISH_OPTIONS: { value: ResourcePublishStatus; label: string }[] = [
  { value: "draft", label: "Draft (hidden)" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

const REVIEW_TONE: Record<ResourceReviewStatus, "green" | "amber" | "gray"> = {
  reviewed: "green",
  pending_review: "amber",
  draft: "gray",
};

const ALL_NOTE_TYPES = { ...NOTE_TYPES, syllabus: "Syllabus" };

export function ResourcesAdmin() {
  useAdminSync();
  const d = loadData();
  const [tab, setTab] = useState("notes");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const report = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Could not save." });

  const syllabuses = d.studyNotes.filter((n) => n.noteType === "syllabus");

  return (
    <>
      <PageTitle
        title="Resources"
        description="Manage study notes, subjects, syllabuses, examination papers, model questions, solutions, scholarships, entrance exams and short courses. Factual resources require a source and review status before publishing."
      />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Tabs
        items={[
          { id: "notes", label: `Study notes (${d.studyNotes.length})` },
          { id: "syllabuses", label: `Syllabuses (${syllabuses.length})` },
          { id: "papers", label: `Papers & models (${d.examPapers.length})` },
          { id: "scholarships", label: `Scholarships (${d.scholarships.length})` },
          { id: "exams", label: `Exams (${d.exams.length})` },
          { id: "courses", label: `Short courses (${d.shortCourses.length})` },
          { id: "subjects", label: `Subjects (${d.subjects.length})` },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "notes" && <NotesTab defaultType="chapter_note" onlySyllabus={false} onReport={report} />}
      {tab === "syllabuses" && <NotesTab defaultType="syllabus" onlySyllabus={true} onReport={report} />}
      {tab === "papers" && <PapersTab onReport={report} />}
      {tab === "scholarships" && <ScholarshipsTab onReport={report} />}
      {tab === "exams" && <ExamsTab onReport={report} />}
      {tab === "courses" && <ShortCoursesTab onReport={report} />}
      {tab === "subjects" && <SubjectsTab onReport={report} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Study notes & syllabuses                                             */
/* ------------------------------------------------------------------ */
function NotesTab({ defaultType, onlySyllabus, onReport }: { defaultType: string; onlySyllabus: boolean; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminStudyNote | "new" | null>(null);
  const rows = d.studyNotes.filter((n) => (onlySyllabus ? n.noteType === "syllabus" : true));

  return (
    <div className="space-y-5">
      <Card title={onlySyllabus ? "Syllabuses" : "Study notes"} action={<Button onClick={() => setEditing("new")}>{onlySyllabus ? "New syllabus" : "New note"}</Button>}>
        {rows.length === 0 ? (
          <Empty title={onlySyllabus ? "No syllabuses yet" : "No study notes yet"} text="Add an entry with its official curriculum reference and review status." />
        ) : (
          <Table head={["Title", "Level", "Subject", "Type", "Review", "Status", ""]}>
            {rows.map((n) => (
              <tr key={n.id}>
                <td className="px-2 py-2.5 font-medium">{n.title}</td>
                <td className="px-2 py-2.5 text-[#424245]">{n.educationLevel}</td>
                <td className="px-2 py-2.5 text-[#424245]">{n.subject}</td>
                <td className="px-2 py-2.5 text-[#424245]">{ALL_NOTE_TYPES[n.noteType as keyof typeof ALL_NOTE_TYPES] ?? n.noteType}</td>
                <td className="px-2 py-2.5"><Pill tone={REVIEW_TONE[n.reviewStatus]}>{n.reviewStatus.replace("_", " ")}</Pill></td>
                <td className="px-2 py-2.5"><Pill tone={n.status === "published" ? "green" : "gray"}>{n.status}</Pill></td>
                <td className="px-2 py-2.5 text-right whitespace-nowrap space-x-3">
                  <button type="button" onClick={() => setEditing(n)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                  <button type="button" onClick={() => { if (window.confirm(`Delete “${n.title}”?`)) { onReport(deleteResource("note", n.id), "Note deleted."); if (editing !== "new" && editing?.id === n.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && (
        <NoteForm key={editing === "new" ? `new-${defaultType}` : editing.id} initial={editing === "new" ? null : editing} defaultType={defaultType} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function NoteForm({ initial, defaultType, onClose, onReport }: { initial: AdminStudyNote | null; defaultType: string; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [educationLevel, setEducationLevel] = useState(initial?.educationLevel ?? "Higher Secondary (+2)");
  const [academicYear, setAcademicYear] = useState(initial?.academicYear ?? "Class 11");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [chapterNumber, setChapterNumber] = useState(initial?.chapterNumber ? String(initial.chapterNumber) : "");
  const [chapterTitle, setChapterTitle] = useState(initial?.chapterTitle ?? "");
  const [noteType, setNoteType] = useState(initial?.noteType ?? defaultType);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [sourceReference, setSourceReference] = useState(initial?.sourceReference ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [pdfUrl, setPdfUrl] = useState(initial?.pdfUrl ?? "");
  const [institutionId, setInstitutionId] = useState(initial?.institutionId ? String(initial.institutionId) : "");
  const [reviewStatus, setReviewStatus] = useState<ResourceReviewStatus>(initial?.reviewStatus ?? "draft");
  const [reviewerName, setReviewerName] = useState(initial?.reviewerName ?? "");
  const instOptions = loadData().listings
    .filter((l) => (l.kind === "college" || l.kind === "school" || l.kind === "preschool") && l.status !== "archived")
    .map((l) => ({ value: String(publicIdForListing(l)), label: l.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");

  return (
    <Card title={initial ? `Edit: ${initial.title}` : "New resource"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Select label="Education level" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} options={NOTE_LEVELS.map((l) => ({ value: l, label: l }))} />
        <TextInput label="Class / year" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="e.g. Class 12" />
        <TextInput label="Subject *" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Physics" />
        <TextInput label="Chapter number" type="number" value={chapterNumber} onChange={(e) => setChapterNumber(e.target.value)} />
        <TextInput label="Chapter title" value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)} />
        <Select label="Resource type" value={noteType} onChange={(e) => setNoteType(e.target.value)} options={Object.entries(ALL_NOTE_TYPES).map(([value, label]) => ({ value, label }))} />
        <Select label="Review status" value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as ResourceReviewStatus)} options={REVIEW_OPTIONS} />
        <Select label="Publication status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={PUBLISH_OPTIONS} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextInput label="Source / curriculum reference *" hint="required to publish" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} placeholder="e.g. NEB Class 11 Physics curriculum" />
        <TextInput label="Source URL" hint="https:// (optional)" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        <TextInput label="PDF link (optional)" hint="https:// or /uploads/..." value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} />
        <Select label="Linked institution (optional)" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)} options={[{ value: "", label: "General (not tied to one institution)" }, ...instOptions]} />
        {reviewStatus === "reviewed" && <TextInput label="Reviewer name / role" value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} />}
      </div>
      <div className="mt-4 grid gap-4">
        <TextArea label="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
        <TextArea label="Content (HTML)" value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveStudyNote(initial?.id ?? null, {
            title,
            educationLevel,
            academicYear,
            subject,
            chapterNumber: chapterNumber ? Number(chapterNumber) : null,
            chapterTitle,
            noteType,
            summary,
            content,
            keyConcepts: initial?.keyConcepts ?? [],
            formulas: initial?.formulas ?? [],
            questions: initial?.questions ?? [],
            sourceReference,
            sourceUrl,
            pdfUrl: pdfUrl.trim(),
            institutionId: institutionId ? Number(institutionId) : null,
            universityId: initial?.universityId ?? null,
            degreeId: initial?.degreeId ?? null,
            reviewStatus,
            reviewerName,
            status,
          });
          onReport(r, initial ? "Saved." : "Created.");
          if (r.ok) onClose();
        }}>Save</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Examination papers, model questions & solutions                      */
/* ------------------------------------------------------------------ */
function PapersTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminExamPaper | "new" | null>(null);
  const [kindFilter, setKindFilter] = useState("");
  const rows = d.examPapers.filter((p) => !kindFilter || p.paperKind === kindFilter);

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Authentic historical examination papers (<strong>past_paper</strong>) are strictly separated from model papers and sample question sets. A past paper cannot be published until its source, year, and authenticity verification note are confirmed.
      </Notice>
      <Card
        title="Examination papers & model sets"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Filter paper kind" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="rounded-[10px] border border-black/[0.12] bg-[#fbfbfa] px-3 py-2 text-[13px]">
              <option value="">All kinds</option>
              {Object.entries(PAPER_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <Button onClick={() => setEditing("new")}>New paper / model set</Button>
          </div>
        }
      >
        <Table head={["Title", "Kind", "Year", "Subject", "Solution", "Authenticity", "Status", ""]}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="px-2 py-2.5 font-medium">{p.title}</td>
              <td className="px-2 py-2.5"><Pill tone={p.paperKind === "past_paper" ? "blue" : "amber"}>{p.paperKind === "past_paper" ? "Past paper" : p.paperKind === "model_paper" ? "Model paper" : "Sample set"}</Pill></td>
              <td className="px-2 py-2.5 tabular-nums">{p.examYear}</td>
              <td className="px-2 py-2.5 text-[#424245]">{p.subject}</td>
              <td className="px-2 py-2.5 text-[#424245]">{p.hasSolution ? (p.solutionVerified ? "Verified" : "Unverified") : "None"}</td>
              <td className="px-2 py-2.5">{p.paperKind === "past_paper" ? (p.authenticityVerified ? <Pill tone="green">Confirmed</Pill> : <Pill tone="red">Unconfirmed</Pill>) : <span className="text-[12px] text-[#86868b]">Practice only</span>}</td>
              <td className="px-2 py-2.5"><Pill tone={p.status === "published" ? "green" : "gray"}>{p.status}</Pill></td>
              <td className="px-2 py-2.5 text-right whitespace-nowrap space-x-3">
                <button type="button" onClick={() => setEditing(p)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete “${p.title}”?`)) { onReport(deleteResource("paper", p.id), "Paper deleted."); if (editing !== "new" && editing?.id === p.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <PaperForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function PaperForm({ initial, onClose, onReport }: { initial: AdminExamPaper | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [paperKind, setPaperKind] = useState<AdminExamPaper["paperKind"]>(initial?.paperKind ?? "model_paper");
  const [educationLevel, setEducationLevel] = useState(initial?.educationLevel ?? "Higher Secondary (+2)");
  const [boardOrBody, setBoardOrBody] = useState(initial?.boardOrBody ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [examYear, setExamYear] = useState(String(initial?.examYear ?? 2026));
  const [examYearBs, setExamYearBs] = useState(initial?.examYearBs ?? "");
  const [examCycle, setExamCycle] = useState(initial?.examCycle ?? "Practice");
  const [fullMarks, setFullMarks] = useState(initial?.fullMarks ? String(initial.fullMarks) : "");
  const [passMarks, setPassMarks] = useState(initial?.passMarks ? String(initial.passMarks) : "");
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes ? String(initial.durationMinutes) : "");
  const [questionsContent, setQuestionsContent] = useState(initial?.questionsContent ?? "");
  const [hasSolution, setHasSolution] = useState(initial?.hasSolution ?? false);
  const [solutionContent, setSolutionContent] = useState(initial?.solutionContent ?? "");
  const [solutionVerified, setSolutionVerified] = useState(initial?.solutionVerified ?? false);
  const [sourceName, setSourceName] = useState(initial?.sourceName ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [pdfUrl, setPdfUrl] = useState(initial?.pdfUrl ?? "");
  const [solutionPdfUrl, setSolutionPdfUrl] = useState(initial?.solutionPdfUrl ?? "");
  const [authenticityVerified, setAuthenticityVerified] = useState(initial?.authenticityVerified ?? false);
  const [verificationNote, setVerificationNote] = useState(initial?.verificationNote ?? "");
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");

  return (
    <Card title={initial ? `Edit: ${initial.title}` : "New paper / model set"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Select label="Paper kind *" value={paperKind} onChange={(e) => setPaperKind(e.target.value as AdminExamPaper["paperKind"])} options={Object.entries(PAPER_KINDS).map(([value, label]) => ({ value, label }))} />
        <Select label="Education level" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} options={NOTE_LEVELS.map((l) => ({ value: l, label: l }))} />
        <TextInput label="Board / university" value={boardOrBody} onChange={(e) => setBoardOrBody(e.target.value)} placeholder="NEB / TU / IOE / MEC" />
        <TextInput label="Subject *" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <TextInput label="Exam year (AD) *" type="number" value={examYear} onChange={(e) => setExamYear(e.target.value)} />
        <TextInput label="BS year (optional)" value={examYearBs} onChange={(e) => setExamYearBs(e.target.value)} placeholder="e.g. 2082 BS" />
        <TextInput label="Cycle" value={examCycle} onChange={(e) => setExamCycle(e.target.value)} placeholder="Annual / Semester / Practice" />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={PUBLISH_OPTIONS} />
        <TextInput label="Full marks" type="number" value={fullMarks} onChange={(e) => setFullMarks(e.target.value)} />
        <TextInput label="Pass marks" type="number" value={passMarks} onChange={(e) => setPassMarks(e.target.value)} />
        <TextInput label="Duration (minutes)" type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextInput label="Source name *" value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder="e.g. Official board booklet or SARAS Editorial" />
        <TextInput label="Source URL" hint="https:// (optional)" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        <TextInput label="Paper PDF link (optional)" hint="https:// or /uploads/..." value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} />
        <TextInput label="Solution PDF link (optional)" hint="https:// or /uploads/..." value={solutionPdfUrl} onChange={(e) => setSolutionPdfUrl(e.target.value)} />
      </div>
      <div className="mt-4">
        <TextInput label="Verification / provenance note" hint={paperKind === "past_paper" ? "required to publish a past paper" : "optional"} value={verificationNote} onChange={(e) => setVerificationNote(e.target.value)} />
      </div>
      {paperKind === "past_paper" && (
        <div className="mt-4">
          <Check label="I confirm this is a genuine, lawfully sourced historical examination paper matching the year and board above" checked={authenticityVerified} onChange={setAuthenticityVerified} />
        </div>
      )}
      <div className="mt-4 grid gap-4">
        <TextArea label="Questions (HTML)" value={questionsContent} onChange={(e) => setQuestionsContent(e.target.value)} />
        <Check label="Include solution" checked={hasSolution} onChange={setHasSolution} />
        {hasSolution && (
          <>
            <TextArea label="Solution content (HTML)" value={solutionContent} onChange={(e) => setSolutionContent(e.target.value)} />
            <Check label="Solution verified by subject reviewer" checked={solutionVerified} onChange={setSolutionVerified} />
          </>
        )}
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveExamPaper(initial?.id ?? null, {
            title,
            paperKind,
            educationLevel,
            boardOrBody,
            subject,
            examYear: Number(examYear) || 0,
            examYearBs,
            examCycle,
            fullMarks: fullMarks ? Number(fullMarks) : null,
            passMarks: passMarks ? Number(passMarks) : null,
            durationMinutes: durationMinutes ? Number(durationMinutes) : null,
            questionsContent,
            hasSolution,
            solutionContent,
            solutionVerified,
            sourceName,
            sourceUrl,
            pdfUrl: pdfUrl.trim(),
            solutionPdfUrl: solutionPdfUrl.trim(),
            institutionId: initial?.institutionId ?? null,
            universityId: initial?.universityId ?? null,
            degreeId: initial?.degreeId ?? null,
            examId: initial?.examId ?? null,
            authenticityVerified,
            verificationNote,
            status,
          });
          onReport(r, initial ? "Paper saved." : "Paper created.");
          if (r.ok) onClose();
        }}>Save paper</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Scholarships, Exams, Short Courses, Subjects                         */
/* ------------------------------------------------------------------ */
function ScholarshipsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminScholarship | "new" | null>(null);
  return (
    <div className="space-y-5">
      <Card title="Scholarships" action={<Button onClick={() => setEditing("new")}>New scholarship</Button>}>
        <Table head={["Name", "Category", "Deadline", "Review", "Status", ""]}>
          {d.scholarships.map((sc) => (
            <tr key={sc.id}>
              <td className="px-2 py-2.5 font-medium">{sc.name}</td>
              <td className="px-2 py-2.5 text-[#424245]">{sc.category || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{sc.applicationDeadline || "Confirm notice"}</td>
              <td className="px-2 py-2.5"><Pill tone={REVIEW_TONE[sc.reviewStatus]}>{sc.reviewStatus.replace("_", " ")}</Pill></td>
              <td className="px-2 py-2.5"><Pill tone={sc.status === "published" ? "green" : "gray"}>{sc.status}</Pill></td>
              <td className="px-2 py-2.5 text-right whitespace-nowrap space-x-3">
                <button type="button" onClick={() => setEditing(sc)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete “${sc.name}”?`)) { onReport(deleteResource("scholarship", sc.id), "Scholarship deleted."); if (editing !== "new" && editing?.id === sc.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <ScholarshipForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function ScholarshipForm({ initial, onClose, onReport }: { initial: AdminScholarship | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [applicationDeadline, setApplicationDeadline] = useState(initial?.applicationDeadline ?? "");
  const [contactInfo, setContactInfo] = useState(initial?.contactInfo ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sourceReference, setSourceReference] = useState(initial?.sourceReference ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [reviewStatus, setReviewStatus] = useState<ResourceReviewStatus>(initial?.reviewStatus ?? "draft");
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");
  return (
    <Card title={initial ? `Edit: ${initial.name}` : "New scholarship"}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Scholarship name *" value={name} onChange={(e) => setName(e.target.value)} />
        <TextInput label="Category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Government / University / Study Abroad" />
        <TextInput label="Award / amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <TextInput label="Application deadline" value={applicationDeadline} onChange={(e) => setApplicationDeadline(e.target.value)} placeholder="YYYY-MM-DD or leave blank" />
        <TextInput label="Source / official notice *" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} />
        <TextInput label="Source URL" hint="https://" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        <Select label="Review status" value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as ResourceReviewStatus)} options={REVIEW_OPTIONS} />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={PUBLISH_OPTIONS} />
      </div>
      <div className="mt-4 grid gap-4">
        <TextInput label="Provider contact info" value={contactInfo} onChange={(e) => setContactInfo(e.target.value)} />
        <TextArea label="Description (HTML)" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveScholarship(initial?.id ?? null, { name, category, amount, applicationDeadline, contactInfo, description, sourceReference, sourceUrl, reviewStatus, status, orderNo: initial?.orderNo ?? 20 });
          onReport(r, initial ? "Scholarship saved." : "Scholarship created.");
          if (r.ok) onClose();
        }}>Save scholarship</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function ExamsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminExam | "new" | null>(null);
  return (
    <div className="space-y-5">
      <Card title="Entrance & board examinations" action={<Button onClick={() => setEditing("new")}>New exam</Button>}>
        <Table head={["Title", "Conducted by", "Exam date", "Review", "Status", ""]}>
          {d.exams.map((e) => (
            <tr key={e.id}>
              <td className="px-2 py-2.5 font-medium">{e.title}</td>
              <td className="px-2 py-2.5 text-[#424245]">{e.conductedBy || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{e.examDate || "Not listed"}</td>
              <td className="px-2 py-2.5"><Pill tone={REVIEW_TONE[e.reviewStatus]}>{e.reviewStatus.replace("_", " ")}</Pill></td>
              <td className="px-2 py-2.5"><Pill tone={e.status === "published" ? "green" : "gray"}>{e.status}</Pill></td>
              <td className="px-2 py-2.5 text-right whitespace-nowrap space-x-3">
                <button type="button" onClick={() => setEditing(e)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete “${e.title}”?`)) { onReport(deleteResource("exam", e.id), "Examination deleted."); if (editing !== "new" && editing?.id === e.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <ExamForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function ExamForm({ initial, onClose, onReport }: { initial: AdminExam | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [conductedBy, setConductedBy] = useState(initial?.conductedBy ?? "");
  const [categoryName, setCategoryName] = useState(initial?.categoryName ?? "");
  const [levelName, setLevelName] = useState(initial?.levelName ?? "Bachelor's");
  const [examDate, setExamDate] = useState(initial?.examDate ?? "");
  const [openingDate, setOpeningDate] = useState(initial?.openingDate ?? "");
  const [closingDate, setClosingDate] = useState(initial?.closingDate ?? "");
  const [fullMarks, setFullMarks] = useState(initial?.fullMarks ?? "");
  const [duration, setDuration] = useState(initial?.duration ?? "");
  const [normalFee, setNormalFee] = useState(initial?.normalFee ?? "");
  const [examStatus, setExamStatus] = useState(initial?.examStatus ?? "");
  const [syllabus, setSyllabus] = useState(initial?.syllabus ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sourceReference, setSourceReference] = useState(initial?.sourceReference ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [reviewStatus, setReviewStatus] = useState<ResourceReviewStatus>(initial?.reviewStatus ?? "draft");
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");

  return (
    <Card title={initial ? `Edit: ${initial.title}` : "New examination"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Exam title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Conducted by" value={conductedBy} onChange={(e) => setConductedBy(e.target.value)} />
        <TextInput label="Category" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
        <TextInput label="Level" value={levelName} onChange={(e) => setLevelName(e.target.value)} />
        <TextInput label="Form opens" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
        <TextInput label="Form closes" value={closingDate} onChange={(e) => setClosingDate(e.target.value)} />
        <TextInput label="Exam date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        <TextInput label="Full marks" value={fullMarks} onChange={(e) => setFullMarks(e.target.value)} />
        <TextInput label="Duration" value={duration} onChange={(e) => setDuration(e.target.value)} />
        <TextInput label="Normal fee" value={normalFee} onChange={(e) => setNormalFee(e.target.value)} />
        <Select label="Review status" value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as ResourceReviewStatus)} options={REVIEW_OPTIONS} />
        <Select label="Publication status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={PUBLISH_OPTIONS} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextInput label="Source / official notice *" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} />
        <TextInput label="Source URL" hint="https://" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        <TextInput label="Display status" value={examStatus} onChange={(e) => setExamStatus(e.target.value)} placeholder="Check official notice" />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextArea label="Syllabus notes" value={syllabus} onChange={(e) => setSyllabus(e.target.value)} />
        <TextArea label="Description (HTML)" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveExam(initial?.id ?? null, { title, conductedBy, categoryName, levelName, examDate, openingDate, closingDate, fullMarks, duration, normalFee, examStatus, syllabus, description, sourceReference, sourceUrl, reviewStatus, status });
          onReport(r, initial ? "Exam saved." : "Exam created.");
          if (r.ok) onClose();
        }}>Save exam</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function ShortCoursesTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [editing, setEditing] = useState<AdminShortCourse | "new" | null>(null);
  return (
    <div className="space-y-5">
      <Card title="Short courses" action={<Button onClick={() => setEditing("new")}>New short course</Button>}>
        <Table head={["Title", "Type", "Duration", "Provider", "Review", "Status", ""]}>
          {d.shortCourses.map((c) => (
            <tr key={c.id}>
              <td className="px-2 py-2.5 font-medium">{c.title}</td>
              <td className="px-2 py-2.5 text-[#424245]">{c.courseType || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{c.duration || "Not listed"}</td>
              <td className="px-2 py-2.5 text-[#424245]">{c.institutionName || "Not listed"}</td>
              <td className="px-2 py-2.5"><Pill tone={REVIEW_TONE[c.reviewStatus]}>{c.reviewStatus.replace("_", " ")}</Pill></td>
              <td className="px-2 py-2.5"><Pill tone={c.status === "published" ? "green" : "gray"}>{c.status}</Pill></td>
              <td className="px-2 py-2.5 text-right whitespace-nowrap space-x-3">
                <button type="button" onClick={() => setEditing(c)} className="font-medium text-[#1f3a93] hover:underline">Edit</button>
                <button type="button" onClick={() => { if (window.confirm(`Delete “${c.title}”?`)) { onReport(deleteResource("shortCourse", c.id), "Short course deleted."); if (editing !== "new" && editing?.id === c.id) setEditing(null); } }} className="font-medium text-[#9b1c1c] hover:underline">Delete</button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && (
        <ShortCourseForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onReport={onReport} />
      )}
    </div>
  );
}

function ShortCourseForm({ initial, onClose, onReport }: { initial: AdminShortCourse | null; onClose: () => void; onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [courseType, setCourseType] = useState(initial?.courseType ?? "");
  const [duration, setDuration] = useState(initial?.duration ?? "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [institutionName, setInstitutionName] = useState(initial?.institutionName ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [sourceReference, setSourceReference] = useState(initial?.sourceReference ?? "");
  const [reviewStatus, setReviewStatus] = useState<ResourceReviewStatus>(initial?.reviewStatus ?? "draft");
  const [status, setStatus] = useState<ResourcePublishStatus>(initial?.status ?? "draft");
  return (
    <Card title={initial ? `Edit: ${initial.title}` : "New short course"}>
      <div className="grid gap-4 md:grid-cols-3">
        <TextInput label="Course title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Category / type" value={courseType} onChange={(e) => setCourseType(e.target.value)} />
        <TextInput label="Duration" value={duration} onChange={(e) => setDuration(e.target.value)} />
        <TextInput label="Fee" value={price} onChange={(e) => setPrice(e.target.value)} />
        <TextInput label="Provider name" value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} />
        <TextInput label="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
        <TextInput label="Source reference *" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} />
        <Select label="Review status" value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value as ResourceReviewStatus)} options={REVIEW_OPTIONS} />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ResourcePublishStatus)} options={PUBLISH_OPTIONS} />
      </div>
      <div className="mt-4 grid gap-4">
        <TextArea label="Description (HTML)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <TextArea label="Content (HTML)" value={content} onChange={(e) => setContent(e.target.value)} />
        <Check label="Featured short course" checked={isFeatured} onChange={setIsFeatured} />
      </div>
      <div className="mt-5 flex gap-3">
        <Button onClick={() => {
          const r = saveShortCourse(initial?.id ?? null, { title, courseType, duration, price, institutionName, location, description, content, isFeatured, sourceReference, reviewStatus, status });
          onReport(r, initial ? "Short course saved." : "Short course created.");
          if (r.ok) onClose();
        }}>Save course</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Card>
  );
}

function SubjectsTab({ onReport }: { onReport: (r: { ok: boolean; error?: string }, ok: string) => void }) {
  const d = loadData();
  const [text, setText] = useState(d.subjects.join("\n"));
  return (
    <Card title="Subjects">
      <p className="mb-3 text-[13px] text-[#6e7178]">Standard subject names used across study notes, syllabuses and examination papers.</p>
      <TextArea label="One subject per line" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-4">
        <Button onClick={() => onReport(setSubjects(text.split("\n")), "Subjects saved.")}>Save subjects</Button>
      </div>
    </Card>
  );
}
