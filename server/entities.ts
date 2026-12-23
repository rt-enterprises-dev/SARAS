// One registry drives listing, editing, publishing and verification for every kind of content.
// The idea and most field definitions come from the earlier server version of SARAS.
// Table and column names are only ever taken from this file, never from a request.
import {
  actor, audit, bad, businessDay, changes, conflict, day, email, getSettings, html, idParam, int, like, missing, money, must, paging, param, pick, readJson,
  siteImage, slugify, text, webUrl, type Ctx, type Db, type Row,
} from "./core";

export type FieldType = "text" | "textarea" | "html" | "int" | "bool" | "date" | "select" | "url" | "email" | "slug" | "image" | "list" | "rows" | "object" | "json" | "money";
type Option = { value: string; label: string };
export interface Column { name: string; label: string; type?: "text" | "textarea" | "image" | "url" }
export interface Field {
  name: string; label: string; type: FieldType; group: string; required?: boolean; options?: Option[]; help?: string; max?: number; columns?: Column[];
  /** Editing this on a verified record sends it back to "Pending review". */
  fact?: boolean;
}
interface Relation { name: string; label: string; table: string; self: string; other: string; target: string }
export interface Entity {
  key: string; table: string; label: string; singular: string; section: "Catalogue" | "Resources" | "Content" | "Advertising" | "Locations";
  description: string; title: string; fields: Field[]; list: { name: string; label: string }[]; search: string[]; order: string;
  status?: "publish_status" | "status"; verify?: boolean; flag?: string; relations?: Relation[]; revisions?: boolean; hasSlug?: boolean; touch?: boolean;
  path?: (r: Row) => string | null;
}

const opts = (...values: string[]): Option[] => values.map((v) => ({ value: v, label: v }));
const f = (group: string, name: string, label: string, type: FieldType = "text", extra: Partial<Field> = {}): Field => ({ group, name, label, type, ...extra });
const fact = { fact: true } as const;

const LOGO_SIZE = opts("small", "medium", "large");
const LOGO_POSITION = opts("bottom-left", "top-left");
const LEVEL = opts("Secondary", "Higher Secondary (+2)", "Bachelor's", "Master's", "Entrance Preparation");
const isEarly = (r: Row) => (r.levels ?? []).includes("Early Childhood");
export const institutionPath = (r: Row) => `/${(r.levels ?? []).includes("College") || !(r.levels ?? []).some((l: string) => l === "School" || l === "Early Childhood") ? "colleges" : "schools"}/${r.slug}`;

export const ENTITIES: Entity[] = [
  {
    key: "institutions", table: "institutions", label: "Schools and colleges", singular: "institution", section: "Catalogue", title: "name", hasSlug: true, touch: true,
    description: "Schools, colleges and early childhood centres. The levels you choose decide which directory a record appears in.",
    list: [{ name: "levels", label: "Levels" }, { name: "district", label: "District" }, { name: "institute_type", label: "Ownership" }],
    search: ["name", "city", "district", "slug"], order: "order_no NULLS LAST, name", status: "publish_status", verify: true, flag: "is_verified", path: institutionPath,
    relations: [
      { name: "degrees", label: "Degrees offered", table: "institution_degrees", self: "institution_id", other: "degree_id", target: "degrees" },
      { name: "universities", label: "Affiliated universities", table: "institution_universities", self: "institution_id", other: "university_id", target: "universities" },
    ],
    fields: [
      f("Basics", "name", "Name", "text", { required: true, max: 160, ...fact }),
      f("Basics", "slug", "Web address", "slug", { help: "Leave empty to create it from the name." }),
      f("Basics", "levels", "Levels", "list", { required: true, options: opts("College", "School", "Early Childhood"), help: "A school never appears as a college unless both are ticked.", ...fact }),
      f("Basics", "institute_type", "Ownership", "select", { options: opts("Private", "Public", "Community"), ...fact }),
      f("Basics", "established_year", "Established year", "int", fact),
      f("Basics", "accreditation", "Accreditation", "text", fact),
      f("Basics", "order_no", "Position in lists", "int", { help: "Lower numbers come first. Paid plans never change this." }),
      f("About", "description", "Description", "textarea", { max: 6000, ...fact }),
      f("About", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Location", "province", "Province", "select", { options: opts("Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim") }),
      f("Location", "district", "District", "text", fact),
      f("Location", "city", "Municipality or area", "text", fact),
      f("Location", "street", "Street address", "text", fact),
      f("Location", "google_map_url", "Google Maps link", "url"),
      f("Contact", "website_url", "Website", "url", fact),
      f("Contact", "email", "Email", "email", fact),
      f("Contact", "whatsapp", "WhatsApp number", "text", { max: 40, ...fact }),
      f("Contact", "contacts", "Phone numbers", "rows", { columns: [{ name: "contact_number", label: "Phone number" }], ...fact }),
      f("Contact", "social_facebook", "Facebook", "url"),
      f("Contact", "social_instagram", "Instagram", "url"),
      f("Contact", "social_linkedin", "LinkedIn", "url"),
      f("Courses and fees", "programs", "Courses and fees", "rows", { columns: [{ name: "title", label: "Course" }, { name: "duration", label: "Duration" }, { name: "fee", label: "Fee" }], help: "Only enter a fee you have confirmed.", ...fact }),
      f("Courses and fees", "fee_structure", "Fee notes", "html", fact),
      f("Courses and fees", "scholarship", "Scholarships", "html", fact),
      f("Admissions", "admission_status", "Admission status", "select", { options: [{ value: "unverified", label: "Not confirmed" }, { value: "open", label: "Open" }, { value: "upcoming", label: "Opening soon" }, { value: "closed", label: "Closed" }], ...fact }),
      f("Admissions", "admission_requirements", "Admission requirements", "textarea", { max: 4000, ...fact }),
      f("Admissions", "admission_url", "Admission page", "url", fact),
      f("Admissions", "admissions", "Admission notes", "rows", { columns: [{ name: "text", label: "Note", type: "textarea" }] }),
      f("Campus", "facilities", "Facilities", "rows", { columns: [{ name: "title", label: "Facility" }], ...fact }),
      f("Campus", "faculty_info", "Teaching staff", "textarea", { max: 4000, ...fact }),
      f("Campus", "student_support", "Student support", "textarea", { max: 2000 }),
      f("School details", "school_categories", "School stages", "list", { options: opts("Playgroup", "Nursery", "Kindergarten", "Pre-Primary", "Montessori", "Primary", "Secondary", "Higher Secondary"), ...fact }),
      f("School details", "streams", "+2 streams", "rows", { columns: [{ name: "title", label: "Stream" }], ...fact }),
      f("School details", "boards", "Examination boards", "rows", { columns: [{ name: "title", label: "Board" }] }),
      f("School details", "curriculum_type", "Curriculum", "text", fact),
      f("School details", "age_group_label", "Age group", "text", { help: "For example 2 to 6 years." }),
      f("School details", "learning_environment", "Learning environment", "textarea", { max: 2000 }),
      f("Pictures", "logo", "Logo", "image", { help: "Only use a logo the institution has allowed SARAS to show." }),
      f("Pictures", "logo_verified", "The institution allowed this logo", "bool"),
      f("Pictures", "logo_size", "Logo size", "select", { options: LOGO_SIZE }),
      f("Pictures", "logo_position", "Logo position", "select", { options: LOGO_POSITION }),
      f("Pictures", "featured_img", "Main photo", "image"),
      f("Pictures", "banner_image", "Wide campus banner", "image"),
      f("Pictures", "banner_alt", "Banner description", "text", { help: "Describes the photo for people who cannot see it." }),
      f("Pictures", "gallery", "Gallery", "rows", { columns: [{ name: "url", label: "Photo", type: "image" }, { name: "caption", label: "Caption" }, { name: "alt", label: "Description" }] }),
    ],
  },
  {
    key: "universities", table: "universities", label: "Universities", singular: "university", section: "Catalogue", title: "fullname", hasSlug: true, touch: true,
    description: "Awarding universities. Colleges link to these as their affiliation.",
    list: [{ name: "city", label: "City" }, { name: "type_of_institute", label: "Ownership" }], search: ["fullname", "city", "slug"], order: "order_no NULLS LAST, fullname", status: "publish_status", verify: true, path: (r) => `/universities/${r.slug}`,
    fields: [
      f("Basics", "fullname", "Name", "text", { required: true, max: 160, ...fact }),
      f("Basics", "slug", "Web address", "slug"),
      f("Basics", "type_of_institute", "Ownership", "select", { options: opts("Public", "Private"), ...fact }),
      f("Basics", "established_on", "Established", "text", fact),
      f("Basics", "order_no", "Position in lists", "int"),
      f("About", "description", "Description", "textarea", { max: 6000, ...fact }),
      f("About", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Location", "country", "Country"),
      f("Location", "state", "Province", "text", fact),
      f("Location", "city", "City", "text", fact),
      f("Location", "street", "Street address"),
      f("Contact", "contact", "Contact details", "object", { columns: [{ name: "website_url", label: "Website", type: "url" }, { name: "email", label: "Email" }, { name: "phone_number", label: "Phone" }], ...fact }),
      f("Rankings", "qs_ranking", "QS ranking", "int", fact),
      f("Rankings", "the_ranking", "Times Higher Education ranking", "text", fact),
      f("Pictures", "logo", "Logo", "image"),
      f("Pictures", "logo_verified", "The university allowed this logo", "bool"),
      f("Pictures", "logo_size", "Logo size", "select", { options: LOGO_SIZE }),
      f("Pictures", "logo_position", "Logo position", "select", { options: LOGO_POSITION }),
      f("Pictures", "featured_image", "Main photo", "image"),
    ],
  },
  {
    key: "consultancies", table: "consultancies", label: "Study abroad consultancies", singular: "consultancy", section: "Catalogue", title: "title", hasSlug: true, touch: true,
    description: "Consultancy listings with licence evidence. A licence can only be marked verified with a number, an authority and a note about how it was checked.",
    list: [{ name: "city", label: "City" }, { name: "destination", label: "Destinations" }], search: ["title", "city", "destination", "slug"], order: "order_no NULLS LAST, title", status: "publish_status", verify: true, flag: "is_verified", path: (r) => `/consultancy/${r.slug}`,
    fields: [
      f("Basics", "title", "Name", "text", { required: true, max: 160, ...fact }),
      f("Basics", "slug", "Web address", "slug"),
      f("Basics", "destination", "Destinations", "text", { max: 400, help: "Countries, separated by commas.", ...fact }),
      f("Basics", "courses", "Services", "rows", { columns: [{ name: "title", label: "Service" }, { name: "fee", label: "Fee" }] }),
      f("Basics", "order_no", "Position in lists", "int"),
      f("About", "description", "Description", "html", fact),
      f("About", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Location", "district", "District", "text", fact),
      f("Location", "city", "City", "text", fact),
      f("Location", "street", "Street address", "text", fact),
      f("Location", "google_map_url", "Google Maps link", "url"),
      f("Contact", "contact", "Phone", "text", fact),
      f("Contact", "email", "Email", "email", fact),
      f("Contact", "whatsapp", "WhatsApp number", "text", { max: 40 }),
      f("Contact", "website_url", "Website", "url", fact),
      f("Contact", "video_url", "YouTube video", "url"),
      f("Licence", "registration_number", "Business registration number", "text", fact),
      f("Licence", "licence_number", "Licence number", "text", fact),
      f("Licence", "licence_authority", "Issuing authority", "text", fact),
      f("Licence", "licence_valid_until", "Valid until", "date", fact),
      f("Licence", "licence_note", "How the licence was checked", "textarea", { max: 1000 }),
      f("Licence", "licence_verified", "I checked this licence against an official record", "bool"),
      f("Pictures", "logo", "Logo", "image"),
      f("Pictures", "logo_verified", "The consultancy allowed this logo", "bool"),
      f("Pictures", "featured_image", "Main photo", "image"),
    ],
  },
  {
    key: "degrees", table: "degrees", label: "Degrees", singular: "degree", section: "Catalogue", title: "title", hasSlug: true, touch: true, description: "Degree titles that colleges offer.",
    list: [{ name: "short_name", label: "Short name" }], search: ["title", "short_name", "slug"], order: "order_no NULLS LAST, title", status: "publish_status", path: (r) => `/degree/${r.slug}`,
    relations: [{ name: "disciplines", label: "Fields of study", table: "degree_disciplines", self: "degree_id", other: "discipline_id", target: "disciplines" }],
    fields: [
      f("Basics", "title", "Title", "text", { required: true, max: 200 }), f("Basics", "short_name", "Short name"), f("Basics", "slug", "Web address", "slug"), f("Basics", "order_no", "Position in lists", "int"),
      f("About", "description", "Summary", "textarea", { max: 2000 }), f("About", "content", "Full text", "html"), f("About", "meta_description", "Search engine description", "textarea", { max: 320 }), f("About", "featured_image", "Picture", "image"),
    ],
  },
  {
    key: "disciplines", table: "disciplines", label: "Fields of study", singular: "field of study", section: "Catalogue", title: "title", hasSlug: true, touch: true, description: "Groups of related degrees.",
    list: [{ name: "order_no", label: "Position" }], search: ["title", "slug"], order: "order_no NULLS LAST, title", status: "publish_status", path: (r) => `/disciplines/${r.slug}`,
    fields: [
      f("Basics", "title", "Title", "text", { required: true }), f("Basics", "slug", "Web address", "slug"), f("Basics", "order_no", "Position in lists", "int"),
      f("About", "description", "Summary", "textarea", { max: 2000 }), f("About", "content", "Full text", "html"), f("About", "meta_description", "Search engine description", "textarea", { max: 320 }), f("About", "featured_image", "Picture", "image"),
    ],
  },
  {
    key: "programs", table: "programs", label: "Programmes", singular: "programme", section: "Catalogue", title: "title", hasSlug: true, touch: true, description: "Course guides: length, entry rules, curriculum and careers.",
    list: [{ name: "code", label: "Code" }, { name: "level_name", label: "Level" }], search: ["title", "code", "slug"], order: "title", status: "publish_status", verify: true, path: (r) => `/programs/${r.slug}`,
    relations: [
      { name: "degrees", label: "Degree", table: "program_degrees", self: "program_id", other: "degree_id", target: "degrees" },
      { name: "universities", label: "Universities", table: "program_universities", self: "program_id", other: "university_id", target: "universities" },
    ],
    fields: [
      f("Basics", "title", "Title", "text", { required: true }), f("Basics", "code", "Code"), f("Basics", "slug", "Web address", "slug"), f("Basics", "level_name", "Level", "select", { options: LEVEL, ...fact }),
      f("Basics", "duration", "Duration", "text", fact), f("Basics", "credits", "Credits", "text", fact), f("Basics", "language", "Language", "text", fact), f("Basics", "fee", "Fee", "text", fact),
      f("Basics", "delivery_type", "Semester or yearly", "text", fact), f("Basics", "delivery_mode", "On campus or online", "text", fact),
      f("About", "eligibility_criteria", "Who can apply", "html", fact), f("About", "curriculum", "What is taught", "html", fact), f("About", "learning_outcomes", "What students learn to do", "html"), f("About", "careers", "Careers", "html"), f("About", "meta_description", "Search engine description", "textarea", { max: 320 }),
    ],
  },
  {
    key: "admission-deadlines", table: "admission_deadlines", label: "Admission calendar", singular: "admission date", section: "Catalogue", title: "title", touch: true,
    description: "Opening dates, application deadlines and exam dates. A date is shown as confirmed only after you verify it.",
    list: [{ name: "opens_on", label: "Opens" }, { name: "closes_on", label: "Deadline" }, { name: "exam_on", label: "Exam" }], search: ["title", "notice"], order: "coalesce(closes_on, exam_on, opens_on) NULLS LAST, id", status: "publish_status", verify: true, path: () => "/admission",
    fields: [
      f("Dates", "title", "Title", "text", { required: true, help: "For example BSc CSIT admission 2083." }), f("Dates", "institution_id", "Institution", "select", { help: "institutions" }), f("Dates", "degree_id", "Degree", "select", { help: "degrees" }),
      f("Dates", "opens_on", "Applications open", "date", fact), f("Dates", "closes_on", "Application deadline", "date", fact), f("Dates", "exam_on", "Exam date", "date", fact), f("Dates", "notice", "Important notice", "textarea", { max: 1500, ...fact }),
    ],
  },
  {
    key: "scholarships", table: "scholarships", label: "Scholarships", singular: "scholarship", section: "Resources", title: "name", hasSlug: true, touch: true, description: "Scholarships expire by themselves the day after their deadline.",
    list: [{ name: "category", label: "Category" }, { name: "deadline_on", label: "Deadline" }], search: ["name", "provider", "category", "slug"], order: "order_no NULLS LAST, name", status: "publish_status", verify: true, path: (r) => `/scholarship/${r.slug}`,
    fields: [
      f("Basics", "name", "Name", "text", { required: true, max: 200, ...fact }), f("Basics", "slug", "Web address", "slug"), f("Basics", "provider", "Provider", "text", fact), f("Basics", "category", "Category"), f("Basics", "education_level", "Education level", "text", fact), f("Basics", "location", "Location", "text", fact), f("Basics", "order_no", "Position in lists", "int"),
      f("Details", "description", "Description", "html", fact), f("Details", "eligibility", "Who can apply", "html", fact), f("Details", "amount", "Benefits", "text", { max: 400, ...fact }), f("Details", "contact_info", "Contact", "textarea", { max: 1000 }), f("Details", "meta_description", "Search engine description", "textarea", { max: 320 }), f("Details", "featured_image", "Picture", "image"),
      f("Dates", "opens_on", "Applications open", "date", fact), f("Dates", "deadline_on", "Application deadline", "date", fact), f("Dates", "application_url", "Application link", "url", fact),
    ],
  },
  {
    key: "exams", table: "exams", label: "Entrance exams", singular: "exam", section: "Resources", title: "title", hasSlug: true, touch: true, description: "Entrance and board examinations.",
    list: [{ name: "category_name", label: "Category" }, { name: "exam_date", label: "Exam date" }], search: ["title", "category_name", "conducted_by", "slug"], order: "title", status: "publish_status", verify: true, path: (r) => `/exams/${r.slug}`,
    fields: [
      f("Basics", "title", "Title", "text", { required: true, ...fact }), f("Basics", "slug", "Web address", "slug"), f("Basics", "category_name", "Category"), f("Basics", "level_name", "Level", "text", fact), f("Basics", "conducted_by", "Conducted by", "text", fact), f("Basics", "status", "Status note"),
      f("Details", "description", "Description", "html", fact), f("Details", "syllabus", "Syllabus", "html", fact), f("Details", "full_marks", "Full marks", "text", fact), f("Details", "duration", "Duration", "text", fact), f("Details", "normal_fee", "Fee", "text", fact), f("Details", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Dates", "opening_date", "Applications open", "text", fact), f("Dates", "closing_date", "Application deadline", "text", fact), f("Dates", "exam_date", "Exam date", "text", { help: "Write \"Official date to be confirmed\" until the official notice is out.", ...fact }),
    ],
  },
  {
    key: "jobs", table: "vacancies", label: "Jobs and internships", singular: "job", section: "Resources", title: "title", hasSlug: true, touch: true, description: "Jobs leave the website by themselves the day after their deadline. Sample listings are always labelled.",
    list: [{ name: "organization", label: "Organization" }, { name: "job_type", label: "Type" }, { name: "deadline_on", label: "Deadline" }, { name: "is_sample", label: "Sample" }], search: ["title", "organization", "category", "slug"], order: "is_sample, created_at DESC NULLS LAST, id", status: "publish_status", verify: true, path: () => "/jobs",
    fields: [
      f("Basics", "title", "Job title", "text", { required: true, ...fact }), f("Basics", "slug", "Web address", "slug"), f("Basics", "organization", "Organization", "text", { required: true, ...fact }), f("Basics", "category", "Category"),
      f("Basics", "job_type", "Type", "select", { required: true, options: opts("Internship", "Part-Time", "Full-Time", "Fellowship", "Contract"), ...fact }), f("Basics", "work_mode", "Work mode", "select", { required: true, options: opts("On-site", "Remote", "Hybrid"), ...fact }), f("Basics", "location", "Location", "text", fact),
      f("Basics", "stipend", "Salary or stipend", "text", { help: "Only enter what the employer confirmed.", ...fact }), f("Basics", "is_sample", "This is a sample listing, not a real job", "bool"), f("Basics", "is_sponsored", "Paid placement (shows a \"Sponsored\" label)", "bool"),
      f("Details", "description", "Description", "textarea", { max: 8000, required: true, ...fact }), f("Details", "content", "Full text", "html", fact), f("Details", "eligibility", "Who can apply", "textarea", { max: 3000, ...fact }), f("Details", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Applying", "deadline_on", "Application deadline", "date", fact), f("Applying", "apply_url", "Application link", "url", fact), f("Applying", "apply_email", "Application email", "email", fact),
    ],
  },
  {
    key: "short-courses", table: "short_courses", label: "Short courses", singular: "short course", section: "Resources", title: "title", hasSlug: true, touch: true, description: "Skill and training courses.",
    list: [{ name: "course_type", label: "Type" }, { name: "institution_name", label: "Provider" }], search: ["title", "institution_name", "course_type", "slug"], order: "title", status: "publish_status", verify: true, path: (r) => `/short-term-courses/${r.slug}`,
    fields: [
      f("Basics", "title", "Title", "text", { required: true, ...fact }), f("Basics", "slug", "Web address", "slug"), f("Basics", "institution_name", "Provider", "text", fact), f("Basics", "course_type", "Type"), f("Basics", "location", "Location", "text", fact), f("Basics", "duration", "Duration", "text", fact), f("Basics", "price", "Price", "text", fact), f("Basics", "is_featured", "Show first in the list", "bool"),
      f("Details", "description", "Summary", "html", fact), f("Details", "content", "Full text", "html", fact), f("Details", "meta_description", "Search engine description", "textarea", { max: 320 }), f("Details", "thumbnail_image", "Picture", "image"),
    ],
  },
  {
    key: "notes", table: "study_notes", label: "Study notes", singular: "study note", section: "Resources", title: "title", hasSlug: true, touch: true, description: "A note says \"Pending review\" on the website until a subject teacher has checked it.",
    list: [{ name: "subject", label: "Subject" }, { name: "academic_year", label: "Class" }], search: ["title", "subject", "chapter_title", "slug"], order: "subject, chapter_number NULLS LAST, title", status: "status", verify: true, flag: "is_verified", path: (r) => `/notes/${r.slug}`,
    fields: [
      f("Basics", "title", "Title", "text", { required: true }), f("Basics", "slug", "Web address", "slug"), f("Basics", "education_level", "Education level", "select", { required: true, options: LEVEL }), f("Basics", "academic_year", "Class or semester"), f("Basics", "subject", "Subject", "text", { required: true }), f("Basics", "chapter_number", "Chapter number", "int"), f("Basics", "chapter_title", "Chapter"), f("Basics", "topic", "Topic"),
      f("Basics", "note_type", "Type", "select", { required: true, options: [{ value: "chapter_note", label: "Chapter note" }, { value: "summary", label: "Summary" }, { value: "formula_sheet", label: "Formulas and summary" }, { value: "important_questions", label: "Important questions" }, { value: "note", label: "Note" }] }),
      f("Content", "summary", "Summary", "textarea", { max: 2000, ...fact }), f("Content", "content", "Full text", "html", fact),
      f("Content", "key_concepts", "Key ideas", "rows", { columns: [{ name: "term", label: "Term" }, { name: "definition", label: "Meaning", type: "textarea" }], ...fact }),
      f("Content", "formulas", "Formulas", "rows", { columns: [{ name: "label", label: "Name" }, { name: "formula", label: "Formula" }, { name: "note", label: "Note" }], ...fact }),
      f("Content", "questions", "Questions", "rows", { columns: [{ name: "type", label: "Type (short, long, numerical or mcq)" }, { name: "question", label: "Question", type: "textarea" }, { name: "answer", label: "Answer", type: "textarea" }], ...fact }),
      f("Content", "tags", "Tags", "list"), f("Content", "pdf_url", "PDF file", "image", { help: "Choose a public document from the media library." }), f("Content", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Source", "author_name", "Author"), f("Source", "reviewer_name", "Checked by"), f("Source", "source_reference", "Curriculum reference", "text", { max: 400 }),
    ],
  },
  {
    key: "papers", table: "exam_papers", label: "Exam papers", singular: "exam paper", section: "Resources", title: "title", hasSlug: true, touch: true, description: "Real past papers and practice sets are kept apart. A past paper needs its source.",
    list: [{ name: "paper_kind", label: "Kind" }, { name: "subject", label: "Subject" }, { name: "exam_year", label: "Year" }], search: ["title", "subject", "board_or_body", "slug"], order: "exam_year DESC, title", status: "status", verify: true, path: (r) => `/past-papers/${r.slug}`,
    fields: [
      f("Basics", "title", "Title", "text", { required: true }), f("Basics", "slug", "Web address", "slug"),
      f("Basics", "paper_kind", "Kind", "select", { required: true, options: [{ value: "past_paper", label: "Real past paper" }, { value: "model_paper", label: "Model paper" }, { value: "sample_set", label: "Practice set" }], ...fact }),
      f("Basics", "education_level", "Education level", "select", { required: true, options: LEVEL }), f("Basics", "subject", "Subject", "text", { required: true }), f("Basics", "board_or_body", "Board or university", "text", fact), f("Basics", "program_name", "Programme"), f("Basics", "exam_year", "Year (AD)", "int", { required: true, ...fact }), f("Basics", "exam_year_bs", "Year (BS)"), f("Basics", "exam_cycle", "Exam session"),
      f("Basics", "full_marks", "Full marks", "int"), f("Basics", "pass_marks", "Pass marks", "int"), f("Basics", "duration_minutes", "Minutes", "int"),
      f("Content", "questions_content", "Questions", "html", fact), f("Content", "pdf_url", "PDF file", "image"), f("Content", "has_solution", "Has a solution", "bool"), f("Content", "solution_content", "Solution", "html"), f("Content", "solution_pdf_url", "Solution PDF", "image"), f("Content", "meta_description", "Search engine description", "textarea", { max: 320 }),
      f("Source", "source_name", "Source", "text", { required: true, max: 300, ...fact }), f("Source", "verification_note", "Source note shown to readers", "textarea", { max: 1000 }), f("Source", "authenticity_verified", "I compared this with the official paper", "bool"),
    ],
  },
  {
    key: "pages", table: "cms_pages", label: "Guide pages", singular: "page", section: "Content", title: "title", hasSlug: true, touch: true, revisions: true, description: "Articles and guides at /p/ addresses.",
    list: [{ name: "slug", label: "Address" }], search: ["title", "slug"], order: "nav_order, title", status: "status", path: (r) => `/p/${r.slug}`,
    fields: [
      f("Page", "title", "Title", "text", { required: true }), f("Page", "slug", "Web address", "slug"), f("Page", "eyebrow", "Small heading"), f("Page", "subtitle", "Introduction", "textarea", { max: 600 }), f("Page", "content", "Text", "html"),
      f("Page", "blocks", "Content blocks", "json", { help: "Advanced. A list of blocks with type, heading and body." }), f("Page", "hero_image", "Picture", "image"), f("Page", "hero_image_alt", "Picture description"),
      f("Menus", "show_in_footer", "Show in the footer", "bool"), f("Menus", "nav_label", "Menu label"), f("Menus", "nav_order", "Position", "int"),
      f("Search engines", "meta_title", "Search title"), f("Search engines", "meta_description", "Search description", "textarea", { max: 320 }), f("Search engines", "no_index", "Hide from search engines", "bool"),
    ],
  },
  {
    key: "popular-searches", table: "popular_searches", label: "Popular searches", singular: "search", section: "Content", title: "term", description: "Suggestions under the search box.", list: [{ name: "position", label: "Position" }], search: ["term"], order: "position, id",
    fields: [f("Search", "term", "Search words", "text", { required: true, max: 60 }), f("Search", "position", "Position", "int")],
  },
  {
    key: "localities", table: "localities", label: "Locations", singular: "location", section: "Locations", title: "name", description: "Municipalities and areas inside each district. The 7 provinces and 77 districts are built in.", list: [{ name: "district", label: "District" }, { name: "kind", label: "Kind" }], search: ["name", "district"], order: "district, name",
    fields: [f("Location", "district", "District", "text", { required: true }), f("Location", "name", "Name", "text", { required: true }), f("Location", "kind", "Kind", "select", { required: true, options: opts("Metropolitan City", "Sub-Metropolitan City", "Municipality", "Rural Municipality", "Ward", "Other / Locality") })],
  },
  {
    key: "advertisers", table: "advertisers", label: "Advertisers", singular: "advertiser", section: "Advertising", title: "company", touch: true, description: "Companies that buy advertising.", list: [{ name: "category", label: "Category" }, { name: "email", label: "Email" }, { name: "is_active", label: "Active" }], search: ["company", "contact_name", "email"], order: "company",
    fields: [f("Advertiser", "company", "Company", "text", { required: true }), f("Advertiser", "category", "Category"), f("Advertiser", "contact_name", "Contact person"), f("Advertiser", "email", "Email", "email"), f("Advertiser", "phone", "Phone"), f("Advertiser", "address", "Address"), f("Advertiser", "notes", "Private notes", "textarea", { max: 3000 }), f("Advertiser", "is_active", "Active", "bool")],
  },
  {
    key: "ad-packages", table: "ad_packages", label: "Advertising packages", singular: "package", section: "Advertising", title: "name", touch: true, description: "Ready-made offers: a place, a length and a price.", list: [{ name: "duration_days", label: "Days" }, { name: "amount_minor", label: "Price" }, { name: "is_active", label: "Active" }], search: ["name"], order: "name",
    fields: [f("Package", "name", "Name", "text", { required: true }), f("Package", "placement_id", "Place on the website", "select", { help: "ad-placements" }), f("Package", "duration_days", "Days", "int", { required: true }), f("Package", "amount_minor", "Price", "money", { help: "Leave empty until you have decided." }), f("Package", "impression_limit", "Maximum views", "int"), f("Package", "notes", "Notes", "textarea", { max: 2000 }), f("Package", "is_active", "Active", "bool")],
  },
  {
    key: "ad-placements", table: "ad_placements", label: "Advertising places", singular: "place", section: "Advertising", title: "label", touch: true, description: "The spots on the website where an advertisement can appear.", list: [{ name: "position", label: "Position" }, { name: "max_slots", label: "Adverts at once" }, { name: "is_active", label: "Active" }], search: ["label", "key"], order: "id",
    fields: [f("Place", "label", "Name", "text", { required: true }), f("Place", "recommended_size", "Picture size"), f("Place", "max_slots", "Adverts at the same time", "int", { required: true }), f("Place", "is_exclusive", "Only one advertiser at a time", "bool"), f("Place", "is_active", "Active", "bool")],
  },
];

const BY_KEY = new Map(ENTITIES.map((e) => [e.key, e]));
export function entity(key: string): Entity {
  const found = BY_KEY.get(key);
  if (!found) throw missing("Section");
  return found;
}
const LINKED: Record<string, string> = { institution_id: "institutions", degree_id: "degrees", placement_id: "ad-placements" };
const FIXED = new Set(["ad-placements"]);

export function definitions() {
  return ENTITIES.map(({ path: _path, table: _table, relations, fields, ...e }) => ({
    ...e,
    canCreate: !FIXED.has(e.key),
    fields: fields.map((x) => (LINKED[x.name] && x.type === "select" ? { ...x, help: undefined, linked: LINKED[x.name] } : x)),
    relations: (relations ?? []).map((r) => ({ name: r.name, label: r.label, target: r.target })),
  }));
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */
export async function listRecords(c: Ctx) {
  const e = entity(c.params.key);
  const { page, size, offset } = paging(c);
  const where: string[] = [];
  const values: unknown[] = [];
  const add = (sql: (n: string) => string, v: unknown) => where.push(sql(`$${values.push(v)}`));
  const q = param(c, "q");
  if (q) {
    const n = `$${values.push(like(q))}`;
    where.push(`(${e.search.map((s) => `${s} ILIKE ${n}`).join(" OR ")})`);
  }
  if (e.status && param(c, "status")) add((n) => `${e.status} = ${n}`, param(c, "status"));
  if (e.verify && param(c, "verification")) add((n) => `verification_status = ${n}`, param(c, "verification"));
  if (e.key === "institutions" && param(c, "level")) add((n) => `levels @> ${n}::jsonb`, JSON.stringify([param(c, "level")]));
  const sql = where.length ? ` WHERE ${where.join(" AND ")}` : "";
  const cols = [...new Set(["id", `${e.title} AS title`, ...(e.hasSlug ? ["slug"] : []), ...(e.status ? [`${e.status} AS publish`] : []), ...(e.verify ? ["verification_status", "next_review_on"] : []), ...e.list.map((l) => l.name)])];
  const [items, [count]] = [
    await c.db.query(`SELECT ${cols.join(", ")} FROM ${e.table}${sql} ORDER BY ${e.order} LIMIT ${size} OFFSET ${offset}`, values),
    await c.db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${e.table}${sql}`, values),
  ];
  return { items, total: count.n, page, pages: Math.max(1, Math.ceil(count.n / size)) };
}

export async function getRecord(c: Ctx) {
  const e = entity(c.params.key);
  const id = idParam(c);
  const [row] = await c.db.query(`SELECT * FROM ${e.table} WHERE id = $1`, [id]);
  if (!row) throw missing(e.singular);
  const relations: Record<string, number[]> = {};
  for (const r of e.relations ?? []) relations[r.name] = (await c.db.query(`SELECT ${r.other} AS id FROM ${r.table} WHERE ${r.self} = $1 ORDER BY 1`, [id])).map((x) => x.id);
  const history = e.verify ? await c.db.query("SELECT to_status, from_status, source_url, source_note, note, actor_email, created_at FROM verification_history WHERE entity = $1 AND entity_id = $2 ORDER BY id DESC LIMIT 20", [e.key, id]) : [];
  const edits = await c.db.query("SELECT action, summary, actor_email, created_at FROM audit_logs WHERE entity = $1 AND entity_id = $2 ORDER BY id DESC LIMIT 20", [e.key, String(id)]);
  const representations = e.key === "consultancies" ? await c.db.query("SELECT * FROM consultancy_representations WHERE consultancy_id = $1 ORDER BY id", [id]) : undefined;
  return { record: row, relations, history, edits, representations, publicPath: e.path?.(row) ?? null };
}

export async function options(c: Ctx) {
  const e = entity(c.params.key);
  const rows = await c.db.query(`SELECT id, ${e.title} AS label${e.key === "institutions" ? ", district AS hint" : ""} FROM ${e.table} ORDER BY 2 LIMIT 3000`);
  return { items: rows };
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */
const JSONB = new Set<FieldType>(["list", "rows", "object", "json"]);

function cleanRows(field: Field, value: unknown): Row[] {
  if (value == null || value === "") return [];
  if (!Array.isArray(value)) throw bad(`${field.label} is not in the right format.`);
  if (value.length > 100) throw bad(`${field.label} can have at most 100 entries.`);
  return value
    .map((item: Row, i) => {
      const out: Row = {};
      for (const col of field.columns ?? []) {
        const label = `${field.label}, row ${i + 1}, ${col.label.toLowerCase()}`;
        const v = item?.[col.name];
        const clean = col.type === "image" ? siteImage(v, label) : col.type === "url" ? webUrl(v, label) : text(v, label, { max: col.type === "textarea" ? 4000 : 400 });
        if (clean) out[col.name] = clean;
      }
      if (field.name === "gallery" && out.url) out.id = typeof item.id === "string" ? item.id.slice(0, 40) : `photo-${i + 1}`;
      if (field.name === "questions" && Array.isArray(item?.options)) out.options = item.options.map((o: unknown) => String(o).slice(0, 300)).slice(0, 8);
      if (field.name === "questions" && Number.isInteger(item?.marks)) out.marks = item.marks;
      return out;
    })
    .filter((r) => Object.keys(r).some((k) => k !== "id"));
}

function clean(field: Field, value: unknown, currency: string): unknown {
  const { label, max } = field;
  switch (field.type) {
    case "textarea": return text(value, label, { max: max ?? 4000 });
    case "html": return html(value, label, max);
    case "int": return int(value, label);
    case "bool": return value === true;
    case "date": return day(value, label);
    case "url": return webUrl(value, label);
    case "email": return email(value, label);
    case "image": return siteImage(value, label);
    case "slug": {
      const s = text(value, label, { max: 90 });
      if (s && slugify(s) !== s) throw bad("The web address can only use small letters, numbers and hyphens.");
      return s;
    }
    case "money": return value === null || value === undefined || value === "" ? null : money(value, currency, label, { zero: true });
    case "select":
      if (value === null || value === undefined || value === "") return null;
      return field.options ? pick(value, field.options.map((o) => o.value), label) : int(value, label);
    case "list": {
      const items = Array.isArray(value) ? value : String(value ?? "").split(",");
      const out = [...new Set(items.map((v) => text(v, label, { max: 80 })).filter((v): v is string => Boolean(v)))];
      if (field.options) for (const v of out) pick(v, field.options.map((o) => o.value), label);
      return out;
    }
    case "rows": return cleanRows(field, value);
    case "object": {
      const [first] = cleanRows(field, value ? [value] : []);
      return first ?? null;
    }
    case "json": {
      if (value == null || value === "") return [];
      if (!Array.isArray(value)) throw bad(`${label} must be a list of blocks.`);
      const raw = JSON.stringify(value);
      html(raw.replace(/\\"/g, '"'), label, 120_000);
      return value;
    }
    default: return text(value, label, { max });
  }
}

export async function saveRecord(c: Ctx) {
  const e = entity(c.params.key);
  const me = actor(c);
  const body = await readJson(c.req);
  const input = (body.record ?? {}) as Row;
  const settings = await getSettings(c.db);
  const id = c.params.id ? idParam(c) : null;
  if (!id && FIXED.has(e.key)) throw bad("New entries cannot be added here.");

  return c.db.tx(async (db) => {
    const before = id ? (await db.query(`SELECT * FROM ${e.table} WHERE id = $1 FOR UPDATE`, [id]))[0] : {};
    if (!before) throw missing(e.singular);
    const next: Row = {};
    for (const field of e.fields) {
      if (!(field.name in input)) continue; // only touch what was sent
      next[field.name] = clean(field, input[field.name], settings.currency);
    }
    for (const field of e.fields) {
      const value = field.name in next ? next[field.name] : before[field.name];
      if (field.required && (value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length))) throw bad(`${field.label} is required.`);
    }
    const title = String(next[e.title] ?? before[e.title] ?? "");
    if (e.hasSlug && !(next.slug ?? before.slug)) next.slug = await freeSlug(db, e, slugify(title));
    if (e.hasSlug && "slug" in next && !next.slug) next.slug = before.slug ?? (await freeSlug(db, e, slugify(title)));
    checkRules(e, { ...before, ...next });
    if (e.key === "ad-packages" && next.amount_minor != null) next.currency = settings.currency;
    if (e.key === "consultancies" && "licence_verified" in next) next.licence_verified_at = next.licence_verified ? (before.licence_verified_at ?? c.now.toISOString()) : null;

    const diff = changes(before, next);
    // Changing a fact on a verified record means it has to be checked again, unless the admin just did.
    const factsChanged = e.fields.some((x) => x.fact && diff.keys.includes(x.name));
    if (e.verify && before.verification_status === "verified" && factsChanged && body.keepVerified !== true) {
      next.verification_status = "pending_review";
      if (e.flag) next[e.flag] = false;
    }

    const names = Object.keys(next);
    const typed = names.map((n, i) => {
      const type = e.fields.find((x) => x.name === n)?.type;
      return type && JSONB.has(type) ? `$${i + 1}::jsonb` : `$${i + 1}`;
    });
    const values = names.map((n) => {
      const type = e.fields.find((x) => x.name === n)?.type;
      return type && JSONB.has(type) ? (next[n] === null ? null : JSON.stringify(next[n])) : next[n];
    });
    let row: Row;
    if (id) {
      const sets = names.map((n, i) => `${n} = ${typed[i]}`);
      if (e.touch) sets.push(`updated_at = $${values.push(c.now.toISOString())}`);
      row = sets.length ? (await db.query(`UPDATE ${e.table} SET ${sets.join(", ")} WHERE id = $${values.push(id)} RETURNING *`, values))[0] : before;
    } else {
      row = (await db.query(`INSERT INTO ${e.table} (${names.join(", ")}) VALUES (${typed.join(", ")}) RETURNING *`, values))[0];
      if (["institutions", "universities", "consultancies", "degrees", "programs", "scholarships", "exams", "short_courses", "vacancies"].includes(e.table)) await db.query(`UPDATE ${e.table} SET created_at = coalesce(created_at, $2) WHERE id = $1`, [row.id, c.now.toISOString()]);
    }

    const relationNotes: string[] = [];
    for (const r of e.relations ?? []) {
      const wanted = body.relations?.[r.name];
      if (!Array.isArray(wanted)) continue;
      const ids = [...new Set(wanted.map((x: unknown) => int(x, r.label)).filter((x): x is number => x !== null))];
      const had = (await db.query(`SELECT ${r.other} AS id FROM ${r.table} WHERE ${r.self} = $1`, [row.id])).map((x) => x.id as number);
      if (had.length === ids.length && had.every((x) => ids.includes(x))) continue;
      await db.query(`DELETE FROM ${r.table} WHERE ${r.self} = $1`, [row.id]);
      for (const other of ids) await db.query(`INSERT INTO ${r.table} (${r.self}, ${r.other}) VALUES ($1, $2)`, [row.id, other]);
      relationNotes.push(`${r.label.toLowerCase()} (${had.length} to ${ids.length})`);
    }
    if (e.revisions && id && diff.keys.length) await db.query("INSERT INTO content_revisions (entity, entity_key, snapshot, actor_email) VALUES ($1, $2, $3::jsonb, $4)", [e.key, String(id), JSON.stringify(before), me.email]);
    if (!id || diff.keys.length || relationNotes.length) {
      await audit(db, me, {
        action: id ? "content.updated" : "content.created", entity: e.key, id: row.id,
        summary: id ? `${title}: changed ${[...diff.keys, ...relationNotes].join(", ").replace(/_/g, " ")}`.slice(0, 480) : `Created ${e.singular} "${title}"`,
        before: id ? diff.before : undefined, after: diff.after,
      });
    }
    return { id: row.id, sentBackToReview: before.verification_status === "verified" && row.verification_status === "pending_review" };
  });
}

function checkRules(e: Entity, r: Row): void {
  if (e.key === "papers" && r.paper_kind === "past_paper" && /saras/i.test(r.source_name ?? "")) throw bad("A real past paper needs its original source, not SARAS.");
  if (e.key === "papers" && r.authenticity_verified && r.paper_kind !== "past_paper") throw bad("Only a real past paper can be marked as compared with the official paper.");
  if (e.key === "consultancies" && r.licence_verified && !(r.licence_number && r.licence_authority && r.licence_note)) throw bad("Add the licence number, the issuing authority and how you checked it before marking the licence as verified.");
  if (e.key === "admission-deadlines") {
    if (!r.opens_on && !r.closes_on && !r.exam_on) throw bad("Add at least one date.");
    if (r.opens_on && r.closes_on && r.closes_on < r.opens_on) throw bad("The deadline cannot be before the opening date.");
  }
  if (e.key === "scholarships" && r.opens_on && r.deadline_on && r.deadline_on < r.opens_on) throw bad("The deadline cannot be before the opening date.");
  if (e.key === "ad-placements" && (r.max_slots < 1 || r.max_slots > 10)) throw bad("Choose between 1 and 10 adverts at the same time.");
  if (e.key === "institutions" && isEarly(r) && (r.levels ?? []).includes("College")) throw bad("An early childhood centre cannot also be a college. Create two records.");
}

async function freeSlug(db: Db, e: Entity, base: string): Promise<string> {
  const root = base || `${e.key}-item`;
  const taken = new Set((await db.query(`SELECT slug FROM ${e.table} WHERE slug = $1 OR slug LIKE $2`, [root, `${root}-%`])).map((r) => r.slug));
  if (!taken.has(root)) return root;
  for (let i = 2; ; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
}

export async function setPublish(c: Ctx) {
  const e = entity(c.params.key);
  if (!e.status) throw bad("These records are always visible.");
  const body = await readJson(c.req);
  const status = pick(body.status, ["draft", "published", "archived"] as const, "status");
  const ids: number[] = (Array.isArray(body.ids) ? body.ids : []).map((x: unknown) => int(x, "Record")).filter((x: number | null): x is number => x !== null);
  if (!ids.length || ids.length > 200) throw bad("Choose between 1 and 200 records.");
  return c.db.tx(async (db) => {
    const extra = e.key === "pages" && status === "published" ? ", published_at = coalesce(published_at, now())" : "";
    const rows = await db.query(`UPDATE ${e.table} SET ${e.status} = $1${e.touch ? ", updated_at = now()" : ""}${extra} WHERE id = ANY($2::int[]) AND ${e.status} <> $1 RETURNING id, ${e.title} AS title`, [status, ids]);
    for (const r of rows) await audit(db, actor(c), { action: `content.${status === "published" ? "published" : status === "archived" ? "archived" : "unpublished"}`, entity: e.key, id: r.id, summary: `${r.title}: ${status}` });
    return { changed: rows.length };
  });
}

export async function setVerification(c: Ctx) {
  const e = entity(c.params.key);
  if (!e.verify) throw bad("This kind of record has no verification.");
  const id = idParam(c);
  const body = await readJson(c.req);
  const status = pick(body.status, ["unverified", "pending_review", "verified", "needs_correction", "rejected", "expired"] as const, "verification status");
  const sourceUrl = webUrl(body.sourceUrl, "Source link");
  const sourceNote = text(body.sourceNote, "Source", { max: 400 });
  const note = text(body.note, "Note", { max: 1000 });
  const nextReview = day(body.nextReviewOn, "Next review date");
  const settings = await getSettings(c.db);
  if (status === "verified") {
    if (!sourceUrl && !sourceNote) throw bad("Record where you checked this before marking it verified.");
    if (nextReview && nextReview <= businessDay(c.now, settings.timezone)) throw bad("The next review date must be in the future.");
  }
  return c.db.tx(async (db) => {
    const [before] = await db.query(`SELECT verification_status, source_url, source_note, ${e.title} AS title${e.key === "jobs" ? ", is_sample" : ""} FROM ${e.table} WHERE id = $1 FOR UPDATE`, [id]);
    if (!before) throw missing(e.singular);
    if (status === "verified" && before.is_sample) throw bad("A sample listing cannot be verified. Replace it with a real job first.");
    await db.query(
      `UPDATE ${e.table} SET verification_status = $1, source_url = $2, source_note = $3, next_review_on = $4, reviewer_notes = $5, reviewed_by = $6,
         verified_at = CASE WHEN $1 = 'verified' THEN $7::timestamptz ELSE verified_at END${e.flag ? `, ${e.flag} = ($1 = 'verified')` : ""} WHERE id = $8`,
      [status, sourceUrl, sourceNote, nextReview, note, actor(c).id, c.now.toISOString(), id],
    );
    await db.query("INSERT INTO verification_history (entity, entity_id, from_status, to_status, source_url, source_note, note, actor_id, actor_email) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [e.key, id, before.verification_status, status, sourceUrl, sourceNote, note, actor(c).id, actor(c).email]);
    await audit(db, actor(c), { action: "verification.changed", entity: e.key, id, summary: `${before.title}: ${before.verification_status} to ${status}`.replace(/_/g, " "), before: { status: before.verification_status, source_url: before.source_url, source_note: before.source_note }, after: { status, source_url: sourceUrl, source_note: sourceNote } });
    return { ok: true };
  });
}

export async function deleteRecord(c: Ctx) {
  const e = entity(c.params.key);
  if (FIXED.has(e.key)) throw bad("This entry is built in. Switch it off instead.");
  const id = idParam(c);
  return c.db.tx(async (db) => {
    const [row] = await db.query(`SELECT * FROM ${e.table} WHERE id = $1 FOR UPDATE`, [id]);
    if (!row) throw missing(e.singular);
    if (e.status && row[e.status] === "published") throw conflict("Unpublish this first. Published records cannot be deleted.");
    await db.query(`DELETE FROM ${e.table} WHERE id = $1`, [id]);
    await audit(db, actor(c), { action: "content.deleted", entity: e.key, id, summary: `Deleted ${e.singular} "${row[e.title]}"`, before: row });
    return { ok: true };
  });
}

/* Consultancy claims about the universities they represent */
export async function saveRepresentation(c: Ctx) {
  const id = idParam(c);
  const b = await readJson(c.req);
  const verified = b.verified === true;
  const evidence = text(b.evidenceNote, "How it was checked", { max: 1000 });
  if (verified && !evidence) throw bad("Write how you checked this claim before marking it verified.");
  return c.db.tx(async (db) => {
    const [row] = await db.query(
      "INSERT INTO consultancy_representations (consultancy_id, university_name, country, claim_source, evidence_note, is_verified, checked_at) VALUES ($1,$2,$3,coalesce($4,'Consultancy-provided claim'),$5,$6,CASE WHEN $6 THEN now() END) RETURNING id",
      [id, must(b.universityName, "University"), text(b.country, "Country"), text(b.claimSource, "Source of the claim"), evidence, verified],
    );
    await audit(db, actor(c), { action: "consultancy.claim_added", entity: "consultancies", id, summary: `Added a university claim: ${b.universityName}` });
    return row;
  });
}

export async function deleteRepresentation(c: Ctx) {
  const [row] = await c.db.query("DELETE FROM consultancy_representations WHERE id = $1 RETURNING consultancy_id, university_name", [idParam(c)]);
  if (!row) throw missing("Claim");
  await audit(c.db, actor(c), { action: "consultancy.claim_removed", entity: "consultancies", id: row.consultancy_id, summary: `Removed the university claim: ${row.university_name}` });
  return { ok: true };
}
