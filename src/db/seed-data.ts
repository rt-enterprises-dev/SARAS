// Verbatim seed data extracted from rt-enterprises-dev/SARAS:
//  - scripts/launch-sanitize.sql (site_config, popular_searches)
//  - src/db/seed-cms.ts (SEO defaults, updated legal_advertising_policy)
//  - src/db/seed-phase5.ts (6 study notes, 3 CMS guide pages)
// No additional records have been added.
import type { NoteConcept, NoteFormula, NoteQuestion } from "./schema";

export const SEED_SITE_CONFIG: Record<string, string> = {
  "contact_address": "Kathmandu, Nepal",
  "contact_email": "hello@saras.edu.np",
  "legal_about_us": "\n<h2>About SARAS</h2>\n<p>SARAS is an independent education directory for students in Nepal. The name comes from Saraswati, the goddess of learning, and the idea is simple: a student should be able to understand their options before they commit to a school, college, degree or scholarship.</p>\n<h3>What we do</h3>\n<p>We organise schools, colleges, universities, degrees and entrance exams into one searchable place. We help students compare them side by side, check eligibility, estimate costs and track deadlines. We also publish student jobs and internships to help people move from study to work.</p>\n<h3>How we work</h3>\n<p>Every profile shows the facts we hold about an institution: its location, type, affiliation, degrees and contact details. Where information is missing, we say so rather than fill the gap. Institutions can ask us to correct or update their profile at any time.</p>\n",
  "legal_privacy_policy": "\n<h2>Privacy Policy</h2>\n<p>This policy explains what SARAS collects, why, and what choices you have.</p>\n<h3>Information we collect</h3>\n<ul><li>Details you send us through forms, such as your name, email, phone number and message.</li><li>Your shortlist, comparison choices and notes. These are stored only in your browser on your device.</li><li>Basic, aggregated technical logs needed to keep the site running and secure.</li></ul>\n<h3>How we use it</h3>\n<p>We use your details to reply to enquiries, send the newsletter only if you subscribe, and improve the directory. We do not sell personal information.</p>\n<h3>Your choices</h3>\n<p>You can clear your saved data from your browser at any time, or ask us to delete messages you have sent by writing to hello@saras.edu.np.</p>\n",
  "legal_disclaimer": "\n<h2>Disclaimer</h2>\n<p>SARAS provides general information to help students make decisions. It is not an official admissions authority, examination board, university or government body.</p>\n<h3>Accuracy</h3>\n<p>Fees, dates, seats and eligibility change. Always confirm details on the institution's official website or with its admissions office before you apply or pay anything.</p>\n<h3>Rankings and scores</h3>\n<p>SARAS scores and match percentages are computed from the information on each profile. They are a guide to help you explore, not an endorsement or a guarantee of admission.</p>\n<h3>Links</h3>\n<p>We link to third-party websites for convenience. We are not responsible for their content.</p>\n",
  "legal_advertising_policy": "<h2>Advertising Policy</h2>\n<p>SARAS keeps educational information separate from paid promotion.</p>\n<ul>\n  <li>Paid placements are labelled clearly and never alter an institution's factual profile.</li>\n  <li>Institutional scores and match percentages are never sold; they reflect verified criteria and documented profile data.</li>\n  <li>SARAS does not publish anonymous public reviews or unverified ratings. Institutions may submit updated, verifiable documentation to refresh their objective score.</li>\n</ul>",
  "legal_service_pricing": "\n<h2>Listing Services</h2>\n<p>Students use SARAS free of charge. Institutions can request a verified profile, updated programme information, or promotional placements. Pricing is shared on request after a short call, so that each institution receives an option that fits its size and goals.</p>\n",
  "legal_membership_pricing": "\n<h2>Institution Membership</h2>\n<p>Membership gives your institution a verified profile, a direct channel to update fees, programmes and admission dates, and reporting on how students view your listing. Membership details and pricing are shared when you send an enquiry through the membership form.</p>\n",
  "legal_promote_college_school": "\n<h2>Partner With SARAS</h2>\n<p>If your school or college wants more students to find accurate information about you, we can help. Send us your official brochure, fee structure and admission dates, and we will publish a clear, verified profile. Promotional options are labelled as sponsored.</p>\n",
  "site_faq": "\n[\n {\"question\":\"What is SARAS?\",\"answer\":\"<p>SARAS is an education directory for students in Nepal. It brings together schools, colleges, universities, degrees, scholarships, entrance exams and student jobs so you can compare them in one place.</p>\"},\n {\"question\":\"Where does the information come from?\",\"answer\":\"<p>Profiles are built from publicly available information and details provided by institutions. Each profile shows the facts we hold. If something is out of date, please tell us through the contact page.</p>\"},\n {\"question\":\"How do I compare colleges?\",\"answer\":\"<p>Save colleges to your shortlist using the bookmark button, then open the compare tool and place up to three of them side by side. You can share the comparison link with family or friends.</p>\"},\n {\"question\":\"How is the SARAS score calculated?\",\"answer\":\"<p>The score measures how complete and useful a profile is for a student: the number of degrees offered, university affiliation, listed facilities and published contact details. It helps you spot well-documented options. It is not a measure of teaching quality.</p>\"},\n {\"question\":\"Are deadlines and fees up to date?\",\"answer\":\"<p>Deadlines and fees change often. Check the official website or admissions office of each institution before you apply or pay.</p>\"},\n {\"question\":\"Does SARAS cost anything to use?\",\"answer\":\"<p>No. Students can search, compare, use the tools and save their shortlist for free.</p>\"},\n {\"question\":\"How can my institution be listed or updated?\",\"answer\":\"<p>Visit the membership page or contact us with your official brochure, fee structure and admission dates. We will publish or update your profile and tell you when it is live.</p>\"},\n {\"question\":\"Can I add a logo to a college profile?\",\"answer\":\"<p>Yes. Institutions can send a logo file they are authorised to share, and we will display it on their profile and in the directory.</p>\"}\n]\n",
  "seo_home_title": "SARAS — Best Colleges, Schools & Universities in Nepal | Student Jobs",
  "seo_home_description": "Compare colleges, schools, universities, degrees, scholarships, entrance exams and student jobs in Nepal. Find fees, affiliations, locations and objective institutional scores in one place.",
  "seo_home_og_image": "/images/hero-campus.jpg"
};

export const SEED_POPULAR_SEARCHES: { term: string; position: number }[] = [
  {
    "term": "BSc CSIT",
    "position": 0
  },
  {
    "term": "BBA colleges",
    "position": 1
  },
  {
    "term": "MBA in Kathmandu",
    "position": 2
  },
  {
    "term": "+2 Science schools",
    "position": 3
  },
  {
    "term": "Scholarships",
    "position": 4
  },
  {
    "term": "Entrance exams",
    "position": 5
  },
  {
    "term": "Student jobs",
    "position": 6
  },
  {
    "term": "Compare colleges",
    "position": 7
  }
];

type NoteSeed = {
  slug: string;
  title: string;
  educationLevel: string;
  academicYear: string;
  subject: string;
  chapterNumber: number;
  chapterTitle: string;
  topic?: string;
  noteType: string;
  summary: string;
  content: string;
  keyConcepts: NoteConcept[];
  formulas: NoteFormula[];
  questions: NoteQuestion[];
  sourceReference: string;
  tags: string[];
};

export const SEED_NOTES: NoteSeed[] = [
  {
    slug: "class-11-physics-units-and-measurement",
    title: "Units and Measurement — Class 11 Physics",
    educationLevel: "Higher Secondary (+2)",
    academicYear: "Class 11",
    subject: "Physics",
    chapterNumber: 1,
    chapterTitle: "Units and Measurement",
    noteType: "chapter_note",
    summary:
      "SI base and derived units, dimensions, and the rules for significant figures used throughout Class 11 Physics.",
    content: `<h3>Why measurement matters</h3>
<p>A physical quantity is described by a number and a unit. The International System of Units (SI) defines seven base units from which every other unit is derived. Measurement always carries uncertainty, so results are reported with the correct number of significant figures.</p>
<h3>SI base units</h3>
<p>There are seven SI base units: metre (length), kilogram (mass), second (time), ampere (electric current), kelvin (thermodynamic temperature), mole (amount of substance) and candela (luminous intensity).</p>
<h3>Derived units and dimensions</h3>
<p>Derived units are formed by multiplying or dividing base units, for example newton (kg·m/s²), joule (kg·m²/s²) and pascal (kg/(m·s²)). Dimensional analysis checks whether an equation is consistent and helps convert between unit systems.</p>
<h3>Significant figures</h3>
<p>Report a result to the smallest number of significant figures in the given data. In addition, keep the smallest number of decimal places; in multiplication and division, keep the smallest number of significant figures.</p>`,
    keyConcepts: [
      { term: "Physical quantity", definition: "Any property that can be measured, expressed as a numerical value multiplied by a unit." },
      { term: "Fundamental unit", definition: "A unit of a base quantity that is not defined in terms of any other unit, such as the metre." },
      { term: "Dimensional formula", definition: "An expression showing which base quantities and powers make up a derived quantity, e.g. force is [M L T⁻²]." },
      { term: "Least count", definition: "The smallest measurement an instrument can read, such as 0.01 mm for a vernier calliper." },
    ],
    formulas: [
      { label: "Relative error", formula: "Δa / a", note: "Ratio of absolute error to the measured value." },
      { label: "Percentage error", formula: "(Δa / a) × 100%" },
      { label: "Dimensional formula of force", formula: "[M L T⁻²]" },
      { label: "Dimensional formula of work", formula: "[M L² T⁻²]" },
    ],
    questions: [
      { type: "short", question: "State the seven SI base quantities and their units.", answer: "Length (metre), mass (kilogram), time (second), electric current (ampere), thermodynamic temperature (kelvin), amount of substance (mole) and luminous intensity (candela).", marks: 2 },
      { type: "short", question: "Differentiate between fundamental and derived units with one example of each.", answer: "Fundamental units define base quantities and are independent (metre). Derived units are combinations of base units and depend on them (newton = kg·m/s²).", marks: 2 },
      { type: "numerical", question: "A length is measured as 25.4 cm using an instrument with least count 0.1 cm. Express the percentage error.", answer: "Absolute error = 0.05 cm (half of least count). Percentage error = (0.05 / 25.4) × 100% ≈ 0.20%.", marks: 3 },
    ],
    sourceReference: "NEB Class 11 Physics curriculum — Units and Measurement",
    tags: ["Class 11", "Physics", "Units", "Dimensions"],
  },
  {
    slug: "class-11-physics-equations-of-motion",
    title: "Equations of Motion and Graphs — Class 11 Physics",
    educationLevel: "Higher Secondary (+2)",
    academicYear: "Class 11",
    subject: "Physics",
    chapterNumber: 3,
    chapterTitle: "Kinematics",
    noteType: "formulas",
    summary: "The three equations of uniformly accelerated motion, displacement–time and velocity–time graph reading.",
    content: `<h3>Uniform acceleration</h3>
<p>For motion in a straight line with constant acceleration, velocity changes at a steady rate. Three equations connect initial velocity (u), final velocity (v), acceleration (a), displacement (s) and time (t).</p>
<h3>Reading graphs</h3>
<p>On a displacement–time graph the slope gives velocity. On a velocity–time graph the slope gives acceleration and the area under the line gives displacement. Areas below the time axis count as negative displacement.</p>
<h3>Worked example</h3>
<p>A bus starts from rest and accelerates at 2 m/s² for 5 s. Final velocity v = u + at = 0 + 2 × 5 = 10 m/s. Displacement s = ut + ½at² = 0 + ½ × 2 × 25 = 25 m.</p>`,
    keyConcepts: [
      { term: "Acceleration", definition: "Rate of change of velocity with time, measured in m/s²." },
      { term: "Uniform motion", definition: "Motion with constant velocity, so acceleration is zero." },
      { term: "Retardation", definition: "Negative acceleration, where velocity decreases with time." },
    ],
    formulas: [
      { label: "First equation", formula: "v = u + a t" },
      { label: "Second equation", formula: "s = u t + ½ a t²" },
      { label: "Third equation", formula: "v² = u² + 2 a s" },
      { label: "Average velocity (uniform acceleration)", formula: "(u + v) / 2" },
    ],
    questions: [
      { type: "short", question: "Write the three equations of motion for constant acceleration.", answer: "v = u + at; s = ut + ½at²; v² = u² + 2as.", marks: 2 },
      { type: "numerical", question: "A car moving at 20 m/s decelerates uniformly to rest in 5 s. Find the deceleration and distance travelled.", answer: "a = (v − u)/t = (0 − 20)/5 = −4 m/s² (deceleration 4 m/s²). s = ut + ½at² = 20(5) + ½(−4)(25) = 50 m.", marks: 3 },
    ],
    sourceReference: "NEB Class 11 Physics curriculum — Kinematics",
    tags: ["Class 11", "Physics", "Kinematics", "Formulas"],
  },
  {
    slug: "class-12-physics-ohm-law-and-current",
    title: "Ohm's Law and Electric Current — Class 12 Physics",
    educationLevel: "Secondary",
    academicYear: "Class 12",
    subject: "Physics",
    chapterNumber: 3,
    chapterTitle: "Current Electricity",
    noteType: "revision",
    summary: "Current, resistance, Ohm's law, series and parallel combination and the effect of temperature.",
    content: `<h3>Electric current</h3>
<p>Electric current is the rate of flow of charge past a point, measured in amperes. One ampere is one coulomb per second.</p>
<h3>Ohm's law</h3>
<p>For a metallic conductor at constant temperature, the current through a conductor is directly proportional to the potential difference across it. The constant of proportionality is resistance, measured in ohms.</p>
<h3>Series and parallel</h3>
<p>In series, resistances add: R = R₁ + R₂ + R₃. In parallel, the reciprocals add: 1/R = 1/R₁ + 1/R₂ + 1/R₃. Parallel connection has a smaller equivalent resistance than any single branch.</p>
<h3>Temperature effect</h3>
<p>For most metals, resistance increases with temperature. For semiconductors such as thermistors, resistance decreases with rising temperature.</p>`,
    keyConcepts: [
      { term: "Potential difference", definition: "The work done per unit charge in moving charge between two points, measured in volts." },
      { term: "Resistance", definition: "The opposition to current flow, measured in ohms; R = V / I." },
      { term: "Resistivity", definition: "A material property relating resistance to length and cross-sectional area: R = ρl/A." },
    ],
    formulas: [
      { label: "Ohm's law", formula: "V = I R" },
      { label: "Resistance formula", formula: "R = ρ l / A" },
      { label: "Series resistance", formula: "R = R₁ + R₂ + R₃" },
      { label: "Parallel resistance", formula: "1/R = 1/R₁ + 1/R₂ + 1/R₃" },
      { label: "Electric power", formula: "P = V I = I²R = V²/R" },
    ],
    questions: [
      { type: "short", question: "State Ohm's law and write its mathematical form.", answer: "At constant temperature, current is directly proportional to potential difference: V = IR, where R is resistance.", marks: 2 },
      { type: "numerical", question: "Two resistors of 4 Ω and 6 Ω are connected in parallel. Find the equivalent resistance.", answer: "1/R = 1/4 + 1/6 = 5/12 → R = 12/5 = 2.4 Ω.", marks: 2 },
      { type: "long", question: "Explain the difference between resistance and resistivity.", answer: "Resistance (Ω) depends on both the material and the conductor's dimensions, as well as temperature. Resistivity (Ω·m) is an intrinsic material property expressing resistance per unit length per unit area, and it changes with temperature and impurities but not with the sample's shape or size.", marks: 4 },
    ],
    sourceReference: "NEB Class 12 Physics curriculum — Current Electricity",
    tags: ["Class 12", "Physics", "Current Electricity", "Revision"],
  },
  {
    slug: "quadratic-formula-and-discriminant",
    title: "Quadratic Equations: Formula and Discriminant",
    educationLevel: "Secondary",
    academicYear: "Class 10",
    subject: "Mathematics",
    chapterNumber: 7,
    chapterTitle: "Quadratic Equations",
    noteType: "topic_guide",
    summary: "Solving quadratic equations by the formula, and using the discriminant to decide the number of real roots.",
    content: `<h3>Standard form</h3>
<p>A quadratic equation has the form ax² + bx + c = 0 where a ≠ 0. Its solutions are called roots.</p>
<h3>The quadratic formula</h3>
<p>The roots are x = (−b ± √(b² − 4ac)) / (2a). The expression under the square root, b² − 4ac, is the discriminant (D).</p>
<h3>Using the discriminant</h3>
<p>If D &gt; 0 there are two distinct real roots. If D = 0 there is exactly one repeated real root. If D &lt; 0 there are no real roots (the roots are complex conjugates).</p>
<h3>Worked example</h3>
<p>Solve x² − 5x + 6 = 0. Here D = 25 − 24 = 1, so x = (5 ± 1)/2, giving x = 3 or x = 2. Both roots satisfy the equation.</p>`,
    keyConcepts: [
      { term: "Root of an equation", definition: "A value of the variable that makes the equation true." },
      { term: "Discriminant", definition: "The value b² − 4ac, which determines the nature and number of roots." },
      { term: "Sum and product of roots", definition: "For ax² + bx + c = 0, sum of roots = −b/a and product = c/a." },
    ],
    formulas: [
      { label: "Quadratic formula", formula: "x = (−b ± √(b² − 4ac)) / 2a" },
      { label: "Discriminant", formula: "D = b² − 4ac" },
      { label: "Sum of roots", formula: "α + β = −b/a" },
      { label: "Product of roots", formula: "α β = c/a" },
    ],
    questions: [
      { type: "numerical", question: "Find the discriminant of 2x² + 3x + 5 = 0 and state the nature of its roots.", answer: "D = 3² − 4(2)(5) = 9 − 40 = −31. Since D < 0, the equation has no real roots.", marks: 2 },
      { type: "numerical", question: "Solve x² − 7x + 12 = 0 using the quadratic formula.", answer: "D = 49 − 48 = 1, so x = (7 ± 1)/2, giving x = 4 or x = 3.", marks: 3 },
    ],
    sourceReference: "NEB Secondary Mathematics curriculum — Quadratic Equations",
    tags: ["Mathematics", "Class 10", "Algebra"],
  },
  {
    slug: "si-units-and-scientific-notation",
    title: "Scientific Notation and Unit Prefixes",
    educationLevel: "Secondary",
    academicYear: "Class 9",
    subject: "Science",
    chapterNumber: 1,
    chapterTitle: "Scientific Learning",
    noteType: "definitions",
    summary: "Writing very large and small measurements with powers of ten, and the standard SI prefixes.",
    content: `<h3>Why scientific notation</h3>
<p>Scientific notation writes a number as a value between 1 and 10 multiplied by a power of ten. It keeps measurements readable across many orders of magnitude: the distance to the Sun is about 1.5 × 10¹¹ m.</p>
<h3>Common prefixes</h3>
<p>Kilo (k) means ×10³, mega (M) ×10⁶, giga (G) ×10⁹, centi (c) ×10⁻², milli (m) ×10⁻³, micro (µ) ×10⁻⁶ and nano (n) ×10⁻⁹.</p>
<h3>Converting</h3>
<p>To convert 4,500 m to kilometres, divide by 1000: 4,500 m = 4.5 × 10³ m = 4.5 km. Always keep the unit attached to the value and preserve significant figures.</p>`,
    keyConcepts: [
      { term: "Scientific notation", definition: "A × 10ⁿ where 1 ≤ A < 10 and n is an integer." },
      { term: "Prefix", definition: "A word or symbol attached to a unit to indicate a power of ten, such as milli-." },
      { term: "Order of magnitude", definition: "The nearest power of ten to a value, useful for quick comparison." },
    ],
    formulas: [
      { label: "Scientific notation", formula: "N = A × 10ⁿ, 1 ≤ A < 10" },
      { label: "Prefix conversion", formula: "1 km = 10³ m; 1 mm = 10⁻³ m" },
    ],
    questions: [
      { type: "short", question: "Express 0.00045 m in scientific notation.", answer: "4.5 × 10⁻⁴ m.", marks: 1 },
      { type: "short", question: "How many micrometres are in one metre?", answer: "1 m = 10⁶ µm.", marks: 1 },
    ],
    sourceReference: "NEB Secondary Science curriculum — Scientific Learning",
    tags: ["Science", "Class 9", "Measurement"],
  },
  {
    slug: "newtons-laws-of-motion-summary",
    title: "Newton's Laws of Motion — Summary",
    educationLevel: "Higher Secondary (+2)",
    academicYear: "Class 11",
    subject: "Physics",
    chapterNumber: 4,
    chapterTitle: "Laws of Motion",
    noteType: "summary",
    summary: "The three laws of motion, inertia, momentum and the relationship between force, mass and acceleration.",
    content: `<h3>First law — inertia</h3>
<p>A body continues in its state of rest or uniform motion in a straight line unless acted on by a net external force. This property is inertia, and mass is its measure.</p>
<h3>Second law — force and acceleration</h3>
<p>The rate of change of momentum of a body is proportional to the applied force and takes place in the direction of the force. For constant mass this reduces to F = ma.</p>
<h3>Third law — action and reaction</h3>
<p>For every action there is an equal and opposite reaction. The two forces act on different bodies, which is why they do not cancel.</p>
<h3>Momentum</h3>
<p>Linear momentum is mass multiplied by velocity. In an isolated system with no net external force, total momentum is conserved before and after a collision.</p>`,
    keyConcepts: [
      { term: "Inertia", definition: "The tendency of a body to resist any change in its state of motion." },
      { term: "Linear momentum", definition: "The product of mass and velocity, p = mv, measured in kg·m/s." },
      { term: "Impulse", definition: "The product of force and the time for which it acts; it equals the change in momentum." },
    ],
    formulas: [
      { label: "Second law", formula: "F = m a" },
      { label: "Momentum", formula: "p = m v" },
      { label: "Impulse", formula: "J = F Δt = Δp" },
      { label: "Weight", formula: "W = m g" },
    ],
    questions: [
      { type: "short", question: "State the second law of motion and give its equation.", answer: "The rate of change of momentum is proportional to the applied force and in its direction. For constant mass, F = ma.", marks: 2 },
      { type: "numerical", question: "A 2 kg ball accelerates at 3 m/s². What net force acts on it?", answer: "F = ma = 2 × 3 = 6 N.", marks: 1 },
    ],
    sourceReference: "NEB Class 11 Physics curriculum — Laws of Motion",
    tags: ["Physics", "Class 11", "Mechanics"],
  },
];

type PageSeed = {
  slug: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  template: string;
  heroImage: string;
  heroImageAlt: string;
  navLabel: string;
  navOrder: number;
  showInNav: boolean;
  showInFooter: boolean;
  footerGroup: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  blocks: unknown[];
};

export const SEED_PAGES: PageSeed[] = [
  {
    slug: "how-to-choose-a-college-in-nepal",
    title: "How to choose the right college in Nepal",
    eyebrow: "Student guide",
    subtitle:
      "A practical, evidence-first checklist for comparing colleges in Nepal — written by the SARAS editorial team.",
    template: "article",
    heroImage: "/images/edu-campus-life.jpg",
    heroImageAlt: "Students comparing notes on sunlit campus steps",
    navLabel: "How to choose a college",
    navOrder: 10,
    showInNav: false,
    showInFooter: true,
    footerGroup: "Resources",
    metaTitle: "How to Choose the Right College in Nepal — SARAS Guide",
    metaDescription:
      "A practical guide to comparing colleges in Nepal: affiliation, fees, programmes, faculty, facilities and evidence-based scores, with a step-by-step checklist.",
    keywords: ["how to choose a college in nepal", "college comparison guide", "best college after +2"],
    blocks: [
      {
        id: "start",
        type: "rich_text",
        heading: "Start with the qualification, not the building",
        body: `<p>The degree you finish matters more than the facade you study behind. Before comparing facilities, confirm which university awards the qualification, whether the programme is approved, and how that certificate is recognised for further study or professional licensing.</p><p>In Nepal most colleges are affiliated to a university — Tribhuvan, Kathmandu, Purbanchal, Pokhara, Mid-Western or Nepal Sanskrit — which sets the syllabus and issues the certificate. Some also deliver foreign degrees through partner universities. Both routes are valid, but they are assessed differently and cost differently.</p>`,
      },
      {
        id: "fees",
        type: "rich_text",
        heading: "Compare the whole cost, not the first invoice",
        body: `<p>Ask for the total programme fee, including admission, examination, laboratory, internship supervision and any compulsory charges. Compare that figure against the number of semesters and the payment schedule. Then ask about merit waivers: most colleges publish scholarship criteria tied to SEE or +2 results and entrance rankings.</p>`,
      },
      {
        id: "checklist",
        type: "cards",
        heading: "A seven-point checklist",
        body: "Use this list when you visit a campus or speak to an admissions officer.",
        data: {
          cards: [
            { title: "Affiliation and approval", body: "Which university awards the degree, and is the programme currently approved?" },
            { title: "Total fee", body: "Full programme cost, instalments and every compulsory charge." },
            { title: "Teaching staff", body: "How many teachers are full-time and qualified in the subject?" },
            { title: "Facilities", body: "Laboratories, library, computing, sanitation and safety." },
            { title: "Practice and internships", body: "Where students do practical work, and with which organisations." },
            { title: "Student support", body: "Counselling, career guidance and how complaints are handled." },
            { title: "Accessibility", body: "Commute, transport, class size and physical accessibility." },
          ],
        },
      },
      {
        id: "evidence",
        type: "rich_text",
        heading: "Use evidence, not only impressions",
        body: `<p>A campus visit tells you about atmosphere. It does not tell you pass rates, staff qualifications or internship partners. Ask for documented answers and keep notes. Where a college cannot supply evidence, treat that criterion as unknown rather than filling the gap with optimism.</p><p>SARAS records exactly that distinction: each profile separates verified information from details still awaiting evidence, and an institutional score is shown only for criteria that have been checked.</p>`,
      },
      {
        id: "faq",
        type: "faq",
        heading: "Common questions",
        data: {
          items: [
            { question: "Is a private college better than a constituent campus?", answer: "Not automatically. Constituent campuses usually cost less, while private colleges often offer smaller classes and more structured support. Compare the specific programme, staff and facilities rather than the category." },
            { question: "Should I choose a college only because it is highly ranked?", answer: "Rankings are a starting point. Confirm affiliation, total fee, commute, class size and the practical opportunities that matter for your goals." },
            { question: "How do I check whether fees are current?", answer: "Ask the college for the current fee structure in writing and confirm it with the admissions office before you pay any amount." },
          ],
        },
      },
      {
        id: "next",
        type: "cta",
        heading: "Compare your shortlist side by side",
        body: "Place up to three colleges next to each other and compare fees, programmes, affiliation and verified scores.",
        ctaLabel: "Open the comparison tool",
        ctaHref: "/compare",
      },
    ],
  },
  {
    slug: "early-childhood-education-guide-for-parents",
    title: "Early childhood education in Nepal: a guide for parents",
    eyebrow: "For parents",
    subtitle: "What playgroup, nursery, kindergarten, Montessori and pre-primary stages actually mean, and what to ask.",
    template: "article",
    heroImage: "/images/edu-early-childhood.jpg",
    heroImageAlt: "Sunlit Montessori classroom with wooden shelves and child-sized furniture",
    navLabel: "Early childhood guide",
    navOrder: 20,
    showInNav: false,
    showInFooter: true,
    footerGroup: "Resources",
    metaTitle: "Early Childhood Education in Nepal — A Parent's Guide | SARAS",
    metaDescription:
      "Understand playgroup, nursery, kindergarten, Montessori and pre-primary stages in Nepal: age groups, what children learn, questions to ask and how to compare schools.",
    keywords: ["playgroup in nepal", "kindergarten nepal", "montessori school kathmandu", "pre primary admission"],
    blocks: [
      {
        id: "stages",
        type: "rich_text",
        heading: "The stages, in order",
        body: `<p>Early childhood provision in Nepal is not regulated by a single national framework, so terminology varies between schools. Most follow a sequence: playgroup from around 18 months, nursery from three years, kindergarten from four, and a pre-primary year before Grade 1.</p><p>Montessori settings are organised differently. Children typically stay in mixed-age groups from about 18 months to six years, working with self-correcting materials at their own pace. A school labelled Montessori may follow the full method, or borrow the name for a conventional classroom — so visit and observe.</p>`,
      },
      {
        id: "what-to-ask",
        type: "cards",
        heading: "Questions worth asking on a visit",
        body: "Ask these before you pay an admission fee.",
        data: {
          cards: [
            { title: "Adult-to-child ratio", body: "How many trained adults are with each group, and does that change during the day?" },
            { title: "Teacher training", body: "What early childhood qualification do the carers hold, and is there a trained supervisor?" },
            { title: "Daily rhythm", body: "How much time is outdoors, resting, eating and in free play versus instructed work?" },
            { title: "Safety and hygiene", body: "Toilet supervision, handwashing, sick-child policy and safe arrival and pick-up." },
            { title: "Transport", body: "Is a school bus available, who supervises it, and what is the route and cost?" },
            { title: "Fees in writing", body: "Admission, monthly, transport, meals, uniforms and any activity charges." },
          ],
        },
      },
      {
        id: "primary",
        type: "rich_text",
        heading: "Planning beyond the early years",
        body: `<p>If you are choosing a school that continues into primary and secondary, check the pathway: which board the school follows (NEB, Cambridge or IB), whether it offers Grade 1 to 10 continuously, and what its SEE results have looked like. A strong early-years room does not guarantee a strong secondary programme, and the reverse is also true.</p>`,
      },
      {
        id: "faq",
        type: "faq",
        heading: "Parents' questions",
        data: {
          items: [
            { question: "At what age should a child start playgroup?", answer: "Many schools accept children from around 18 months to two years, but readiness varies. Ask about the adult-to-child ratio and how settling-in is handled." },
            { question: "Is Montessori better than a conventional nursery?", answer: "It depends on the child and the quality of implementation. Visit both, observe a session, and ask about staff training rather than relying on the label." },
            { question: "How does SARAS list transportation?", answer: "Transport details are shown only after a school confirms them. If a school has not confirmed transport, the profile says so instead of guessing." },
          ],
        },
      },
      {
        id: "cta",
        type: "cta",
        heading: "Browse schools by stage",
        body: "Filter schools by playgroup, nursery, kindergarten, Montessori, primary, secondary and higher secondary.",
        ctaLabel: "Open the early childhood directory",
        ctaHref: "/early-childhood",
      },
    ],
  },
  {
    slug: "how-saras-scores-institutions",
    title: "How SARAS scores institutions",
    eyebrow: "Methodology",
    subtitle: "Transparent criteria, verified evidence and no invented numbers — the full explanation of our institutional score.",
    template: "article",
    heroImage: "/images/edu-planning-desk.jpg",
    heroImageAlt: "Planning desk with notebook and comparison sketch",
    navLabel: "How scores work",
    navOrder: 30,
    showInNav: false,
    showInFooter: true,
    footerGroup: "Resources",
    metaTitle: "How SARAS Scores Institutions — Methodology",
    metaDescription:
      "The seven criteria behind the SARAS institutional score, how weighting works, how verified evidence is recorded, and why unverified criteria stay pending.",
    keywords: ["saras score methodology", "institutional scoring nepal"],
    blocks: [
      {
        id: "why",
        type: "rich_text",
        heading: "Why an objective score instead of public reviews",
        body: `<p>Anonymous reviews are easy to post and hard to verify. A single unfair review can damage an institution's reputation for years, and a cluster of glowing ones can mislead students. SARAS therefore publishes a structured assessment instead: the same seven criteria for every institution, each one supported by evidence.</p><p>Institutions are invited to submit documentation. Where they have not, or where the evidence has not yet been checked, that criterion is displayed as pending. It does not count towards the overall score.</p>`,
      },
      {
        id: "criteria",
        type: "table",
        heading: "The seven criteria and their weights",
        data: {
          head: ["Criterion", "Weight", "Evidence accepted"],
          rows: [
            ["Academic performance", "20%", "Board or university result sheets, published pass rates"],
            ["Infrastructure and facilities", "15%", "Campus inspection notes, official facility lists, photographs"],
            ["Qualified teachers and faculty", "15%", "Official staff lists, qualification records"],
            ["Course availability", "15%", "Affiliation letters, curriculum approvals, programme lists"],
            ["Practical and extracurricular", "10%", "Internship agreements, club and event records"],
            ["Student support services", "10%", "Counselling and career-service policy, staffing"],
            ["Accessibility and environment", "15%", "Accessibility notes, transport records, class-size data"],
          ],
        },
      },
      {
        id: "maths",
        type: "rich_text",
        heading: "How the overall score is calculated",
        body: `<p>Each verified criterion is rated from 0 to 100. The overall score is the weighted average of the verified criteria, divided by the combined weight of those criteria — so a profile with four verified criteria is scored on those four, not penalised for the three still pending.</p><p>An institution with no verified criteria has no overall score at all. We show "pending verification" rather than an estimate.</p>`,
      },
      {
        id: "limits",
        type: "rich_text",
        heading: "What the score is not",
        body: `<ul><li>It is not an official government ranking, and it is not endorsed by any board or university.</li><li>It cannot be bought. Paid placements never change a score or a criterion.</li><li>It is not a substitute for a campus visit or a conversation with current students.</li></ul><p>If you believe a criterion is wrong, send documentation to the SARAS team and we will review it.</p>`,
      },
      {
        id: "cta",
        type: "cta",
        heading: "Request a correction",
        body: "Institutions can submit evidence for any criterion. Students and parents can flag anything that looks inaccurate.",
        ctaLabel: "Contact SARAS",
        ctaHref: "/contact?subject=Score%20evidence",
      },
    ],
  },
];


