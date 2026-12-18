// SARAS starter catalogue.
//
// This fills the existing public pages without changing any design, colour, layout, copy
// structure, or component. Institution names and locations are starter directory records and
// remain unverified until the Super Admin checks them against official sources. The catalogue
// deliberately does not invent fees, contact details, rankings, academic scores, live vacancies,
// scholarship deadlines, or genuine past papers. Model/sample papers and preview jobs are
// labelled as such.
import type * as s from "@/db/schema";

type InstitutionRow = typeof s.institutions.$inferSelect;
type UniversityRow = typeof s.universities.$inferSelect;
type DegreeRow = typeof s.degrees.$inferSelect;
type DisciplineRow = typeof s.disciplines.$inferSelect;
type StudyNoteRow = typeof s.studyNotes.$inferSelect;
type ExamPaperRow = typeof s.examPapers.$inferSelect;
type ScholarshipRow = typeof s.scholarships.$inferSelect;
type ConsultancyRow = typeof s.consultancies.$inferSelect;
type ShortCourseRow = typeof s.shortCourses.$inferSelect;
type ExamRow = typeof s.exams.$inferSelect;
type ProgramRow = typeof s.programs.$inferSelect;
type VacancyRow = typeof s.vacancies.$inferSelect;

const DATE = new Date("2026-08-04T00:00:00Z");
const slug = (text: string) =>
  text.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ------------------------------------------------------------------ */
/* Universities                                                         */
/* ------------------------------------------------------------------ */
const universityRows: [string, string, string, string][] = [
  ["Tribhuvan University (TU)", "Kirtipur", "Bagmati", "Nepal's oldest and largest university, with constituent and affiliated campuses across the country."],
  ["Kathmandu University (KU)", "Dhulikhel", "Bagmati", "A university based in Dhulikhel with schools in science, engineering, management, medical sciences, education, law, and arts."],
  ["Purbanchal University (PU)", "Sundar Haraicha", "Koshi", "A public university serving eastern Nepal through constituent and affiliated colleges."],
  ["Pokhara University (PoU)", "Pokhara", "Gandaki", "A university based in Pokhara with programmes in management, science and technology, health, humanities, and education."],
  ["Nepal Sanskrit University (NSU)", "Beljhundi", "Lumbini", "A public university focused on Sanskrit, traditional knowledge, Ayurveda, yoga, and related fields."],
  ["Lumbini Buddhist University (LBU)", "Lumbini", "Lumbini", "A public university in Lumbini focused on Buddhism, humanities, and related studies."],
  ["Agriculture and Forestry University (AFU)", "Rampur", "Bagmati", "A public university for agriculture, animal science, veterinary science, forestry, and fisheries."],
  ["Far Western University (FWU)", "Bhimdatta", "Sudurpashchim", "A public university serving Sudurpashchim Province through central and constituent campuses."],
  ["Mid-West University (MU)", "Birendranagar", "Karnali", "A public university based in Surkhet, serving Karnali and surrounding regions."],
  ["Nepal Open University (NOU)", "Lalitpur", "Bagmati", "An open and distance-learning university designed to widen access for learners across Nepal."],
  ["Rajarshi Janak University (RJU)", "Janakpur", "Madhesh", "A public university based in Janakpur, serving Madhesh Province."],
  ["Gandaki University", "Pokhara", "Gandaki", "A provincial university in Pokhara with a focus on research, technology, and applied learning."],
  ["Manmohan Technical University", "Budhiganga", "Koshi", "A technical university in Morang focused on applied and professional education."],
  ["Madhesh Agricultural University", "Rajbiraj", "Madhesh", "A provincial agricultural university based in Saptari."],
  ["Lumbini Technological University", "Khajura", "Lumbini", "A provincial technological university in Banke."],
];

export const BASE_UNIVERSITIES: UniversityRow[] = universityRows.map(([fullname, city, state, description], i) => ({
  id: i + 1,
  slug: slug(fullname.replace(/\([^)]*\)/g, "")),
  fullname,
  country: "Nepal",
  state,
  city,
  street: null,
  postalCode: null,
  establishedOn: null,
  typeOfInstitute: "Public",
  qsRanking: null,
  theRanking: null,
  orderNo: i + 1,
  description,
  metaDescription: description,
  logo: null,
  logoSource: null,
  logoVerified: false,
  logoSize: "large" as const,
  logoPosition: "bottom-left" as const,
  featuredImage: null,
  contact: null,
  videos: null,
  gallery: null,
  programs: null,
  levels: null,
  verificationStatus: "unverified",
  verifiedAt: null,
  sourceUrl: null,
  createdAt: DATE,
  updatedAt: DATE,
}));

/* ------------------------------------------------------------------ */
/* Disciplines and degrees                                              */
/* ------------------------------------------------------------------ */
const disciplineRows: [string, string, string][] = [
  ["Information Technology & Computer Studies", "information-technology-computer-studies-bjqgbz", "Computing, software, networks, cybersecurity, data, and digital systems."],
  ["Management & Business Studies", "management-business-studies-hknutu", "Business administration, finance, marketing, accounting, entrepreneurship, and leadership."],
  ["Engineering", "engineering-0fixn4", "Civil, computer, electrical, electronics, mechanical, architecture, and related engineering fields."],
  ["Hospitality, Tourism & Aviation", "hospitality-tourism-aviation-fve6q8", "Hotel management, travel, tourism, culinary practice, and customer experience."],
  ["Medical & Health Sciences", "medical-health-sciences-r0zzh4", "Medicine, dentistry, nursing, pharmacy, public health, and allied health."],
  ["Humanities & Social Sciences", "humanities-social-sciences-iq4kdk", "Languages, society, psychology, media, social work, history, and development."],
  ["Law & Legal Studies", "law-legal-studies-39n0w3", "Constitutional, civil, criminal, commercial, and international law."],
  ["Agriculture & Forestry", "agriculture-forestry-i5zsw1", "Crop and animal science, forestry, veterinary studies, fisheries, and rural development."],
  ["Science", "science-cb8sj8", "Physics, chemistry, biology, microbiology, biotechnology, environment, and food technology."],
  ["Education", "education-km53iw", "Teaching, curriculum, educational leadership, and learning support."],
  ["Math", "math-5imxz4", "Mathematics, statistics, modelling, and quantitative reasoning."],
];

export const BASE_DISCIPLINES: DisciplineRow[] = disciplineRows.map(([title, disciplineSlug, description], i) => ({
  id: i + 1,
  slug: disciplineSlug,
  title,
  description,
  content: `<p>${description}</p><p>Use this field of study to compare related degrees before checking institutions, eligibility, and current admission notices.</p>`,
  featuredImage: null,
  metaDescription: description,
  orderNo: i + 1,
}));

// short name, title, discipline (1-based), usual duration, focus
const degreeRows: [string, string, number, string, string][] = [
  ["BIT", "Bachelor of Information Technology", 1, "4 years", "information systems, networks, databases, web technology, and applied software"],
  ["BSc CSIT", "Bachelor of Science in Computer Science and Information Technology", 1, "4 years", "computer science theory, programming, data structures, operating systems, and software engineering"],
  ["BBA", "Bachelor of Business Administration", 2, "4 years", "management, accounting, finance, marketing, human resources, and business strategy"],
  ["BCA", "Bachelor of Computer Applications", 1, "4 years", "application development, databases, web systems, and practical computing"],
  ["BHM", "Bachelor of Hotel Management", 4, "4 years", "hotel operations, food and beverage, front office, housekeeping, and hospitality management"],
  ["MBA", "Master of Business Administration", 2, "2 years", "advanced management, strategy, finance, marketing, operations, and leadership"],
  ["BBS", "Bachelor of Business Studies", 2, "4 years", "accounting, finance, economics, management, and business law"],
  ["BE Civil", "Bachelor of Engineering in Civil Engineering", 3, "4 years", "structures, transportation, water resources, surveying, and construction"],
  ["BE Computer", "Bachelor of Engineering in Computer Engineering", 3, "4 years", "computer systems, embedded technology, networks, programming, and electronics"],
  ["BE Electronics", "Bachelor of Electronics, Communication and Information Engineering", 3, "4 years", "electronics, signals, communications, control systems, and information technology"],
  ["B.Arch", "Bachelor of Architecture", 3, "5 years", "architectural design, building technology, planning, history, and studio practice"],
  ["MBBS", "Bachelor of Medicine and Bachelor of Surgery", 5, "5.5 years", "medical science, clinical practice, community health, and patient care"],
  ["BDS", "Bachelor of Dental Surgery", 5, "5.5 years", "oral health, dental science, clinical dentistry, and community dentistry"],
  ["BSc Nursing", "Bachelor of Science in Nursing", 5, "4 years", "nursing care, clinical practice, community health, and health education"],
  ["B.Pharm", "Bachelor of Pharmacy", 5, "4 years", "pharmaceutics, pharmacology, medicinal chemistry, and pharmacy practice"],
  ["BPH", "Bachelor of Public Health", 5, "4 years", "epidemiology, health promotion, health systems, research, and community health"],
  ["BSc", "Bachelor of Science", 9, "4 years", "laboratory science and a chosen major such as physics, chemistry, botany, zoology, or geology"],
  ["BSc Microbiology", "Bachelor of Science in Microbiology", 9, "4 years", "microorganisms, laboratory methods, immunology, food safety, and public health"],
  ["B.Tech Food", "Bachelor of Technology in Food Technology", 9, "4 years", "food chemistry, processing, preservation, safety, quality systems, and nutrition"],
  ["BA", "Bachelor of Arts", 6, "4 years", "humanities and social-science subjects chosen from the university curriculum"],
  ["BASW", "Bachelor of Arts in Social Work", 6, "4 years", "social work practice, community development, counselling, and social policy"],
  ["B.Ed", "Bachelor of Education", 10, "4 years", "teaching methods, curriculum, child development, assessment, and classroom practice"],
  ["BA LLB", "Bachelor of Arts Bachelor of Laws", 7, "5 years", "legal foundations, constitutional law, civil and criminal law, research, and advocacy"],
  ["LLB", "Bachelor of Laws", 7, "3 years", "substantive and procedural law for graduates entering legal practice and policy"],
  ["B.Sc. Ag", "Bachelor of Science in Agriculture", 8, "4 years", "crop production, soil, plant protection, agricultural economics, and extension"],
  ["B.V.Sc. & A.H.", "Bachelor of Veterinary Science and Animal Husbandry", 8, "5 years", "animal health, production, veterinary medicine, and public health"],
  ["BSc Forestry", "Bachelor of Science in Forestry", 8, "4 years", "forest ecology, silviculture, conservation, wildlife, and natural-resource management"],
  ["BSc Mathematics", "Bachelor of Science in Mathematics", 11, "4 years", "algebra, analysis, geometry, statistics, and mathematical modelling"],
  ["BIM", "Bachelor of Information Management", 1, "4 years", "information systems, programming, databases, and business management"],
  ["BTTM", "Bachelor of Travel and Tourism Management", 4, "4 years", "tour operations, destination management, tourism policy, and customer service"],
  ["MBS", "Master of Business Studies", 2, "2 years", "advanced accounting, finance, management, marketing, and research"],
  ["MSc CSIT", "Master of Science in Computer Science and Information Technology", 1, "2 years", "advanced computing, data, artificial intelligence, networks, and research"],
  ["MCA", "Master of Computer Applications", 1, "2 years", "advanced application development, systems design, data, and software project work"],
  ["MPH", "Master of Public Health", 5, "2 years", "epidemiology, biostatistics, health policy, health systems, and research"],
  ["M.Ed", "Master of Education", 10, "2 years", "educational research, curriculum, leadership, assessment, and policy"],
  ["MA", "Master of Arts", 6, "2 years", "advanced study and research in a chosen humanities or social-science subject"],
  ["ME", "Master of Engineering", 3, "2 years", "advanced engineering analysis, design, research, and professional practice"],
  ["LLM", "Master of Laws", 7, "2 years", "advanced legal research and specialization"],
];

export const BASE_DEGREES: DegreeRow[] = degreeRows.map(([shortName, title, , duration, focus], i) => ({
  id: i + 1,
  slug: shortName === "BHM" ? "bachelors-of-hotel-management" : slug(title),
  title,
  shortName,
  description: `${title} (${shortName}) is a ${duration.replace(/\s+years\b/i, "-year")} programme in Nepal focused on ${focus}.`,
  content: `<h3>What you study</h3><p>The programme develops knowledge and practical ability in ${focus}. Exact subjects, credits, eligibility, and admission rules depend on the awarding university.</p><h3>Before you apply</h3><p>Check the current university notice for eligibility, entrance requirements, seats, scholarships, and fees. SARAS does not treat this starter overview as an admission offer.</p>`,
  featuredImage: null,
  metaDescription: `${shortName} in Nepal: programme overview, related colleges, duration, and what to check before applying.`,
  orderNo: i + 1,
  createdAt: DATE,
}));

export const BASE_DEGREE_DISCIPLINES = degreeRows.map(([, , disciplineId], i) => ({
  degreeId: i + 1,
  disciplineId,
}));

export const BASE_PROGRAMS: ProgramRow[] = [
  ...degreeRows.map(([shortName, title, , duration, focus], i) => ({
    id: i + 1,
    slug: shortName === "BHM" ? "bachelors-of-hotel-management-program" : `${slug(title)}-program`,
    title,
    code: shortName,
    duration,
    credits: null,
    language: "English / Nepali, depending on the institution",
    eligibilityCriteria: "Confirm the current eligibility and entrance requirements in the awarding university's official notice.",
    fee: "Varies by institution: confirm before applying",
    curriculum: `<p>Core learning covers ${focus}. Universities publish the current semester or yearly syllabus separately.</p>`,
    learningOutcomes: `<p>Graduates should be able to explain the field, apply its core methods to practical problems, communicate findings clearly, and continue to employment, professional training, or further study.</p>`,
    deliveryType: "Semester or yearly, depending on the university",
    deliveryMode: "On campus unless the university states otherwise",
    careers: "Entry-level professional roles, internships, further study, research, public service, or entrepreneurship, depending on specialization and experience.",
    metaDescription: `${title} programme overview in Nepal, including duration and checks to make before applying.`,
    levelName: /Master/.test(title) ? "Master's" : "Bachelor's",
    degrees: [shortName],
    universities: null,
    createdAt: DATE,
  })),
  ...[
    ["+2 Science", "Higher Secondary Science (+2)", "Physics, chemistry, biology or computer science, mathematics, English, and Nepali."],
    ["+2 Management", "Higher Secondary Management (+2)", "Accounting, economics, business studies, English, Nepali, and optional subjects."],
    ["+2 Humanities", "Higher Secondary Humanities (+2)", "Languages, social studies, psychology, sociology, and other humanities options."],
    ["+2 Law", "Higher Secondary Law (+2)", "Legal foundations with language and social-science subjects."],
    ["A Levels", "Cambridge International A Levels", "Subject combinations chosen by the student and school, commonly across sciences, mathematics, business, and humanities."],
  ].map(([code, title, focus], i) => ({
    id: degreeRows.length + i + 1,
    slug: `${slug(title)}-program`,
    title,
    code,
    duration: "2 years",
    credits: null,
    language: "English / Nepali",
    eligibilityCriteria: "Schools publish SEE grade expectations and subject requirements in their admission notices.",
    fee: "Varies by school: confirm before applying",
    curriculum: `<p>${focus}</p>`,
    learningOutcomes: "<p>Students prepare for bachelor's study, entrance examinations, and subject choices after Grade 12.</p>",
    deliveryType: "Yearly",
    deliveryMode: "On campus",
    careers: "Bachelor's programmes in related fields, subject to eligibility and entrance requirements.",
    metaDescription: `${title} in Nepal: subjects, duration, and what families should confirm.`,
    levelName: "Higher Secondary (+2)",
    degrees: [code],
    universities: null,
    createdAt: DATE,
  })),
];

/* ------------------------------------------------------------------ */
/* Institutions                                                         */
/* ------------------------------------------------------------------ */
// name, district, city, ownership, university id (or 0), degree short names
const collegeRows: [string, string, string, string, number, string[]][] = [
  ["Institute of Engineering, Pulchowk Campus", "Lalitpur", "Lalitpur", "Public", 1, ["BE Civil", "BE Computer", "BE Electronics", "B.Arch", "ME"]],
  ["Kathmandu University School of Engineering", "Kavrepalanchok", "Dhulikhel", "Private", 2, ["BE Civil", "BE Computer", "BE Electronics", "ME"]],
  ["Patan Multiple Campus", "Lalitpur", "Lalitpur", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "MBS", "MA"]],
  ["Amrit Science Campus", "Kathmandu", "Kathmandu", "Public", 1, ["BSc CSIT", "BSc", "MSc CSIT"]],
  ["St. Xavier's College", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BSc Microbiology", "BASW", "BA", "BSc"]],
  ["Deerwalk Institute of Technology", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BCA"]],
  ["Prime College", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BBA", "BCA", "BBS"]],
  ["Orchid International College", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BBA", "BCA", "BBS", "BASW"]],
  ["Texas International College", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BBA", "BCA", "BBS"]],
  ["GoldenGate International College", "Kathmandu", "Kathmandu", "Private", 1, ["BSc CSIT", "BBA", "BCA", "BBS"]],
  ["Ace Institute of Management", "Kathmandu", "Kathmandu", "Private", 4, ["BBA", "MBA"]],
  ["Uniglobe College", "Kathmandu", "Kathmandu", "Private", 4, ["BBA", "BCA", "MBA"]],
  ["Thames International College", "Kathmandu", "Kathmandu", "Private", 3, ["BBA", "BHM", "BIT"]],
  ["King's College", "Kathmandu", "Kathmandu", "Private", 3, ["BBA", "MBA"]],
  ["Kathmandu Model College", "Kathmandu", "Kathmandu", "Private", 1, ["BBS", "BA", "BSc", "MBS"]],
  ["Nepal College of Information Technology", "Lalitpur", "Lalitpur", "Private", 4, ["BE Computer", "BCA", "BIT", "BBA"]],
  ["Kathmandu University School of Management", "Lalitpur", "Lalitpur", "Private", 2, ["BBA", "MBA"]],
  ["Kathmandu University School of Medical Sciences", "Kavrepalanchok", "Dhulikhel", "Private", 2, ["MBBS", "BDS", "BSc Nursing", "BPH", "MPH"]],
  ["Kathmandu Medical College", "Kathmandu", "Kathmandu", "Private", 1, ["MBBS", "BDS", "BSc Nursing", "BPH"]],
  ["Nepal Medical College", "Kathmandu", "Kathmandu", "Private", 2, ["MBBS", "BDS", "BSc Nursing"]],
  ["Chitwan Medical College", "Chitwan", "Bharatpur", "Private", 1, ["MBBS", "BSc Nursing", "B.Pharm", "BPH"]],
  ["Bhaktapur Multiple Campus", "Bhaktapur", "Bhaktapur", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "B.Ed"]],
  ["Padma Kanya Multiple Campus", "Kathmandu", "Kathmandu", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "MA"]],
  ["Prithvi Narayan Campus", "Kaski", "Pokhara", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "B.Ed", "MBS"]],
  ["Pokhara Engineering College", "Kaski", "Pokhara", "Private", 4, ["BE Civil", "BE Computer", "BE Electronics", "BBA"]],
  ["Gandaki College of Engineering and Science", "Kaski", "Pokhara", "Private", 4, ["BE Civil", "BE Computer", "BBA", "BHM"]],
  ["Informatics College Pokhara", "Kaski", "Pokhara", "Private", 0, ["BIT", "BBA"]],
  ["Butwal Multiple Campus", "Rupandehi", "Butwal", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "B.Ed"]],
  ["Bhairahawa Multiple Campus", "Rupandehi", "Bhairahawa", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc"]],
  ["Lumbini ICT College", "Nawalpur", "Gaindakot", "Private", 1, ["BSc CSIT", "BCA"]],
  ["Indreni College", "Chitwan", "Bharatpur", "Private", 1, ["BSc CSIT", "BCA"]],
  ["Mahendra Morang Adarsha Multiple Campus", "Morang", "Biratnagar", "Public", 1, ["BBS", "BA", "BSc", "B.Ed", "MA"]],
  ["Mahendra Multiple Campus, Nepalgunj", "Banke", "Nepalgunj", "Public", 1, ["BSc CSIT", "BBS", "BA", "BSc", "B.Ed"]],
  ["Central Campus of Technology, Dharan", "Sunsari", "Dharan", "Public", 1, ["B.Tech Food", "BSc"]],
  ["Nepalgunj Medical College", "Banke", "Nepalgunj", "Private", 2, ["MBBS", "BSc Nursing", "BPH"]],
  ["The British College", "Kathmandu", "Kathmandu", "Private", 0, ["BIT", "BBA", "BHM", "MBA"]],
  ["Islington College", "Kathmandu", "Kathmandu", "Private", 0, ["BIT", "BBA"]],
  ["Softwarica College of IT and E-Commerce", "Kathmandu", "Kathmandu", "Private", 0, ["BIT", "BBA"]],
  ["Global Academy of Tourism and Hospitality Education", "Kathmandu", "Kathmandu", "Private", 0, ["BHM", "BTTM"]],
  ["Nepal Law Campus", "Kathmandu", "Kathmandu", "Public", 1, ["BA LLB", "LLB", "LLM"]],
  ["Central Department of Education, Tribhuvan University", "Kathmandu", "Kirtipur", "Public", 1, ["B.Ed", "M.Ed"]],
  ["Agriculture and Forestry University, Rampur Campus", "Chitwan", "Rampur", "Public", 7, ["B.Sc. Ag", "B.V.Sc. & A.H.", "BSc Forestry"]],
];

// name, district, city, categories, streams
const schoolRows: [string, string, string, string[], string[]][] = [
  ["Prasadi Academy", "Lalitpur", "Manbhawan", ["Higher Secondary"], ["Science", "Management"]],
  ["Kathmandu Model Secondary School", "Kathmandu", "Bagbazar", ["Higher Secondary"], ["Science", "Management", "Law"]],
  ["Trinity International Secondary School", "Kathmandu", "Dillibazar", ["Higher Secondary"], ["Science", "Management", "Humanities", "A Levels"]],
  ["Pinnacle Academy Secondary School", "Lalitpur", "Lagankhel", ["Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["Omega Secondary School", "Lalitpur", "Kumaripati", ["Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["United Academy Secondary School", "Lalitpur", "Kumaripati", ["Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["Bluebird Secondary School", "Lalitpur", "Kumaripati", ["Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["Xavier International School", "Kathmandu", "Kalopul", ["Secondary", "Higher Secondary"], ["Science", "Management"]],
  ["Global School of Science", "Kathmandu", "Mid Baneshwor", ["Higher Secondary"], ["Science"]],
  ["Reliance International Academy", "Kathmandu", "Kapan", ["Secondary", "Higher Secondary"], ["Science", "Management"]],
  ["Uniglobe Secondary School", "Kathmandu", "Kamaladi", ["Higher Secondary"], ["Science", "Management", "Law"]],
  ["Manaslu World School", "Kathmandu", "Chabahil", ["Primary", "Secondary", "Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["Budhanilkantha School", "Kathmandu", "Budhanilkantha", ["Secondary", "Higher Secondary"], ["Science", "Management", "Humanities"]],
  ["St. Mary's School", "Lalitpur", "Jawalakhel", ["Primary", "Secondary"], []],
  ["Little Angels' School", "Lalitpur", "Hattiban", ["Pre-Primary", "Primary", "Secondary", "Higher Secondary"], ["Science", "Management", "Humanities", "Law"]],
  ["DAV Sushil Kedia Vishwa Bharati School", "Lalitpur", "Jawalakhel", ["Pre-Primary", "Primary", "Secondary", "Higher Secondary"], ["Science", "Management"]],
  ["SOS Hermann Gmeiner School, Sanothimi", "Bhaktapur", "Sanothimi", ["Primary", "Secondary"], []],
  ["Prativa Secondary School", "Kaski", "Pokhara", ["Higher Secondary"], ["Science", "Management", "Hotel Management"]],
  ["Motherland Secondary School", "Kaski", "Pokhara", ["Primary", "Secondary", "Higher Secondary"], ["Science", "Management"]],
  ["Tilottama Secondary School", "Rupandehi", "Tilottama", ["Secondary", "Higher Secondary"], ["Science", "Management", "Humanities"]],
  ["Kalika Manavgyan Secondary School", "Rupandehi", "Butwal", ["Secondary", "Higher Secondary"], ["Science", "Management"]],
  ["EuroKids Preschool", "Kathmandu", "Kathmandu", ["Playgroup", "Nursery", "Kindergarten", "Pre-Primary"], []],
  ["Kidzee Preschool", "Lalitpur", "Lalitpur", ["Playgroup", "Nursery", "Kindergarten"], []],
  ["Montessori Kinderworld", "Kathmandu", "Kathmandu", ["Montessori", "Pre-Primary"], []],
];

const degreeByShort = new Map(degreeRows.map(([shortName], i) => [shortName, i + 1]));
const durationByShort = new Map(degreeRows.map(([shortName, , , duration, focus]) => [shortName, { duration, focus }]));

function baseInstitution(
  id: number,
  name: string,
  district: string,
  city: string,
  instituteType: string,
  levels: string[],
  programs: { title: string; fee: string; duration: string }[],
  categories: string[] = [],
  streams: string[] = [],
): InstitutionRow {
  return {
    id,
    slug: slug(name),
    name,
    levels,
    instituteType,
    establishedYear: null,
    websiteUrl: null,
    featuredImg: null,
    logo: null,
    logoSource: null,
    logoVerified: false,
    logoSize: "large" as const,
    logoPosition: "bottom-left" as const,
    brochure: null,
    description: `${name} is included in the SARAS starter directory for ${city.trim().toLowerCase() === district.trim().toLowerCase() ? district : `${city}, ${district}`}. Profile details are pending direct verification, so confirm programmes, seats, fees, and admission dates with the institution.`,
    content: null,
    metaDescription: `${name} in ${district}: listed programmes, location, and checks to make before applying.`,
    faqs: null,
    feeStructure: null,
    placement: null,
    scholarship: null,
    facilities: [],
    gallery: null,
    programs,
    contacts: [],
    admissions: [{ text: "Check the institution's current admission notice for eligibility, entrance requirements, seats, scholarship rules, and deadlines." }],
    rankings: null,
    boards: levels.includes("School") ? [{ title: "National Examination Board (NEB), where applicable" }] : null,
    streams: streams.map((title) => ({ title })),
    googleMapUrl: null,
    district,
    city,
    street: null,
    country: "Nepal",
    schoolCategories: categories,
    ageGroupLabel: null,
    minAgeMonths: null,
    maxAgeMonths: null,
    classesOffered: categories,
    curriculumType: levels.includes("School") ? "NEB / school curriculum: confirm" : null,
    learningEnvironment: null,
    hasTransportation: null,
    transportationVerified: false,
    transportationNote: null,
    admissionRequirements: "Confirm current requirements with the institution.",
    admissionStatus: "unverified",
    admissionDeadline: null,
    admissionUrl: null,
    facultyInfo: null,
    facultyVerified: false,
    verificationStatus: "unverified",
    verifiedAt: null,
    sourceUrl: null,
    sourceNote: "SARAS starter directory record. Awaiting direct verification through the Super Admin.",
    orderNo: 100 + id,
    isVerified: false,
    isReferable: false,
    createdAt: DATE,
    updatedAt: DATE,
  };
}

export const BASE_INSTITUTIONS: InstitutionRow[] = [
  ...collegeRows.map(([name, district, city, type, , degrees], i) =>
    baseInstitution(
      i + 1,
      name,
      district,
      city,
      type,
      name === "St. Xavier's College" ? ["College", "School"] : ["College"],
      degrees.map((shortName) => ({
        title: degreeRows[(degreeByShort.get(shortName) ?? 1) - 1][1],
        fee: "Confirm with institution",
        duration: durationByShort.get(shortName)?.duration ?? "Confirm with institution",
      })),
      name === "St. Xavier's College" ? ["Higher Secondary"] : [],
      name === "St. Xavier's College" ? ["Science"] : [],
    ),
  ),
  ...schoolRows.map(([name, district, city, categories, streams], i) =>
    baseInstitution(
      collegeRows.length + i + 1,
      name,
      district,
      city,
      "Private",
      ["School"],
      streams.map((title) => ({ title: `+2 ${title}`, fee: "Confirm with school", duration: "2 years" })),
      categories,
      streams,
    ),
  ),
];

export const BASE_INSTITUTION_DEGREES = collegeRows.flatMap(([, , , , , degrees], i) =>
  degrees
    .map((shortName) => degreeByShort.get(shortName))
    .filter((degreeId): degreeId is number => Boolean(degreeId))
    .map((degreeId) => ({ institutionId: i + 1, degreeId })),
);

export const BASE_INSTITUTION_UNIVERSITIES = collegeRows
  .map(([, , , , universityId], i) => ({ institutionId: i + 1, universityId }))
  .filter((row) => row.universityId > 0);

/* ------------------------------------------------------------------ */
/* Scholarships, exams, consultancies, short courses                    */
/* ------------------------------------------------------------------ */
const scholarshipRows: [string, string, string][] = [
  ["Government of Nepal Scholarship Notices", "Government", "Track Ministry of Education, Science and Technology notices for domestic and international scholarship calls. Eligibility, quotas, and deadlines change with each notice."],
  ["Medical Education Commission Scholarship Seats", "Medical", "MEC publishes scholarship and seat information with each common entrance cycle. Use the current MEC notice for categories and counselling rules."],
  ["Tribhuvan University Merit and Need-Based Support", "University", "Constituent and affiliated campuses may offer merit, need-based, or category-based support under university and campus rules."],
  ["Kathmandu University Scholarships and Financial Aid", "University", "Kathmandu University publishes scholarship and financial-aid information by school and admission cycle."],
  ["Pokhara University Scholarship Notices", "University", "Check Pokhara University and affiliated-college notices for merit, inclusive, and need-based support."],
  ["Purbanchal University Scholarship Notices", "University", "Check Purbanchal University and affiliated-college notices for current scholarship categories and application steps."],
  ["+2 Merit Scholarships After SEE", "Higher Secondary", "Many schools publish SEE-result scholarship bands, but the percentages and renewal rules differ. Ask for the full fee sheet in writing."],
  ["Inclusive and Targeted Education Scholarships", "Inclusive", "Public institutions may reserve support for eligible students under current government and university rules."],
  ["International Government Scholarships", "Study Abroad", "Foreign-government schemes usually open once a year and require academic records, language evidence, recommendations, and a study plan."],
  ["University Merit Scholarships Abroad", "Study Abroad", "Overseas universities may reduce tuition for strong academic results. Confirm whether the award renews and what grade must be maintained."],
  ["Research and Graduate Assistantships", "Graduate", "Master's and research applicants should check tuition waivers, stipends, supervisor fit, and teaching or research duties."],
  ["Professional Body and Employer Study Support", "Professional", "Employers and professional associations sometimes support short courses or part-time study. Confirm eligibility directly with the provider."],
];

export const BASE_SCHOLARSHIPS: ScholarshipRow[] = scholarshipRows.map(([name, category, description], i) => ({
  id: i + 1,
  slug: slug(name),
  name,
  category,
  description: `<p>${description}</p><p><strong>Important:</strong> SARAS has not listed a deadline or amount because those details must come from the current official notice. Do not pay anyone who guarantees a scholarship.</p>`,
  amount: "See current official notice",
  applicationDeadline: null,
  author: "SARAS Editorial",
  contactInfo: "Use the provider's official notice and contact channel.",
  metaDescription: description,
  featuredImage: null,
  orderNo: i + 1,
  createdAt: DATE,
}));

const examRows: [string, string, string, string, string][] = [
  ["IOE Entrance Examination", "Institute of Engineering, Tribhuvan University", "Engineering", "Bachelor's", "Entrance test for engineering and architecture programmes under IOE. Confirm the current syllabus, eligibility, and form dates in the IOE notice."],
  ["MEC Common Entrance Examination (CEE)", "Medical Education Commission", "Medical", "Bachelor's", "Common entrance process for undergraduate health-professional programmes. Categories, seats, and counselling rules are set in each MEC cycle."],
  ["CMAT", "Tribhuvan University, Faculty of Management", "Management", "Bachelor's", "Central Management Admission Test used for management programmes such as BBA and related degrees where the notice applies."],
  ["BSc CSIT Entrance Examination", "Tribhuvan University, Institute of Science and Technology", "Information Technology", "Bachelor's", "Entrance and merit process for BSc CSIT. Check subject requirements and college counselling in the current IOST notice."],
  ["Kathmandu University Undergraduate Admission Tests", "Kathmandu University", "University", "Bachelor's", "School-specific admission tests and interviews may apply to engineering, science, management, and other programmes."],
  ["KUUMAT", "Kathmandu University School of Management", "Management", "Bachelor's / Master's", "Admission test information for relevant KUSOM programmes. Confirm which intake the current notice covers."],
  ["Secondary Education Examination (SEE)", "National Examinations Board", "Board", "Secondary", "National Grade 10 examination. Schools and the board publish registration, routine, and result information."],
  ["NEB Grade 11 and 12 Examinations", "National Examinations Board", "Board", "Higher Secondary (+2)", "Higher-secondary examinations for science, management, humanities, law, and other streams."],
  ["BCA Entrance and Admission Process", "Tribhuvan University", "Information Technology", "Bachelor's", "Admission rules and any entrance requirements are published for the relevant academic year."],
  ["Agriculture and Forestry University Entrance", "Agriculture and Forestry University", "Agriculture", "Bachelor's", "Entrance information for agriculture, veterinary, forestry, and related programmes."],
];

export const BASE_EXAMS: ExamRow[] = examRows.map(([title, conductedBy, categoryName, levelName, description], i) => ({
  id: i + 1,
  slug: slug(title),
  title,
  categoryName,
  levelName,
  description: `<p>${description}</p><p>SARAS keeps the date blank until the conducting body publishes the current notice.</p>`,
  metaDescription: description,
  affiliation: null,
  conductedBy,
  syllabus: "Use the syllabus linked from the conducting body's current official notice.",
  pastQuestion: null,
  examType: "Entrance / board examination",
  fullMarks: null,
  passMarks: null,
  questionsCount: null,
  questionType: null,
  duration: null,
  normalFee: null,
  lateFee: null,
  examDate: "Official date to be confirmed",
  openingDate: null,
  closingDate: null,
  status: "Check official notice",
  createdAt: DATE,
}));

const consultancyRows: [string, string, string][] = [
  ["IDP Education Nepal", "Kathmandu", "Australia, Canada, United Kingdom, United States, New Zealand"],
  ["Alfa Beta", "Kathmandu", "Australia, Canada, United Kingdom, United States"],
  ["Global Reach Nepal", "Kathmandu", "Australia, Canada, United Kingdom, New Zealand"],
  ["Pac Asia Services Nepal", "Kathmandu", "Australia, Canada, United Kingdom, United States"],
  ["AECC Nepal", "Kathmandu", "Australia, Canada, United Kingdom, United States"],
  ["KIEC", "Kathmandu", "Australia, Canada, United Kingdom, United States, Japan"],
  ["The Next Education Consultancy", "Kathmandu", "Australia, Canada, United Kingdom, United States"],
  ["AIP Education", "Kathmandu", "Australia, Canada, United Kingdom"],
  ["VIEC Nepal", "Kathmandu", "Australia, Canada, United Kingdom, United States"],
  ["Education First Consultancy", "Kathmandu", "Australia, Canada, United Kingdom"],
];

export const BASE_CONSULTANCIES: ConsultancyRow[] = consultancyRows.map(([title, district, destination], i) => ({
  id: i + 1,
  slug: slug(title),
  title,
  destination,
  location: district,
  city: district,
  district,
  street: null,
  country: "Nepal",
  featuredImage: null,
  logo: null,
  logoSource: null,
  logoVerified: false,
  logoSize: "large" as const,
  logoPosition: "bottom-left" as const,
  description: `<p>${title} is included as an unverified starter listing for study-abroad discovery. SARAS has not verified its registration, licence, university representation, fees, or service claims.</p><p>Ask for registration details, written fees, refund terms, and direct university evidence before signing or paying.</p>`,
  metaDescription: `${title} starter consultancy listing in ${district}. Registration and representation claims are pending verification.`,
  contact: null,
  websiteUrl: null,
  googleMapUrl: null,
  videoUrl: null,
  pinned: false,
  orderNo: 100 + i,
  isVerified: false,
  courses: destination.split(", ").map((title) => ({ title: `Study in ${title}` })),
  createdAt: DATE,
}));

const shortCourseRows: [string, string, string, string][] = [
  ["Web Development Fundamentals", "Information Technology", "8–12 weeks", "HTML, CSS, JavaScript, responsive layout, Git, and a small portfolio project."],
  ["Python Programming and Data Basics", "Information Technology", "6–10 weeks", "Python syntax, files, APIs, spreadsheets, charts, and introductory data analysis."],
  ["IELTS Preparation", "Language", "4–8 weeks", "Listening, reading, writing, speaking, timed practice, and feedback."],
  ["PTE Academic Preparation", "Language", "4–8 weeks", "Task formats, pronunciation, fluency, writing structure, and mock tests."],
  ["Digital Marketing Foundations", "Management", "6 weeks", "Search, social media, content planning, advertising basics, and analytics."],
  ["Accounting and Tally", "Finance", "6–8 weeks", "Bookkeeping, vouchers, ledgers, VAT basics, payroll, and financial reports."],
  ["UI/UX Design Foundations", "Design", "8 weeks", "Research, wireframes, visual hierarchy, prototyping, and usability testing."],
  ["Data Analysis with Excel", "Data", "4–6 weeks", "Cleaning data, formulas, pivot tables, charts, and dashboards."],
  ["Entrance Preparation: IOE", "Entrance", "8–12 weeks", "Physics, chemistry, mathematics, English, timed sets, and error review."],
  ["Entrance Preparation: CEE", "Entrance", "8–12 weeks", "Biology, chemistry, physics, mental agility, and timed practice."],
  ["Entrance Preparation: CMAT", "Entrance", "6–8 weeks", "Verbal ability, quantitative reasoning, logic, and general awareness."],
  ["Barista and Hospitality Skills", "Hospitality", "2–4 weeks", "Coffee preparation, service standards, hygiene, and customer communication."],
];

export const BASE_SHORT_COURSES: ShortCourseRow[] = shortCourseRows.map(([title, courseType, duration, description], i) => ({
  id: i + 1,
  slug: slug(title),
  title,
  description: `<p>${description}</p><p>This is a course guide, not a confirmed class. Providers, start dates, seats, and fees must be added and checked in the Super Admin.</p>`,
  thumbnailImage: null,
  price: "Confirm with provider",
  duration,
  isFeatured: i < 4,
  likesCount: 0,
  institutionName: "Providers pending verification",
  location: "Nepal / online",
  courseType,
  content: `<h3>What is covered</h3><p>${description}</p><h3>Questions to ask</h3><p>Ask who teaches the course, what you will build or practise, class size, certificate rules, refund terms, and the total fee.</p>`,
  classTime: null,
  startDate: null,
  classDays: null,
  seatsAvailable: null,
  metaDescription: description,
  isPremium: false,
  createdAt: DATE,
}));

/* ------------------------------------------------------------------ */
/* Jobs preview, model papers, extra notes                              */
/* ------------------------------------------------------------------ */
const jobRows: [string, string, string, string, string][] = [
  ["Frontend Development Intern", "Internship", "Remote", "Information Technology", "Build accessible web interfaces with HTML, CSS, JavaScript, and a component framework."],
  ["Data Entry and Research Assistant", "Part-Time", "Hybrid", "Education", "Check education listings against source documents and keep accurate research notes."],
  ["Content Writing Intern", "Internship", "Remote", "Media & Design", "Draft clear student guides, check facts, and revise with an editor."],
  ["Accounts Assistant", "Full-Time", "On-site", "Finance", "Record vouchers, reconcile accounts, and prepare monthly reports."],
  ["Customer Support Representative", "Full-Time", "Hybrid", "Management & Business", "Help students by phone, email, and chat while keeping accurate case notes."],
  ["Graphic Design Intern", "Internship", "Remote", "Media & Design", "Create social graphics and simple brand assets from an existing design system."],
  ["Hospitality Trainee", "Internship", "On-site", "Hospitality", "Rotate through guest service, food and beverage, and housekeeping basics."],
  ["Junior Civil Engineering Assistant", "Full-Time", "On-site", "Engineering", "Support drawings, measurements, site records, and quantity checks."],
  ["Teaching Assistant", "Part-Time", "On-site", "Education", "Support classroom activities, marking, and student progress records."],
];

export const BASE_VACANCIES: VacancyRow[] = jobRows.map(([title, jobType, workMode, category, description], i) => ({
  id: i + 1,
  slug: `preview-${slug(title)}`,
  title: `Preview: ${title}`,
  organization: "SARAS sample listing: not a live vacancy",
  description: `${description} This preview shows how a verified employer listing will appear. It is not open for applications.`,
  content: `<h3>Preview listing</h3><p>${description}</p><p>Verified employers will replace preview records through the Super Admin. Never pay a fee to apply for a job.</p>`,
  featuredImage: null,
  pdfFile: null,
  metaDescription: "Preview job listing showing the SARAS format. Not a live vacancy.",
  author: "SARAS Editorial",
  jobType,
  workMode,
  location: workMode === "Remote" ? "Nepal (remote)" : "Kathmandu",
  stipend: "Shown on verified listings",
  category,
  deadline: null,
  createdAt: new Date(DATE.getTime() - i * 86400000),
}));

const paperRows: [string, string, string, string, string, string[]][] = [
  ["Class 11 Physics Model Set", "model_paper", "Higher Secondary (+2)", "Physics", "National Examinations Board curriculum", ["State Newton's three laws of motion.", "A body accelerates uniformly from 5 m/s to 17 m/s in 4 s. Find the acceleration and distance travelled.", "Explain the difference between scalar and vector quantities with examples."]],
  ["Class 12 Physics Sample Set", "sample_set", "Higher Secondary (+2)", "Physics", "National Examinations Board curriculum", ["State Ohm's law and its limits.", "Two resistors of 4 Ω and 6 Ω are in parallel. Find the equivalent resistance.", "Explain total internal reflection and one application."]],
  ["Class 11 Chemistry Model Set", "model_paper", "Higher Secondary (+2)", "Chemistry", "National Examinations Board curriculum", ["Define mole and molar mass.", "Calculate the number of moles in 18 g of water.", "Explain why atomic size generally decreases across a period."]],
  ["Class 12 Biology Sample Set", "sample_set", "Higher Secondary (+2)", "Biology", "National Examinations Board curriculum", ["Describe the structure of a typical eukaryotic cell.", "Explain monohybrid inheritance with a Punnett square.", "Why is ATP called an energy carrier?"]],
  ["Class 11 Mathematics Model Set", "model_paper", "Higher Secondary (+2)", "Mathematics", "National Examinations Board curriculum", ["Solve x² − 5x + 6 = 0.", "Prove that sin²θ + cos²θ = 1.", "Find the slope of the line through (1, 2) and (5, 10)."]],
  ["SEE Mathematics Sample Set", "sample_set", "Secondary", "Mathematics", "Secondary Education Examination curriculum", ["Simplify 3(2x − 4) + 5.", "A rectangle is 12 cm by 7 cm. Find its perimeter and area.", "Solve 2x + 7 = 19."]],
  ["IOE Entrance Practice Set", "sample_set", "Entrance Preparation", "Physics", "IOE entrance syllabus overview", ["What is the SI unit of electric charge?", "A stone falls freely for 3 s. Estimate its final speed.", "Which quantity is conserved in an elastic collision?"]],
  ["CEE Biology Practice Set", "sample_set", "Entrance Preparation", "Biology", "Medical entrance curriculum overview", ["Which organelle produces most ATP?", "What is the main function of red blood cells?", "Where does fertilization normally occur in humans?"]],
  ["CMAT Quantitative Practice Set", "sample_set", "Entrance Preparation", "Quantitative Ability", "Management entrance overview", ["What is 20% of NPR 2,500?", "Find the next number: 3, 7, 15, 31, …", "If 5 workers finish a task in 12 days, how long should 10 workers take at the same rate?"]],
  ["BSc CSIT Entrance Practice Set", "sample_set", "Entrance Preparation", "Computer Science", "Computing entrance overview", ["Convert decimal 42 to binary.", "What does CPU stand for?", "If f(x) = 3x² − 4x + 5, find f′(2)."]],
  ["Class 12 Accountancy Model Set", "model_paper", "Higher Secondary (+2)", "Accountancy", "National Examinations Board curriculum", ["State the accounting equation.", "Distinguish capital expenditure from revenue expenditure.", "Why is a trial balance prepared?"]],
  ["Class 12 English Sample Set", "sample_set", "Higher Secondary (+2)", "English", "National Examinations Board curriculum", ["Write a short paragraph about responsible use of technology.", "Change to passive voice: The students completed the project.", "Identify the main idea of a passage you have read and support it with two details."]],
];

export const BASE_EXAM_PAPERS: ExamPaperRow[] = paperRows.map(([title, paperKind, educationLevel, subject, boardOrBody, questions], i) => ({
  id: i + 1,
  slug: slug(title),
  title,
  paperKind,
  educationLevel,
  boardOrBody,
  institutionId: null,
  universityId: null,
  degreeId: null,
  examId: null,
  programName: educationLevel,
  subject,
  subjectCode: null,
  examYear: 2026,
  examYearBs: "2083 BS",
  examCycle: "Practice",
  semester: null,
  fullMarks: questions.length * 5,
  passMarks: null,
  durationMinutes: 60,
  questionsContent: `<p><strong>Original SARAS practice material.</strong> This is not a genuine previous-year examination paper.</p><ol>${questions.map((q) => `<li>${q}</li>`).join("")}</ol>`,
  pdfUrl: null,
  hasSolution: false,
  solutionContent: null,
  solutionPdfUrl: null,
  solutionVerified: false,
  sourceName: "SARAS Editorial (original practice set)",
  sourceUrl: null,
  authenticityVerified: false,
  verifiedAt: null,
  verificationNote: "Original model/sample material, clearly separated from genuine past papers.",
  status: "published",
  metaDescription: `${title}: original SARAS practice questions, not a genuine past paper.`,
  downloadCount: 0,
  createdAt: DATE,
  updatedAt: DATE,
}));

const noteRows: [string, string, string, string, number, string, string][] = [
  ["Atomic Structure and Periodic Trends", "Higher Secondary (+2)", "Class 11", "Chemistry", 2, "Atomic Structure", "Atoms contain protons, neutrons, and electrons. Atomic number counts protons, while electron arrangement explains chemical families and many periodic trends."],
  ["The Cell: Structure and Function", "Higher Secondary (+2)", "Class 11", "Biology", 3, "Cell Biology", "The cell membrane controls exchange, the nucleus stores DNA, ribosomes build proteins, and mitochondria release usable energy from food molecules."],
  ["Trigonometric Ratios and Identities", "Higher Secondary (+2)", "Class 11", "Mathematics", 4, "Trigonometry", "For an acute angle, sine, cosine, and tangent compare sides of a right triangle. The identity sin²θ + cos²θ = 1 follows from Pythagoras' theorem."],
  ["Demand, Supply and Market Equilibrium", "Higher Secondary (+2)", "Class 11", "Economics", 5, "Market Equilibrium", "Demand usually falls as price rises, while supply usually rises. Equilibrium is where quantity demanded equals quantity supplied."],
  ["Accounting Equation and Double Entry", "Higher Secondary (+2)", "Class 11", "Accountancy", 2, "Double Entry", "Assets equal liabilities plus capital. Double-entry bookkeeping records equal debit and credit effects for every transaction."],
  ["Number Systems in Computing", "Higher Secondary (+2)", "Class 11", "Computer Science", 1, "Number Systems", "Computers store values in binary. Decimal, binary, octal, and hexadecimal are different bases for representing the same number."],
  ["Optics: Reflection and Refraction", "Higher Secondary (+2)", "Class 12", "Physics", 6, "Optics", "Reflection keeps the angle of incidence equal to the angle of reflection. Refraction bends light when its speed changes between media."],
  ["Organic Chemistry Foundations", "Higher Secondary (+2)", "Class 12", "Chemistry", 7, "Organic Chemistry", "Carbon forms four covalent bonds. Functional groups explain much of a molecule's naming, properties, and reactions."],
  ["Genetics and Inheritance", "Higher Secondary (+2)", "Class 12", "Biology", 8, "Genetics", "Genes occur in alleles. Punnett squares predict genotype probabilities, while phenotype also depends on dominance and environment."],
  ["English Grammar: Voice and Narration", "Secondary", "Class 10", "English", 6, "Grammar", "Active voice emphasizes the actor. Passive voice emphasizes the receiver of the action and uses a form of 'be' with a past participle."],
  ["Percentage, Profit and Loss", "Secondary", "Class 10", "Mathematics", 2, "Arithmetic", "Profit is selling price minus cost price. Percentage change always needs a clear base value, usually the cost price."],
  ["Study Skills for Entrance Examinations", "Entrance Preparation", "Entrance", "Study Skills", 1, "Study Skills", "Use the official syllabus, practise under time, record every error by topic, and review weak topics before attempting another full set."],
];

export const EXTRA_NOTES: StudyNoteRow[] = noteRows.map(([title, educationLevel, academicYear, subject, chapterNumber, chapterTitle, body], i) => ({
  id: 100 + i,
  slug: slug(title),
  title,
  educationLevel,
  institutionId: null,
  universityId: null,
  degreeId: null,
  programName: null,
  academicYear,
  semester: null,
  subject,
  chapterNumber,
  chapterTitle,
  topic: chapterTitle,
  noteType: "chapter_note",
  summary: body,
  content: `<h3>Core idea</h3><p>${body}</p><h3>How to revise</h3><p>Read the definitions first, work one example without looking at the answer, then explain the idea in your own words. Check your textbook and current curriculum for the exact scope of the chapter.</p>`,
  keyConcepts: [
    { term: chapterTitle, definition: body },
    { term: "Worked practice", definition: "Applying a concept to a new question is stronger evidence of understanding than rereading it." },
    { term: "Error log", definition: "A short record of mistakes and corrections that guides the next revision session." },
  ],
  formulas: [],
  questions: [
    { type: "short", question: `Explain the main idea of ${chapterTitle} in your own words.`, answer: body, marks: 3 },
    { type: "short", question: "What should you check in the current curriculum before an examination?", answer: "Check the chapter scope, mark distribution where published, and the exact topics included for your academic year.", marks: 2 },
  ],
  coverImage: null,
  pdfUrl: null,
  tags: [academicYear, subject, chapterTitle],
  authorName: "SARAS Editorial",
  reviewerName: null,
  sourceReference: `${subject} curriculum overview: pending subject review`,
  sourceUrl: null,
  isVerified: false,
  verifiedAt: null,
  status: "published",
  metaDescription: body.slice(0, 300),
  viewCount: 0,
  downloadCount: 0,
  createdAt: DATE,
  updatedAt: DATE,
}));

export const CATALOG_COUNTS = {
  universities: BASE_UNIVERSITIES.length,
  colleges: BASE_INSTITUTIONS.filter((i) => i.levels.includes("College")).length,
  schools: BASE_INSTITUTIONS.filter((i) => i.levels.includes("School")).length,
  disciplines: BASE_DISCIPLINES.length,
  degrees: BASE_DEGREES.length,
  programs: BASE_PROGRAMS.length,
  scholarships: BASE_SCHOLARSHIPS.length,
  exams: BASE_EXAMS.length,
  consultancies: BASE_CONSULTANCIES.length,
  shortCourses: BASE_SHORT_COURSES.length,
  modelPapers: BASE_EXAM_PAPERS.length,
  previewJobs: BASE_VACANCIES.length,
  extraNotes: EXTRA_NOTES.length,
};
