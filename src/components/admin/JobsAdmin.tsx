"use client";
// Jobs & internships: create, edit, review, sponsor, expire and archive job listings.
import { useState } from "react";
import { useRouter } from "@/shims/next-navigation";
import Link from "@/shims/next-link";
import { ALL_DISTRICTS } from "@/lib/nepal";
import { isJobLive, listListings, loadData, reviewJob, saveJob, setJobStatus, todayStr, type Job } from "@/lib/admin-store";
import { Button, Card, Check, Empty, Notice, PageTitle, Pill, Select, Table, TextArea, TextInput, fmtDate, useAdminSync } from "@/components/admin/ui";

const JOB_TYPES = ["Internship", "Part-Time", "Full-Time", "Fellowship", "Contract"] as const;
const WORK_MODES = ["On-site", "Remote", "Hybrid"] as const;

export function JobList() {
  useAdminSync();
  const router = useRouter();
  const jobs = loadData().jobs;
  const today = todayStr();
  return (
    <>
      <PageTitle
        title="Jobs & internships"
        description="Create and review job listings. A job is public only when it is published, approved by the Super Admin and not past its deadline."
        action={<Button onClick={() => router.push("/admin/jobs/new")}>New job</Button>}
      />
      <Card>
        {jobs.length === 0 ? (
          <Empty title="No job listings yet" text="Add internships and jobs. Only employers you have verified should be listed." />
        ) : (
          <Table head={["Title", "Employer", "Type", "Deadline", "Review", "Status", "Public", ""]}>
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="px-2 py-3 font-medium">
                  {j.title}
                  {j.isSample && <span className="ml-2"><Pill tone="blue">Sample</Pill></span>}
                  {j.sponsored && <span className="ml-2"><Pill tone="amber">Sponsored</Pill></span>}
                </td>
                <td className="px-2 py-3 text-[#424245]">{j.employerName || "Not listed"}</td>
                <td className="px-2 py-3 text-[#424245]">{j.jobType}</td>
                <td className={`px-2 py-3 ${j.deadline && j.deadline < today ? "text-[#9b1c1c]" : "text-[#424245]"}`}>{fmtDate(j.deadline)}{j.deadline && j.deadline < today ? " (expired)" : ""}</td>
                <td className="px-2 py-3"><Pill tone={j.review === "approved" ? "green" : j.review === "rejected" ? "red" : "amber"}>{j.review}</Pill></td>
                <td className="px-2 py-3"><Pill tone={j.status === "published" ? "green" : "gray"}>{j.status}</Pill></td>
                <td className="px-2 py-3">{isJobLive(j, today) ? (j.isSample ? <Pill tone="blue">Preview</Pill> : <Pill tone="green">Live</Pill>) : <span className="text-[#86868b]">Not live</span>}</td>
                <td className="px-2 py-3 text-right"><Link href={`/admin/jobs/${j.id}`} className="font-medium text-[#1f3a93] hover:underline">Manage</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

type JobForm = Omit<Job, "id" | "num" | "slug" | "createdAt" | "updatedAt" | "review"> & { slug: string };

function emptyJob(): JobForm {
  return {
    title: "",
    slug: "",
    employerId: null,
    employerName: "",
    category: "",
    jobType: "Internship",
    workMode: "On-site",
    district: "",
    stipend: "",
    experience: "",
    description: "",
    applyUrl: "",
    applyEmail: "",
    deadline: null,
    status: "draft",
    sponsored: false,
  };
}

export function JobForm({ job }: { job?: Job }) {
  const router = useRouter();
  const [f, setF] = useState<JobForm>(() => (job ? { ...job, slug: "" } : emptyJob()));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const data = loadData();
  const employers = listListings().filter((l) => l.kind === "employer" || l.kind === "other");
  const set = <K extends keyof JobForm>(k: K, v: JobForm[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = () => {
    setError("");
    setSaved("");
    const emp = employers.find((e) => e.id === f.employerId);
    const res = saveJob(job?.id ?? null, {
      ...f,
      employerName: emp ? emp.name : f.employerName.trim(),
      title: f.title.trim(),
      stipend: f.stipend.trim(),
      experience: f.experience.trim(),
      description: f.description.trim(),
      applyUrl: f.applyUrl.trim(),
      applyEmail: f.applyEmail.trim(),
      slug: f.slug.trim() || undefined,
    } as JobForm);
    if (!res.ok) {
      setError(res.error ?? "Could not save.");
      return;
    }
    if (job) setSaved("Saved. Changes return to review before they are public again.");
    else router.push("/admin/jobs");
  };

  return (
    <>
      <PageTitle title={job ? job.title : "New job listing"} description="Edited jobs return to review before they appear again." action={<Link href="/admin/jobs" className="text-[13px] font-medium text-[#1f3a93] hover:underline">← All jobs</Link>} />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5" noValidate>
        {error && <Notice kind="error">{error}</Notice>}
        {saved && <Notice kind="success">{saved}</Notice>}
        <Card title="Job details">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Job title *" value={f.title} onChange={(e) => set("title", e.target.value)} required />
            <Select label="Employer" value={f.employerId ?? ""} onChange={(e) => set("employerId", e.target.value || null)} options={[{ value: "", label: employers.length ? "Other / not listed" : "No employer listings yet" }, ...employers.map((e) => ({ value: e.id, label: e.name }))]} />
            {!f.employerId && <TextInput label="Employer name" value={f.employerName} onChange={(e) => set("employerName", e.target.value)} />}
            <Select label="Category" value={f.category} onChange={(e) => set("category", e.target.value)} options={[{ value: "", label: "Choose a category" }, ...data.categories.job.map((c) => ({ value: c, label: c }))]} />
            <Select label="Employment type" value={f.jobType} onChange={(e) => set("jobType", e.target.value as Job["jobType"])} options={JOB_TYPES.map((t) => ({ value: t, label: t }))} />
            <Select label="Work mode" value={f.workMode} onChange={(e) => set("workMode", e.target.value as Job["workMode"])} options={WORK_MODES.map((t) => ({ value: t, label: t }))} />
            <Select label="District" value={f.district} onChange={(e) => set("district", e.target.value)} options={[{ value: "", label: "Anywhere in Nepal / remote" }, ...ALL_DISTRICTS.map((d) => ({ value: d, label: d }))]} />
            <TextInput label="Salary or stipend" hint="as published by the employer" value={f.stipend} onChange={(e) => set("stipend", e.target.value)} />
            <TextInput label="Experience required" value={f.experience} onChange={(e) => set("experience", e.target.value)} />
            <TextInput label="Application deadline" type="date" value={f.deadline ?? ""} onChange={(e) => set("deadline", e.target.value || null)} />
          </div>
          <div className="mt-4"><TextArea label="Description" value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
        </Card>
        <Card title="How to apply">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Application link" hint="https://" value={f.applyUrl} onChange={(e) => set("applyUrl", e.target.value)} />
            <TextInput label="Application email" type="email" value={f.applyEmail} onChange={(e) => set("applyEmail", e.target.value)} />
          </div>
        </Card>
        <Card title="Publication">
          <div className="grid gap-4 md:grid-cols-3">
            <Select label="Status" value={f.status} onChange={(e) => set("status", e.target.value as Job["status"])} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published (after approval)" }, { value: "archived", label: "Archived" }]} />
            <div className="flex items-end"><Check label="Sponsored job (labelled as sponsored)" checked={f.sponsored} onChange={(v) => set("sponsored", v)} /></div>
          </div>
        </Card>
        <div className="flex gap-3"><Button type="submit">{job ? "Save changes" : "Create job"}</Button><Button variant="secondary" onClick={() => router.push("/admin/jobs")}>Cancel</Button></div>
      </form>
    </>
  );
}

export function JobDetail({ id }: { id: string }) {
  useAdminSync();
  const job = loadData().jobs.find((j) => j.id === id);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const router = useRouter();
  if (!job) return <Empty title="Job not found" text="It may have been archived." />;
  const live = isJobLive(job);
  const report = (r: { ok: boolean; error?: string }, ok: string) =>
    setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  return (
    <>
      <PageTitle title={job.title} description={`${job.employerName || "Employer not set"} · ${job.jobType} · ${job.workMode}`} action={<div className="flex items-center gap-3"><Button variant="secondary" onClick={() => router.push(`/admin/jobs/${id}/edit`)}>Edit</Button><Link href="/admin/jobs" className="text-[13px] font-medium text-[#1f3a93] hover:underline">← All jobs</Link></div>} />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="mb-5 flex flex-wrap gap-2">
        <Pill tone={job.review === "approved" ? "green" : job.review === "rejected" ? "red" : "amber"}>Review: {job.review}</Pill>
        <Pill tone={job.status === "published" ? "green" : "gray"}>{job.status}</Pill>
        {job.isSample && <Pill tone="blue">Sample / preview</Pill>}
        {job.sponsored && <Pill tone="amber">Sponsored</Pill>}
        <Pill tone={live ? (job.isSample ? "blue" : "green") : "gray"}>{live ? (job.isSample ? "Preview shown" : "Live now") : "Not live"}</Pill>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        <Button onClick={() => report(reviewJob(id, "approved"), "Approved.")}>Approve</Button>
        <Button variant="danger" onClick={() => report(reviewJob(id, "rejected"), "Rejected. It will not be shown publicly.")}>Reject</Button>
        <Button variant="secondary" onClick={() => {
          const nextStatus = job.status === "published" ? "draft" : "published";
          report(setJobStatus(id, nextStatus), nextStatus === "draft" ? "Moved to draft." : "Published (approval still required).");
        }}>{job.status === "published" ? "Unpublish" : "Publish"}</Button>
        {job.status !== "archived" ? (
          <Button variant="outline" onClick={() => report(setJobStatus(id, "archived"), "Archived.")}>Archive</Button>
        ) : (
          <Button variant="outline" onClick={() => report(setJobStatus(id, "draft"), "Restored to draft.")}>Restore to draft</Button>
        )}
      </div>
      <Card title="Details">
        <dl className="grid gap-3 text-[13.5px] md:grid-cols-2">
          <div><dt className="text-[#6e7178]">Deadline</dt><dd className="font-medium">{fmtDate(job.deadline)}</dd></div>
          <div><dt className="text-[#6e7178]">Location</dt><dd className="font-medium">{job.district || "Anywhere / remote"}</dd></div>
          <div><dt className="text-[#6e7178]">Stipend</dt><dd className="font-medium">{job.stipend || "Not listed"}</dd></div>
          <div><dt className="text-[#6e7178]">Experience</dt><dd className="font-medium">{job.experience || "Not listed"}</dd></div>
          <div><dt className="text-[#6e7178]">Application link</dt><dd className="font-medium break-all">{job.applyUrl || "Not listed"}</dd></div>
          <div><dt className="text-[#6e7178]">Application email</dt><dd className="font-medium">{job.applyEmail || "Not listed"}</dd></div>
        </dl>
        <p className="mt-4 whitespace-pre-line text-[14px] leading-relaxed text-[#424245]">{job.description}</p>
      </Card>
    </>
  );
}
