"use client";
// Reusable gallery editor for institution profiles. Uploads are validated by the
// existing image reader and stored as gallery records with captions and alt text.
import { useRef, useState } from "react";
import type { GalleryImage } from "@/lib/admin-types";
import { readImage, TextInput } from "@/components/admin/ui";
import { LIMITS } from "@/lib/admin-store";

const CATEGORIES = ["Campus", "Classroom", "Laboratory", "Library", "Auditorium", "Infrastructure", "Events", "Student activity"];
const newId = () => `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function GalleryManager({
  photos,
  onChange,
  maxPhotos = 24,
}: {
  photos: GalleryImage[];
  onChange: (photos: GalleryImage[]) => void;
  maxPhotos?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const remaining = Math.max(0, maxPhotos - photos.length);

  const update = (index: number, patch: Partial<GalleryImage>) => {
    onChange(photos.map((photo, i) => (i === index ? { ...photo, ...patch } : photo)));
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    if (remaining === 0) {
      setMessage({ kind: "error", text: `This profile can hold up to ${maxPhotos} photographs. Remove one before adding another.` });
      return;
    }
    setBusy(true);
    setMessage(null);
    const added: GalleryImage[] = [];
    const errors: string[] = [];
    const selected = Array.from(files).slice(0, remaining);
    for (const file of selected) {
      try {
        const result = await readImage(file, LIMITS.imageBytes);
        if (!result.ok) {
          errors.push(`${file.name}: ${result.error}`);
          continue;
        }
        added.push({ id: newId(), url: result.dataUrl, caption: "", alt: "", category: "Campus", featured: photos.length + added.length === 0 });
      } catch {
        errors.push(`${file.name}: Could not read this photograph.`);
      }
    }
    if (added.length) onChange([...photos, ...added]);
    if (errors.length) setMessage({ kind: "error", text: errors.join(" ") });
    else if (added.length) setMessage({ kind: "success", text: `${added.length} photograph${added.length === 1 ? "" : "s"} added. Save the profile to publish the changes.` });
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[14px] border border-dashed border-black/[0.15] bg-[#fbfbfa] p-4">
        <label htmlFor="gallery-photo-upload" className="text-[13px] font-medium text-[#16181d]">Add photographs</label>
        <p className="mt-1 text-[12px] leading-relaxed text-[#6e7178]">
          Choose one or more JPG, PNG or WebP images, up to {Math.round(LIMITS.imageBytes / 1024)} KB each. You can add captions and alternative text after uploading.
        </p>
        <input
          ref={inputRef}
          id="gallery-photo-upload"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={busy || remaining === 0}
          onChange={(e) => void handleFiles(e.target.files)}
          className="mt-3 w-full text-[13px] text-[#424245] file:mr-3 file:rounded-full file:border-0 file:bg-[#f5f4f0] file:px-3.5 file:py-1.5 file:text-[12.5px] file:font-medium disabled:opacity-60"
        />
        {busy && <p role="status" className="mt-2 text-[12.5px] text-[#1f3a93]">Checking and adding photographs…</p>}
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className={`mt-2 text-[12.5px] ${message.kind === "error" ? "text-[#9b1c1c]" : "text-[#1a7a45]"}`}>
            {message.text}
          </p>
        )}
      </div>

      {photos.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-black/[0.15] bg-[#fbfbfa] p-6 text-center text-[13px] text-[#6e7178]">
          No photographs yet. Add campus, classroom, library or event photos here.
        </p>
      ) : (
        <ul className="space-y-3">
          {photos.map((photo, index) => (
            <li key={photo.id ?? index} className="rounded-[14px] border border-black/[0.07] bg-[#fbfbfa] p-3">
              <div className="flex items-start gap-3">
                <img src={photo.url} alt={photo.alt || photo.caption || `Photo ${index + 1}`} className="h-20 w-24 shrink-0 rounded-[8px] border border-black/[0.08] object-cover" />
                <div className="min-w-0 flex-1 space-y-2">
                  <TextInput label={`Caption ${index + 1}`} value={photo.caption} onChange={(e) => update(index, { caption: e.target.value })} placeholder="Science laboratory, Grade 12" />
                  <TextInput label={`Alternative text ${index + 1}`} value={photo.alt} onChange={(e) => update(index, { alt: e.target.value })} placeholder="Students working in a laboratory" />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      aria-label={`Photo ${index + 1} category`}
                      value={photo.category || "Campus"}
                      onChange={(e) => update(index, { category: e.target.value })}
                      className="w-full rounded-[10px] border border-black/[0.12] bg-white px-3 py-2 text-[13px]"
                    >
                      {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                    <div className="flex flex-wrap gap-2 text-[12px]">
                      <button type="button" onClick={() => onChange(photos.map((item, i) => ({ ...item, featured: i === index })))} className="text-[#8b6829] hover:underline" disabled={Boolean(photo.featured)}>
                        {photo.featured ? "Featured" : "Set featured"}
                      </button>
                      <button type="button" onClick={() => onChange(photos.filter((_, i) => i !== index))} className="text-[#9b1c1c] hover:underline">Remove</button>
                    </div>
                  </div>
                  <div className="flex gap-3 text-[12px]">
                    <button type="button" onClick={() => { const next = [...photos]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }} disabled={index === 0} className="text-[#1f3a93] hover:underline disabled:text-[#c7c7cc]">↑ Move up</button>
                    <button type="button" onClick={() => { const next = [...photos]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; onChange(next); }} disabled={index === photos.length - 1} className="text-[#1f3a93] hover:underline disabled:text-[#c7c7cc]">↓ Move down</button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-[#6e7178]">{photos.length} of {maxPhotos} photographs added. Use Move up and Move down to choose the display order; the featured photo is marked in the editor.</p>
    </div>
  );
}
