"use client";
// One place for every request to SARAS: new listings, updates, corrections, verification,
// advertising, membership and complaints. No account is needed. Each request gets a
// reference, lands in the admin inbox, and nothing is published automatically.
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "@/shims/next-link";
import { PageHero } from "@/components/ui";
import { store } from "@/db/store";
import { api, sendRequest, sentMessage } from "@/lib/api";
import { ALL_DISTRICTS, PROVINCES, provinceOfDistrict } from "@/lib/nepal";
import { TOOL_PAGES, formatDate } from "@/lib/site";

type Field = { name: string; label: string; type?: "text" | "url" | "email" | "tel" | "textarea" | "select" | "district"; options?: string[]; required?: boolean; hint?: string };
type RequestType = { id: string; kind: string; label: string; intro: string; name?: string; picker?: "required" | "optional"; fields: Field[]; message: string; placeholder: string };

const LEVELS = ["School", "College", "University", "Early childhood"];
const TYPES: RequestType[] = [
  {
    id: "new", kind: "listing_new", label: "Add a new institution", intro: "For schools, colleges, universities and early childhood centres that are not on SARAS yet.", name: "Institution name",
    fields: [
      { name: "level", label: "Type", type: "select", options: LEVELS, required: true },
      { name: "ownership", label: "Ownership", type: "select", options: ["Private", "Public", "Community"] },
      { name: "district", label: "District", type: "district", required: true },
      { name: "city", label: "Municipality or area" },
      { name: "address", label: "Street address" },
      { name: "website", label: "Official website", type: "url", hint: "https://" },
      { name: "officialEmail", label: "Official email", type: "email" },
      { name: "officialPhone", label: "Official phone", type: "tel" },
      { name: "courses", label: "Courses", type: "textarea", hint: "One per line" },
      { name: "role", label: "Your role there", required: true },
    ],
    message: "How can we confirm these details?", placeholder: "For example: our affiliation letter, an official notice, or a page on our website.",
  },
  {
    id: "update", kind: "listing_update", label: "Update a listing", intro: "For staff of an institution that is already on SARAS.", picker: "required",
    fields: [{ name: "role", label: "Your role there", required: true }, { name: "source", label: "Official page that shows this", type: "url", hint: "https://" }],
    message: "What should change?", placeholder: "Please write the correct details.",
  },
  {
    id: "verify", kind: "verification", label: "Ask for verification", intro: "Verification is free. It depends only on official evidence, never on payment.", picker: "required",
    fields: [{ name: "role", label: "Your role there", required: true }, { name: "source", label: "Official page", type: "url", hint: "https://" }],
    message: "What evidence can you share?", placeholder: "For example: registration certificate, affiliation letter, official website.",
  },
  {
    id: "course", kind: "course_addition", label: "Add a course", intro: "Tell us about a course that is missing from a listing.", picker: "required",
    fields: [{ name: "courseName", label: "Course", required: true }, { name: "courseLevel", label: "Level", type: "select", options: ["+2", "Bachelor's", "Master's", "Diploma", "Short course"] }, { name: "affiliation", label: "Awarding university or board" }, { name: "duration", label: "Duration" }, { name: "fee", label: "Fee" }, { name: "source", label: "Official page", type: "url", hint: "https://" }],
    message: "Anything else we should know?", placeholder: "For example: when the course started.",
  },
  {
    id: "correction", kind: "correction_listing", label: "Report a mistake", intro: "For anyone who sees something wrong about an institution.", picker: "optional",
    fields: [{ name: "pageUrl", label: "Page address" }, { name: "source", label: "Where the correct information is", type: "url", hint: "https://" }],
    message: "What is wrong, and what is correct?", placeholder: "Please be as exact as you can.",
  },
  {
    id: "scholarship", kind: "correction_scholarship", label: "Scholarship correction", intro: "For a wrong deadline, amount or rule in a scholarship.",
    fields: [{ name: "scholarship", label: "Scholarship", required: true }, { name: "source", label: "Official notice", type: "url", hint: "https://" }],
    message: "What is wrong, and what is correct?", placeholder: "Please be as exact as you can.",
  },
  {
    id: "missing", kind: "missing_institution", label: "Suggest an institution", intro: "For students and parents who cannot find a school or college.", name: "Institution name",
    fields: [{ name: "level", label: "Type", type: "select", options: LEVELS, required: true }, { name: "district", label: "District", type: "district" }, { name: "website", label: "Website", type: "url", hint: "https://" }],
    message: "What do you know about it?", placeholder: "For example: where it is and what it teaches.",
  },
  {
    id: "membership", kind: "membership", label: "Membership", intro: "Ask about membership. Membership never affects verification, search order or recommendations.", picker: "optional",
    fields: [{ name: "plan", label: "Plan", type: "select", options: ["Standard", "Medium", "Premium", "Not sure"] }, { name: "period", label: "Period", type: "select", options: ["Weekly", "Monthly", "Yearly", "Not sure"] }],
    message: "How can we help?", placeholder: "Tell us what you are looking for.",
  },
  {
    id: "advertising", kind: "advertising", label: "Advertising", intro: "Every advertisement on SARAS is labelled and checked before it appears.", name: "Company or institution",
    fields: [{ name: "pages", label: "Where you want to appear" }, { name: "dates", label: "Dates" }, { name: "website", label: "Website", type: "url", hint: "https://" }],
    message: "What would you like to advertise?", placeholder: "Tell us about the product, event or intake.",
  },
  {
    id: "removal", kind: "removal", label: "Remove content", intro: "For content that is yours, private, or should not be on SARAS.",
    fields: [{ name: "pageUrl", label: "Page address", required: true }],
    message: "What should be removed, and why?", placeholder: "Please explain your connection to it.",
  },
  {
    id: "complaint", kind: "complaint", label: "Make a complaint", intro: "We read every complaint and reply by email.",
    fields: [{ name: "pageUrl", label: "Page address" }],
    message: "What happened?", placeholder: "Please include dates and names if they matter.",
  },
];

const inputCls = "mt-1 w-full rounded-[10px] border border-black/[0.12] bg-[#fbfbfd] px-3.5 py-2.5 text-[14px] text-[#16181d] outline-none transition-colors focus:border-[#1f3a93] focus:bg-white";
const cardCls = "rounded-[20px] border border-black/[0.08] bg-white p-6 md:p-7";
const headingCls = "font-display mt-1 text-[1.25rem] font-semibold tracking-[-0.02em] text-[#16181d]";

function Labelled({ id, label, required, hint, children }: { id: string; label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium text-[#16181d]">
        {label}
        {required && <span className="text-[#9b1c1c]"> *</span>}
        {hint && <span className="ml-1.5 font-normal text-[#6e7178]">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

function Input({ field }: { field: Field }) {
  const id = `req-${field.name}`;
  return (
    <div className={field.type === "textarea" ? "sm:col-span-2" : ""}>
      <Labelled id={id} label={field.label} required={field.required} hint={field.hint}>
        {field.type === "textarea" ? (
          <textarea id={id} name={field.name} rows={3} maxLength={1500} required={field.required} className={inputCls} />
        ) : field.type === "select" || field.type === "district" ? (
          <select id={id} name={field.name} required={field.required} defaultValue="" className={inputCls}>
            <option value="">Choose</option>
            {field.type === "district"
              ? PROVINCES.map((p) => (
                  <optgroup key={p.slug} label={p.name}>
                    {p.districts.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </optgroup>
                ))
              : field.options?.map((o) => <option key={o}>{o}</option>)}
          </select>
        ) : (
          <input id={id} name={field.name} type={field.type ?? "text"} maxLength={400} required={field.required} className={inputCls} />
        )}
      </Labelled>
    </div>
  );
}

function InstitutionPicker({ required, chosen, onChoose }: { required: boolean; chosen: { slug: string; name: string } | null; onChoose: (v: { slug: string; name: string } | null) => void }) {
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    return store.institutions.filter((i) => `${i.name} ${i.district ?? ""} ${i.city ?? ""}`.toLowerCase().includes(term)).slice(0, 6);
  }, [q]);
  if (chosen) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#1f3a93] bg-[#1f3a93]/[0.06] px-4 py-3">
        <span className="text-[14px] font-medium text-[#18307a]">{chosen.name}</span>
        <button type="button" onClick={() => onChoose(null)} className="text-[13px] font-medium text-[#1f3a93] hover:underline">
          Change
        </button>
      </div>
    );
  }
  return (
    <div>
      <Labelled id="req-institution" label="Institution on SARAS" required={required}>
        <input id="req-institution" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" placeholder="Type its name or district" className={inputCls} />
      </Labelled>
      {matches.length > 0 && (
        <ul className="mt-2 divide-y divide-black/[0.06] rounded-[12px] border border-black/[0.08]">
          {matches.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => onChoose({ slug: i.slug, name: i.name })} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[13.5px] hover:bg-[#fbfbfd]">
                <span className="font-medium text-[#16181d]">{i.name}</span>
                <span className="shrink-0 text-[12px] text-[#6e7178]">{i.district}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length > 2 && matches.length === 0 && <p className="mt-2 text-[13px] text-[#6e7178]">Nothing found. Choose “Add a new institution” if it is not on SARAS yet.</p>}
    </div>
  );
}

function StatusCheck() {
  const [state, setState] = useState<{ error?: string; found?: { reference: string; kind: string; organization: string | null; status: string; sentAt: string } }>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    try {
      setState({ found: await api("POST", "/api/public/requests/status", { reference: fd.get("reference"), email: fd.get("email") }) });
    } catch (error) {
      setState({ error: error instanceof Error ? error.message : "Please try again." });
    }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <form onSubmit={submit} className={cardCls}>
        <p className="eyebrow">Request status</p>
        <h2 className={headingCls}>Follow your request</h2>
        <div className="mt-4 space-y-3">
          <Labelled id="st-ref" label="Reference" required hint="For example REQ-7KX2MB9A">
            <input id="st-ref" name="reference" required maxLength={20} className={inputCls} />
          </Labelled>
          <Labelled id="st-email" label="Email address you used" required>
            <input id="st-email" name="email" type="email" required className={inputCls} />
          </Labelled>
        </div>
        <button type="submit" disabled={busy} className="btn btn-primary mt-5 disabled:opacity-60">
          {busy ? "Checking…" : "Check status"}
        </button>
        {state.error && <p role="alert" className="mt-4 text-[13.5px] font-medium text-[#9b1c1c]">{state.error}</p>}
      </form>
      {state.found && (
        <div role="status" className={cardCls}>
          <p className="text-[12.5px] text-[#6e7178]">
            {state.found.reference} · {state.found.kind} · sent {formatDate(state.found.sentAt)}
          </p>
          {state.found.organization && <p className="mt-1 text-[14px] text-[#424245]">{state.found.organization}</p>}
          <p className="font-display mt-2 text-[1.1rem] font-semibold text-[#16181d]">{state.found.status}</p>
        </div>
      )}
    </div>
  );
}

export default function RequestPage({ initialType, initialTab }: { initialType?: string; initialTab?: string }) {
  const [tab, setTab] = useState<"send" | "status">(initialTab === "status" ? "status" : "send");
  const [typeId, setTypeId] = useState(TYPES.some((t) => t.id === initialType) ? (initialType as string) : "new");
  const [chosen, setChosen] = useState<{ slug: string; name: string } | null>(null);
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  const type = TYPES.find((t) => t.id === typeId) as RequestType;
  const meta = TOOL_PAGES["register-institution"];

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const value = (k: string) => String(fd.get(k) ?? "").trim();
    if (type.picker === "required" && !chosen) return setState({ error: "Choose the institution first." });
    const details: Record<string, string> = {};
    for (const f of type.fields) if (value(f.name)) details[f.name] = value(f.name);
    if (details.district && ALL_DISTRICTS.includes(details.district)) details.province = (provinceOfDistrict(details.district)?.name ?? "").replace(/ Province$/, "");
    setState({ busy: true });
    try {
      const reference = await sendRequest({
        kind: type.kind, name: value("name"), email: value("email"), phone: value("phone"), message: value("message"), subject: `${type.label}${chosen || value("organizationName") ? `: ${chosen?.name ?? value("organizationName")}` : ""}`,
        organizationName: chosen?.name ?? value("organizationName"), institutionSlug: chosen?.slug, details, consent: fd.get("consent") === "on", website_hp: value("website_hp"),
      });
      setState({ done: reference });
      form.reset();
      setChosen(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setState({ error: error instanceof Error ? error.message : "Please try again." });
    }
  };

  const tabCls = (on: boolean) => `rounded-[9px] px-4 py-2 text-[13.5px] font-medium transition-colors ${on ? "bg-white text-[#16181d] shadow-[0_1px_3px_rgba(0,0,0,0.1)]" : "text-[#424245] hover:text-[#16181d]"}`;

  return (
    <>
      <PageHero
        title={meta.title}
        h1={meta.h1}
        eyebrow={meta.eyebrow}
        description={meta.intro}
        variant="tint"
        aside={
          <Link href="/membership" className="btn btn-outline">
            For institutions
          </Link>
        }
      />
      <div className="container py-10 md:py-14">
        <div className="mb-8 inline-flex flex-wrap rounded-[12px] bg-[#f5f4f0] p-1" role="group" aria-label="Request options">
          <button type="button" aria-pressed={tab === "send"} onClick={() => setTab("send")} className={tabCls(tab === "send")}>
            Send a request
          </button>
          <button type="button" aria-pressed={tab === "status"} onClick={() => setTab("status")} className={tabCls(tab === "status")}>
            Check a request
          </button>
        </div>

        {tab === "status" ? (
          <StatusCheck />
        ) : state.done ? (
          <div role="status" className={`${cardCls} mx-auto max-w-xl text-center`}>
            <p className="eyebrow">Request sent</p>
            <h2 className={headingCls}>{state.done}</h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#424245]">{sentMessage(state.done)} Please keep this reference to follow your request.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => setState({})} className="btn btn-primary">Send another</button>
              <button type="button" onClick={() => { setState({}); setTab("status"); }} className="btn btn-secondary">Check a request</button>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
            <form key={typeId} onSubmit={submit} className="space-y-6">
              <section className={cardCls}>
                <p className="eyebrow">Step 1</p>
                <h2 className={headingCls}>What would you like to do?</h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={t.id === typeId}
                      onClick={() => {
                        setTypeId(t.id);
                        setState({});
                      }}
                      className={`rounded-[12px] border px-4 py-3 text-left text-[13.5px] font-medium transition-colors ${t.id === typeId ? "border-[#1f3a93] bg-[#1f3a93]/[0.06] text-[#18307a]" : "border-black/[0.09] bg-[#fbfbfd] text-[#424245] hover:border-black/[0.18]"}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-[13.5px] text-[#6e7178]">{type.intro}</p>
              </section>

              <section className={cardCls}>
                <p className="eyebrow">Step 2</p>
                <h2 className={headingCls}>Details</h2>
                <div className="mt-4 space-y-4">
                  {type.picker && <InstitutionPicker required={type.picker === "required"} chosen={chosen} onChoose={setChosen} />}
                  {type.name && (
                    <Labelled id="req-org" label={type.name} required>
                      <input id="req-org" name="organizationName" required maxLength={160} className={inputCls} />
                    </Labelled>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {type.fields.map((f) => (
                      <Input key={f.name} field={f} />
                    ))}
                  </div>
                  <Labelled id="req-message" label={type.message} required>
                    <textarea id="req-message" name="message" required rows={4} maxLength={4000} placeholder={type.placeholder} className={inputCls} />
                  </Labelled>
                </div>
              </section>

              <section className={cardCls}>
                <p className="eyebrow">Step 3</p>
                <h2 className={headingCls}>How can we reply?</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Labelled id="req-name" label="Your name" required>
                    <input id="req-name" name="name" required maxLength={120} autoComplete="name" className={inputCls} />
                  </Labelled>
                  <Labelled id="req-email" label="Email address" required>
                    <input id="req-email" name="email" type="email" required maxLength={160} autoComplete="email" className={inputCls} />
                  </Labelled>
                  <Labelled id="req-phone" label="Phone" hint="Optional">
                    <input id="req-phone" name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputCls} />
                  </Labelled>
                </div>
                <input name="website_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <label className="mt-4 flex items-start gap-2.5 text-[13px] leading-relaxed text-[#6e7178]">
                  <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 shrink-0 accent-[#1f3a93]" />
                  <span>
                    I agree to the <Link href="/privacy-policy" className="font-medium text-[#1f3a93] hover:underline">Privacy Policy</Link>. Please do not send citizenship numbers, passport copies or passwords.
                  </span>
                </label>
                {state.error && <p role="alert" className="mt-4 text-[13.5px] font-medium text-[#9b1c1c]">{state.error}</p>}
                <button type="submit" disabled={state.busy} className="btn btn-primary mt-5 disabled:opacity-60">
                  {state.busy ? "Sending…" : "Send request"}
                </button>
              </section>
            </form>

            <aside>
              <div className={`${cardCls} lg:sticky lg:top-20`}>
                <p className="eyebrow">What happens next</p>
                <ol className="mt-3 list-decimal space-y-3 pl-5 text-[13.5px] leading-relaxed text-[#424245]">
                  <li>You get a reference number straight away.</li>
                  <li>SARAS checks your request against an official source.</li>
                  <li>We write to you by email if something is missing.</li>
                  <li>Changes appear on the website only after they are checked.</li>
                </ol>
                <p className="mt-4 border-t border-black/[0.07] pt-4 text-[12.5px] leading-relaxed text-[#6e7178]">Basic listings and verification are free. Paying for a membership or an advertisement never changes them.</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
