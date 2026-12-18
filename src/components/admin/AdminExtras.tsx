"use client";
// Category-specific institution views (with sorting and bulk management),
// centralized media library, and multi-staff role & password management.
import { useMemo, useState } from "react";
import Link from "@/shims/next-link";
import {
  LIMITS,
  STAFF_ROLE_LABEL,
  VERIFICATION_LABEL,
  addMediaItem,
  bulkSetListingStatus,
  currentRole,
  hasPermission,
  listListings,
  loadData,
  removeMediaItem,
  saveStaff,
  setStaffPassword,
  setStaffStatus,
  validatePasswordStrength,
  type Listing,
  type MediaItem,
  type Result,
  type StaffRole,
} from "@/lib/admin-store";
import { Button, Card, Empty, ImageField, Notice, PageTitle, Pill, Select, Table, TextInput, fmtDate, useAdminSync } from "@/components/admin/ui";

export const STAFF_ROLES: { value: StaffRole; label: string }[] = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Administrator" },
  { value: "institution_manager", label: "Institution Manager" },
  { value: "content_manager", label: "Content Manager" },
  { value: "finance_manager", label: "Finance Manager" },
  { value: "moderator", label: "Moderator" },
  { value: "support_staff", label: "Support Staff" },
];

export function CollegeSchoolAdmin({ kind }: { kind: "college" | "school" }) {
  useAdminSync();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [verification, setVerification] = useState("");
  const [sort, setSort] = useState<"updated" | "name" | "district">("updated");
  const [selected, setSelected] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const rows = listListings().filter((l) =>
    kind === "college" ? l.kind === "college" : l.kind === "school" || l.kind === "preschool",
  );

  const filtered = useMemo(() => {
    const matches = rows.filter(
      (l) =>
        (!q || `${l.name} ${l.district} ${l.locality}`.toLowerCase().includes(q.toLowerCase())) &&
        (!status || l.status === status) &&
        (!verification || l.verification.status === verification),
    );
    return [...matches].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "district") return (a.district || "").localeCompare(b.district || "") || a.name.localeCompare(b.name);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [rows, q, status, verification, sort]);

  const noun = kind === "college" ? "colleges" : "schools and preschools";
  const allChecked = filtered.length > 0 && filtered.every((l) => selected.includes(l.id));

  const runBulk = (nextStatus: Listing["status"]) => {
    if (nextStatus === "archived" && !window.confirm(`Archive ${selected.length} selected institution(s)?`)) return;
    const res = bulkSetListingStatus(selected, nextStatus);
    if (res.ok) {
      setMsg({ kind: "success", text: `Updated ${selected.length} institution(s) to ${nextStatus}.` });
      setSelected([]);
    } else {
      setMsg({ kind: "error", text: res.error ?? "Bulk update failed." });
    }
  };

  return (
    <>
      <PageTitle
        title={kind === "college" ? "Colleges" : "Schools"}
        description={`Manage ${noun} in the SARAS directory. Verification affects badges; publication controls the public profile.`}
        action={
          <Link
            href={`/admin/organizations/new?kind=${kind === "college" ? "college" : "school"}`}
            className="chip"
          >
            Add {kind === "college" ? "college" : "school"}
          </Link>
        }
      />
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <Card>
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          <TextInput label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, district, locality" />
          <Select label="Publication" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: "All" }, { value: "published", label: "Published" }, { value: "draft", label: "Draft" }, { value: "archived", label: "Archived" }]} />
          <Select label="Verification" value={verification} onChange={(e) => setVerification(e.target.value)} options={[{ value: "", label: "All" }, ...Object.entries(VERIFICATION_LABEL).map(([value, label]) => ({ value, label }))]} />
          <Select label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as "updated" | "name" | "district")} options={[{ value: "updated", label: "Recently updated" }, { value: "name", label: "Name A–Z" }, { value: "district", label: "District A–Z" }]} />
        </div>

        {selected.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-black/[0.08] bg-[#f5f4f0] px-4 py-2.5 text-[13px]">
            <span className="font-medium text-[#16181d]">{selected.length} selected</span>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => runBulk("published")}>Publish selected</Button>
              <Button variant="secondary" onClick={() => runBulk("draft")}>Move to draft</Button>
              <Button variant="danger" onClick={() => runBulk("archived")}>Archive selected</Button>
              <button type="button" onClick={() => setSelected([])} className="px-2 text-[12px] text-[#6e7178] hover:underline">Clear</button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <Empty title="No matching institutions" text="Change the filters or add an institution." />
        ) : (
          <Table
            head={[
              <input
                key="all"
                type="checkbox"
                aria-label={`Select all ${noun}`}
                checked={allChecked}
                onChange={(e) => setSelected(e.target.checked ? filtered.map((l) => l.id) : [])}
                className="accent-[#1f3a93]"
              />,
              "Name",
              "District",
              "Verification",
              "Publication",
              "Updated",
              "",
            ]}
          >
            {filtered.map((l) => (
              <tr key={l.id}>
                <td className="px-2 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${l.name}`}
                    checked={selected.includes(l.id)}
                    onChange={(e) =>
                      setSelected((prev) => (e.target.checked ? [...prev, l.id] : prev.filter((id) => id !== l.id)))
                    }
                    className="accent-[#1f3a93]"
                  />
                </td>
                <td className="px-2 py-3 font-medium">{l.name}</td>
                <td className="px-2 py-3 text-[#424245]">{[l.locality, l.district].filter(Boolean).join(", ") || "Not listed"}</td>
                <td className="px-2 py-3"><Pill tone={l.verification.status === "verified" ? "green" : l.verification.status === "rejected" || l.verification.status === "suspended" ? "red" : "amber"}>{VERIFICATION_LABEL[l.verification.status]}</Pill></td>
                <td className="px-2 py-3"><Pill tone={l.status === "published" ? "green" : l.status === "draft" ? "amber" : "gray"}>{l.status}</Pill></td>
                <td className="px-2 py-3 text-[#6e7178]">{fmtDate(l.updatedAt)}</td>
                <td className="px-2 py-3 text-right"><Link href={`/admin/organizations/${l.id}`} className="font-medium text-[#1f3a93] hover:underline">Manage</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

export function MediaLibraryAdmin() {
  useAdminSync();
  const d = loadData();
  const [category, setCategory] = useState("");
  const [upload, setUpload] = useState<{ url: string; name: string; category: string; alt: string }>({ url: "", name: "", category: "Campus", alt: "" });
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const report = (r: Result, ok: string) => setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  const items = d.mediaLibrary.filter((m) => !category || m.category === category);
  const used = new Set<string>([
    ...d.listings.map((l) => l.logo).filter((url): url is string => Boolean(url)),
    ...d.listings.map((l) => l.image).filter((url): url is string => Boolean(url)),
    ...d.listings.map((l) => l.bannerImage).filter((url): url is string => Boolean(url)),
    ...d.listings.flatMap((l) => (l.gallery ?? []).map((g) => g.url).filter((url): url is string => Boolean(url))),
  ]);

  return (
    <>
      <PageTitle title="Media library" description="Images uploaded for SARAS profiles. Private evidence documents remain in their own verification records and are never served from the media library." />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Card title="Upload an image">
          <div className="space-y-4">
            <ImageField label="Image" value={upload.url} onChange={(url) => setUpload((p) => ({ ...p, url: url ?? "" }))} />
            <TextInput label="Name" value={upload.name} onChange={(e) => setUpload((p) => ({ ...p, name: e.target.value }))} placeholder="Campus front view" />
            <TextInput label="Alternative text" value={upload.alt} onChange={(e) => setUpload((p) => ({ ...p, alt: e.target.value }))} placeholder="Students entering the campus building" />
            <Select
              label="Category"
              value={upload.category}
              onChange={(e) => setUpload((p) => ({ ...p, category: e.target.value }))}
              options={["Campus", "Logo", "Cover", "Classroom", "Laboratory", "Library", "Events", "Other"].map((c) => ({ value: c, label: c }))}
            />
            <Button
              onClick={() => {
                if (!upload.url) { report({ ok: false, error: "Choose an image to upload." }, "Upload failed."); return; }
                if (!upload.name.trim()) { report({ ok: false, error: "Give the image a name." }, "Upload failed."); return; }
                const dataUrl = upload.url;
                const sizeBytes = Math.round((dataUrl.length * 3) / 4);
                report(
                  addMediaItem({ name: upload.name.trim(), url: dataUrl, category: upload.category, alt: upload.alt.trim(), mimeType: dataUrl.startsWith("data:image/png") ? "image/png" : dataUrl.startsWith("data:image/webp") ? "image/webp" : "image/jpeg", sizeBytes }),
                  "Image added to the media library.",
                );
                setUpload({ url: "", name: "", category: "Campus", alt: "" });
              }}
            >
              Save to library
            </Button>
            <p className="text-[12px] text-[#6e7178]">JPG, PNG or WebP up to {Math.round(LIMITS.imageBytes / 1024)} KB. Uploaded images are stored with the admin data and are only used by SARAS profiles.</p>
          </div>
        </Card>
        <Card title={`Library (${items.length})`} action={<Select label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: "", label: "All categories" }, ...["Campus", "Logo", "Cover", "Classroom", "Laboratory", "Library", "Events", "Other"].map((c) => ({ value: c, label: c }))]} />}>
          {items.length === 0 ? (
            <Empty title="No images in this category" text="Upload an image or choose another category." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item: MediaItem) => (
                <li key={item.id} className="overflow-hidden rounded-[14px] border border-black/[0.07] bg-[#fbfbfa]">
                  <img src={item.url} alt={item.alt || item.name} className="h-28 w-full object-cover" />
                  <div className="p-3">
                    <p className="truncate text-[13px] font-medium text-[#16181d]">{item.name}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#6e7178]">{item.category} · {(item.sizeBytes / 1024).toFixed(0)} KB{used.has(item.url) ? " · in use" : " · unused"}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm(used.has(item.url)
                          ? "This image is used on a profile. Removing it from the library will not remove the profile copy. Continue?"
                          : "Remove this image from the media library?")) return;
                        report(removeMediaItem(item.id), "Image removed from the library.");
                      }}
                      className="mt-2 text-[12px] font-medium text-[#9b1c1c] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export function StaffAdmin() {
  useAdminSync();
  const d = loadData();
  const role = currentRole();
  const [form, setForm] = useState({ name: "", email: "", role: "content_manager" as StaffRole, password: "", active: true });
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPw, setResetPw] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const report = (r: Result, ok: string) => setMsg(r.ok ? { kind: "success", text: ok } : { kind: "error", text: r.error ?? "Action failed." });
  const canManage = hasPermission(role, "manage");

  return (
    <>
      <PageTitle title="Users & staff" description="Named staff accounts with PBKDF2 password sign-in, lockout protection and granular role permissions. Every action is recorded in the audit log." />
      {msg && <div className="mb-5"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      {!canManage && <Notice kind="warn">Your role ({STAFF_ROLE_LABEL[role]}) can view staff accounts, but only Super Admin can add or modify staff roles.</Notice>}
      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <Card title="Add or update a staff account">
          <div className="space-y-4">
            <TextInput label="Staff member name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Sita Sharma" />
            <TextInput label="Email *" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} placeholder="staff@saras.edu.np" />
            <Select label="Role" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as StaffRole }))} options={STAFF_ROLES.filter((r) => r.value !== "super_admin")} />
            <TextInput
              label="Initial password (optional · 12+ chars)"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              hint="Set a password so this staff member can sign in at /#/admin"
            />
            {form.password && validatePasswordStrength(form.password) && (
              <p className="text-[12px] text-[#9b1c1c]">{validatePasswordStrength(form.password)}</p>
            )}
            <label className="flex items-center gap-2 text-[13px] text-[#424245]">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))} className="accent-[#1f3a93]" />
              Account active
            </label>
            <Button
              disabled={!canManage}
              onClick={async () => {
                if (form.password) {
                  const weak = validatePasswordStrength(form.password);
                  if (weak) { report({ ok: false, error: weak }, ""); return; }
                }
                const saved = saveStaff({ name: form.name, email: form.email, role: form.role, active: form.active });
                if (!saved.ok) { report(saved, ""); return; }
                if (form.password) {
                  const created = loadData().staff.find((s) => s.email.toLowerCase() === form.email.trim().toLowerCase());
                  if (created) {
                    const pwRes = await setStaffPassword(created.id, form.password);
                    if (!pwRes.ok) { report(pwRes, ""); return; }
                  }
                }
                report({ ok: true }, form.password ? "Staff account and sign-in password saved." : "Staff account saved.");
                setForm({ name: "", email: "", role: "content_manager", password: "", active: true });
              }}
            >
              Save account
            </Button>
          </div>
        </Card>
        <Card title="Staff accounts">
          <div className="overflow-x-auto">
            <Table head={["User", "Role", "Sign-in", "Status", ""]}>
              <tr>
                <td className="px-2 py-3 font-medium">Super Admin</td>
                <td className="px-2 py-3">Super Admin</td>
                <td className="px-2 py-3 text-[#6e7178]">Owner password</td>
                <td className="px-2 py-3"><Pill tone="green">Active</Pill></td>
                <td className="px-2 py-3 text-[#6e7178] text-right">Settings</td>
              </tr>
              {(d.staff ?? []).map((s) => (
                <tr key={s.id}>
                  <td className="px-2 py-3">
                    <p className="font-medium text-[#16181d]">{s.name || s.email}</p>
                    {s.name && <p className="text-[11.5px] text-[#6e7178]">{s.email}</p>}
                  </td>
                  <td className="px-2 py-3">{STAFF_ROLE_LABEL[s.role] ?? s.role}</td>
                  <td className="px-2 py-3 text-[12px] text-[#6e7178]">
                    {s.hash ? "Password set" : "No password"}
                    {s.lastLoginAt ? ` · ${fmtDate(s.lastLoginAt)}` : ""}
                  </td>
                  <td className="px-2 py-3"><Pill tone={s.active ? "green" : "gray"}>{s.active ? "Active" : "Deactivated"}</Pill></td>
                  <td className="px-2 py-3 text-right space-x-2">
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => {
                        setResetTarget(resetTarget === s.id ? null : s.id);
                        setResetPw("");
                      }}
                      className="text-[12.5px] font-medium text-[#1f3a93] hover:underline disabled:text-[#c7c7cc]"
                    >
                      Set password
                    </button>
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => report(setStaffStatus(s.id, !s.active), s.active ? "Account deactivated and session revoked." : "Account activated.")}
                      className="text-[12.5px] font-medium text-[#9b1c1c] hover:underline disabled:text-[#c7c7cc]"
                    >
                      {s.active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          </div>

          {resetTarget && canManage && (
            <div className="mt-4 rounded-[12px] border border-black/[0.08] bg-[#fbfbfa] p-4 space-y-3">
              <p className="text-[13px] font-medium text-[#16181d]">
                Set new sign-in password for {d.staff.find((x) => x.id === resetTarget)?.email}
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={resetPw}
                  onChange={(e) => setResetPw(e.target.value)}
                  placeholder="12+ chars with upper, lower & number"
                  className="flex-1 rounded-[10px] border border-black/[0.12] bg-white px-3 py-2 text-[13.5px]"
                />
                <Button
                  onClick={async () => {
                    const r = await setStaffPassword(resetTarget, resetPw);
                    report(r, "Staff password updated.");
                    if (r.ok) {
                      setResetTarget(null);
                      setResetPw("");
                    }
                  }}
                >
                  Update password
                </Button>
                <Button variant="secondary" onClick={() => setResetTarget(null)}>Cancel</Button>
              </div>
            </div>
          )}

          <p className="mt-4 text-[12px] leading-relaxed text-[#6e7178]">
            Role hierarchy: Super Admin (users, settings, backups &amp; full control) · Administrator (approvals, publishing &amp; finance) · Finance Manager (subscriptions &amp; ad payments) · Content Manager (catalogue, resources &amp; homepage) · Institution Manager (registrations &amp; institution reviews) · Moderator &amp; Support Staff (enquiries &amp; read access).
          </p>
        </Card>
      </div>
    </>
  );
}
