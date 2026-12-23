"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { FormDialog, Loading, Message, openFile, Upload, useAction, useLoad, type Row } from "./kit";
import { Button, Card, Notice, PageTitle, Select, Tabs, TextArea, TextInput } from "./ui";

const TABS = [["business", "Business"], ["payment", "Payments"], ["reminders", "Reminders and uploads"], ["emails", "Email templates"], ["password", "Password"], ["data", "Data"]].map(([id, label]) => ({ id, label }));

export function SettingsPage({ preview }: { preview: boolean }) {
  const { data, error, reload } = useLoad<Row>("/api/admin/settings");
  const [tab, setTab] = useState("business");
  const { busy, message, run, clear } = useAction();
  if (!data) return <Loading error={error} />;
  const s = data.settings;
  const save = (values: Row) => run(() => api("PUT", "/api/admin/settings", { values }), "Saved.").then((ok) => ok && reload());
  const form = (children: React.ReactNode) => (
    <Card>
      <form key={JSON.stringify(s)} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(Object.fromEntries(new FormData(e.currentTarget))); }}>
        <div className="grid gap-4 md:grid-cols-2">{children}</div>
        <div><Button type="submit" disabled={busy}>Save</Button></div>
      </form>
    </Card>
  );
  return (
    <>
      <PageTitle title="Settings" description="Private business settings. Visitors never see this page. Website text and contact details are under Website content." />
      <Tabs items={TABS} active={tab} onChange={(id) => { clear(); setTab(id); }} />
      <div className="space-y-4">
        <Message value={message} />
        {tab === "business" && form(<>
          <TextInput label="Business name on receipts" name="business_name" defaultValue={s.business_name} required />
          <TextInput label="Business email" name="business_email" type="email" defaultValue={s.business_email} />
          <TextInput label="Address on receipts" name="business_address" defaultValue={s.business_address} />
          <TextInput label="Phone on receipts" name="business_phone" defaultValue={s.business_phone} />
          <TextInput label="Currency" name="currency" maxLength={3} hint="Three letters, for example NPR. Old payments keep their own currency." defaultValue={s.currency} required />
          <TextInput label="Timezone" name="timezone" hint="Decides when a day starts and a plan ends" defaultValue={s.timezone} list="zones" required />
          <datalist id="zones">{["Asia/Kathmandu", "Asia/Kolkata", "Asia/Dubai", "Europe/London", "UTC"].map((z) => <option key={z} value={z} />)}</datalist>
          <div className="md:col-span-2"><TextArea label="Note at the bottom of receipts" name="receipt_footer" rows={2} defaultValue={s.receipt_footer} /></div>
        </>)}
        {tab === "payment" && (
          <>
            <Card title="QR picture">
              <p className="mb-3 text-[13px] leading-relaxed text-[#6e7178]">Kept private. Download it and attach it when you email payment details from Gmail.</p>
              <div className="flex flex-wrap items-center gap-3">
                {data.qr ? <Button variant="secondary" onClick={() => void run(() => openFile(`/api/admin/media/${data.qr.id}/file`, data.qr.original_name))}>Download {data.qr.original_name}</Button> : <span className="text-[13px]">No QR picture yet.</span>}
                <Upload label={data.qr ? "Replace" : "Upload QR"} fields={{ visibility: "private", category: "payment" }} onDone={(file) => void save({ payment_qr_media_id: file.id })} />
              </div>
            </Card>
            {form(<>
              <TextInput label="Account name shown to payers" name="payment_account_name" defaultValue={s.payment_account_name} />
              <div className="md:col-span-2"><TextArea label="Payment instructions" name="payment_instructions" hint="Goes into the payment email" rows={5} placeholder={"Scan the attached QR code.\nWrite our reference in the remarks.\nReply with the transaction reference."} defaultValue={s.payment_instructions} /></div>
            </>)}
            <Notice kind="warn">Never write a bank password, PIN or one-time code here.</Notice>
          </>
        )}
        {tab === "reminders" && form(<>
          <TextInput label="First reminder" name="reminder_days_first" type="number" min={1} max={180} hint="Days before a plan ends" defaultValue={s.reminder_days_first} />
          <TextInput label="Final reminder" name="reminder_days_final" type="number" min={1} max={60} hint="Days before a plan ends" defaultValue={s.reminder_days_final} />
          <TextInput label="Largest picture" name="max_image_mb" type="number" min={1} max={10} hint="MB" defaultValue={s.max_image_mb} />
          <TextInput label="Largest document" name="max_document_mb" type="number" min={1} max={20} hint="MB" defaultValue={s.max_document_mb} />
          <p className="text-[12.5px] text-[#6e7178] md:col-span-2">Reminders appear on the dashboard. SARAS does not send email by itself.</p>
        </>)}
        {tab === "emails" && <Templates templates={data.templates} onDone={reload} />}
        {tab === "password" && <Password />}
        {tab === "data" && <DataTools preview={preview} />}
      </div>
    </>
  );
}

function Templates({ templates, onDone }: { templates: Row[]; onDone: () => void }) {
  const [key, setKey] = useState(templates[0]?.key);
  const t = templates.find((x) => x.key === key) as Row;
  const { busy, message, run } = useAction();
  return (
    <Card>
      <form key={`${t.key}${t.updated_at}`} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); void run(() => api("PUT", `/api/admin/templates/${key}`, v), "Saved.").then((ok) => ok && onDone()); }}>
        <Select label="Email" value={key} onChange={(e) => setKey(e.target.value)} options={templates.map((x) => ({ value: x.key, label: x.name }))} />
        <TextInput label="Subject" name="subject" defaultValue={t.subject} required />
        <TextArea label="Message" name="body" rows={14} defaultValue={t.body} required />
        <p className="text-[12.5px] leading-relaxed text-[#6e7178]">Words in double brackets, such as {"{{name}}"}, are filled in when you open the email. You can use: name, institution, reference, plan, duration, amount, service, receipt, transaction, start, last_day, account_name, payment_instructions, business_name, business_email.</p>
        <Message value={message} />
        <div><Button type="submit" disabled={busy}>Save template</Button></div>
      </form>
    </Card>
  );
}

function Password() {
  const { busy, message, run } = useAction();
  return (
    <Card>
      <form className="grid max-w-md gap-4" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
        void run(async () => {
          if (v.next !== v.again) throw new Error("The new passwords do not match.");
          return api("POST", "/api/admin/password", { current: v.current, next: v.next });
        }, "Password changed. Other devices were signed out.").then((ok) => ok && form.reset());
      }}>
        <TextInput label="Current password" name="current" type="password" autoComplete="current-password" required />
        <TextInput label="New password" name="next" type="password" autoComplete="new-password" hint="At least 12 characters, with upper case, lower case and a number" required />
        <TextInput label="Repeat new password" name="again" type="password" autoComplete="new-password" required />
        <Message value={message} />
        <div><Button type="submit" disabled={busy}>Change password</Button></div>
      </form>
    </Card>
  );
}

function DataTools({ preview }: { preview: boolean }) {
  const { busy, message, run } = useAction();
  const [resetting, setResetting] = useState(false);
  return (
    <>
      <Card title="Download everything">
        <p className="mb-3 max-w-2xl text-[13px] leading-relaxed text-[#6e7178]">One file with every record, without passwords. It contains personal and financial details, so keep it somewhere safe. For a backup you can restore, use <code className="font-mono text-[12px]">node scripts/db.mjs backup</code>.</p>
        <Message value={message} />
        <Button variant="secondary" disabled={busy} onClick={() => void run(() => openFile("/api/admin/export", `saras-export-${new Date().toISOString().slice(0, 10)}.json`))}>{busy ? "Preparing…" : "Download"}</Button>
      </Card>
      {preview && (
        <Card title="Start the preview again">
          <p className="mb-3 text-[13px] leading-relaxed text-[#6e7178]">Deletes the practice database in this browser, including the preview admin.</p>
          <Button variant="danger" onClick={() => setResetting(true)}>Reset preview</Button>
        </Card>
      )}
      {resetting && <FormDialog title="Reset preview" action="Reset" danger onClose={() => setResetting(false)} onDone={() => undefined} submit={async () => { await (await import("@/preview/server")).resetPreview(); }}><p className="text-[13.5px] text-[#424245]">Everything you tried in this browser will be removed.</p></FormDialog>}
    </>
  );
}
