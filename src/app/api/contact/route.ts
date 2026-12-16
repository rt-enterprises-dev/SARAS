import { db } from "@/db";
import * as s from "@/db/schema";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/contact — stores enquiries from the contact and membership forms.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = clean(body.name, 120);
  const email = clean(body.email, 160);
  const phone = clean(body.phone, 40);
  const subject = clean(body.subject, 160) || "General enquiry";
  const message = clean(body.message, 4000);

  if (!name || !message) return Response.json({ error: "Name and message are required." }, { status: 400 });
  if (!EMAIL.test(email)) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });

  await db.insert(s.contactMessages).values({ name, email, phone: phone || null, subject, message });
  return Response.json({ ok: true, message: "Thanks! We will get back to you soon." }, { status: 201 });
}
