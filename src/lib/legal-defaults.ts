// Plain-language draft legal and trust pages for SARAS (Phase 2.4).
// These are working drafts stored in site_config and editable from the Super Admin console
// (Website content -> Legal & trust pages). They do NOT guarantee legal compliance and must
// be reviewed by a qualified Nepal legal professional before public production launch.

const DRAFT_NOTICE =
  '<p><em>Draft policy notice: This page is written in plain language to explain how SARAS operates. It should be reviewed by a qualified legal professional in Nepal before relying on it for commercial launch. Last reviewed: December 2026.</em></p>';

export const LEGAL_DEFAULT_CONFIG: Record<string, string> = {
  legal_terms_and_conditions: `
<h2>Terms and Conditions</h2>
${DRAFT_NOTICE}
<p>Welcome to SARAS. By accessing or using this website, you agree to these Terms and Conditions. If you do not agree, please stop using the website.</p>
<h3>1. What SARAS is</h3>
<p>SARAS is an independent education discovery and information platform for Nepal. SARAS is <strong>not</strong> a university, college, school, preschool, study-abroad consultancy, employer, examination board, government authority, or admissions guarantor.</p>
<p>Students and parents may browse, search, compare listings, and read publicly available resources on SARAS free of charge.</p>
<h3>2. No guarantees</h3>
<p>Using SARAS does not guarantee admission to any school, college, or university, nor does it guarantee any scholarship, fee waiver, visa approval, migration outcome, or employment. Always verify official rules, fees, seats, and deadlines directly with the relevant institution, board, employer, or government office before applying or paying any money.</p>
<h3>3. Acceptable use</h3>
<ul>
  <li>Do not copy, scrape, or republish SARAS content or listings in bulk without written permission.</li>
  <li>Do not submit false enquiries, spam, misleading documents, or impersonate another person or organization.</li>
  <li>Do not attempt to gain unauthorised access to administrative screens, stored data, or website infrastructure.</li>
</ul>
<h3>4. Organization listings and third-party links</h3>
<p>Listings include information collected from public sources, submitted by organizations, or marked as starter/sample records. External links are provided for convenience. SARAS does not control and is not responsible for the content, security, or policies of external websites.</p>
<h3>5. Intellectual property</h3>
<p>The SARAS name, emblem, layout, and original editorial text belong to SARAS unless stated otherwise. Official logos and names of institutions remain the property of their respective owners. If you believe content infringes your rights, see our Content Correction and Removal Policy.</p>
<h3>6. Limitation of responsibility</h3>
<p>To the extent permitted by applicable Nepal law, SARAS is provided on an &ldquo;as is&rdquo; basis. SARAS is not liable for losses arising from decisions made without confirming official details directly with the relevant institution, consultancy, or employer.</p>
<h3>7. Changes to these terms</h3>
<p>We may update these terms as SARAS grows. The updated version applies once published on this page.</p>
`,

  legal_privacy_policy: `
<h2>Privacy Policy</h2>
${DRAFT_NOTICE}
<p>This Privacy Policy explains what personal information SARAS collects, why we collect it, how we protect it, how long we keep it, and what choices you have.</p>
<h3>1. Information we collect</h3>
<ul>
  <li><strong>Basic browsing:</strong> You do not need to create an account to browse, search, or compare institutions on SARAS.</li>
  <li><strong>Enquiry and contact forms:</strong> When you send an enquiry, we collect only the details you choose to provide (such as your name, email address, optional phone number, subject, and message), together with the time of submission and your consent confirmation.</li>
  <li><strong>Newsletter sign-up:</strong> If you subscribe, we collect your email address solely to send requested updates.</li>
  <li><strong>Browser-saved tools:</strong> Your shortlist, comparison selections, saved jobs, private notes, and document checklist are stored locally in your own browser on your device. SARAS does not receive your private checklist unless you send it to us.</li>
  <li><strong>Operational logs:</strong> In production hosting, basic technical logs (such as error logs and rate-limiting counters) may be recorded to keep the website secure and prevent abuse.</li>
</ul>
<h3>2. How we use personal information</h3>
<ul>
  <li>To respond to your questions, correction requests, or complaints.</li>
  <li>To review and manage institutional or advertising enquiries.</li>
  <li>To prevent spam, fraud, and unauthorised access.</li>
  <li>We do <strong>not</strong> sell personal information to third parties, and we do not publish private student enquiry details on the public website.</li>
</ul>
<h3>3. Consent and purpose limitation</h3>
<p>We collect personal details from enquiry forms only with your consent and use them for the stated purpose. Before sending a message, do not include unnecessary sensitive information (such as citizenship numbers, passport scans, bank passwords, or medical records).</p>
<h3>4. Data retention and access</h3>
<p>Enquiries are kept only as long as reasonably needed to resolve the request, handle follow-up complaints, or maintain required administrative records, after which they should be archived or deleted. Access to enquiry records is restricted to the authorised Super Admin.</p>
<h3>5. Your choices and rights</h3>
<p>You may clear browser-stored shortlist and comparison data at any time through your browser settings. You may ask to inspect, correct, or delete personal information you have submitted through our forms by writing to <a href="mailto:hello@saras.edu.np">hello@saras.edu.np</a>. Please also review our Contact and Complaints Policy.</p>
<p><em>Note on preview environments:</em> Where SARAS is accessed in a browser-only preview environment rather than a server-hosted production deployment, form submissions are stored only in that browser&rsquo;s local storage and are not transmitted to a remote database.</p>
`,

  legal_disclaimer: `
<h2>Disclaimer</h2>
${DRAFT_NOTICE}
<p>SARAS is an education discovery and information platform. It is <strong>not</strong> a university, college, school, preschool, study-abroad consultancy, recruitment agency, examination board, or government body.</p>
<h3>1. No admission, scholarship, visa, or job guarantees</h3>
<p>Nothing on SARAS guarantees admission, seats, scholarships, visa approval, migration outcomes, or job offers. SARAS does not provide individual study-abroad counselling or legal/immigration advice. Students should contact independent institutions and consultancies directly.</p>
<h3>2. Accuracy and changes</h3>
<p>Tuition fees, seat quotas, eligibility rules, syllabuses, examination dates, scholarship deadlines, and contact details change frequently. Profiles marked <em>Unverified</em>, <em>Pending review</em>, or <em>Sample / demonstration</em> have not been independently confirmed. Always check the official notice or website of the institution, university, conducting body, employer, or government ministry before applying or paying any fee.</p>
<h3>3. Consultancy claims</h3>
<p>Information provided by a study-abroad consultancy — including destination services, fees, and university representation claims — is labelled separately from independently verified facts. SARAS does <strong>not</strong> claim to have verified any consultancy licence unless a supporting record has been explicitly checked and marked as verified.</p>
<h3>4. Suggestions and scores</h3>
<p>&ldquo;Suggested Colleges by Course&rdquo;, match results, and profile completeness scores are discovery aids built from documented profile information. They are <strong>not</strong> official government rankings, endorsements, or measures of teaching quality. Where verified seven-criterion institutional scores are published, the evidence and sources are shown separately.</p>
<h3>5. External links and safety</h3>
<p>SARAS links to external websites for convenience and is not responsible for their content. SARAS does not charge students to browse or apply. Never pay any fee to secure a job interview or a &ldquo;guaranteed&rdquo; admission or visa.</p>
`,

  legal_advertising_policy: `
<h2>Advertising Policy</h2>
${DRAFT_NOTICE}
<p>Students and parents use SARAS for free. SARAS is supported through transparent, business-to-business advertising and clearly labelled sponsorships.</p>
<h3>1. Editorial independence</h3>
<ul>
  <li>Paid placements are always kept separate from factual profile details and academic evaluation.</li>
  <li>Payment <strong>never</strong> grants verified status, alters a consultancy&rsquo;s licence status, improves an institutional score, or manipulates academic rankings or &ldquo;Suggested Colleges by Course&rdquo; order.</li>
  <li>SARAS does not sell anonymous positive reviews or publish unverified public star ratings.</li>
</ul>
<h3>2. Who may advertise</h3>
<p>Educational organizations (schools, colleges, universities, training centres) and legitimate commercial businesses (such as banks, technology companies, laptop retailers, internet providers, publishers, bookshops, stationery suppliers, and educational technology providers) may advertise, subject to review.</p>
<h3>3. Prohibited advertising</h3>
<p>SARAS rejects advertisements that are false, misleading, deceptive, discriminatory, illegal, or harmful to students — including guaranteed admission, guaranteed scholarship, guaranteed visa, or guaranteed exam-pass claims, unlicensed consultancy claims, and paid job-placement scams.</p>
<h3>4. Approval, payment, and duration</h3>
<ul>
  <li>Every advertisement creative must be reviewed and approved by the Super Admin before publication.</li>
  <li>For paid campaigns, payment must be manually confirmed by the Super Admin before a campaign is activated. Uploading a payment screenshot alone does not confirm payment or activate an advertisement.</li>
  <li>Campaigns automatically stop displaying when their end date or impression limit is reached, and exclusive placements are protected against conflicting overlapping bookings.</li>
</ul>
<h3>5. Legal responsibility</h3>
<p>Advertisers are responsible for ensuring their advertisements comply with applicable Nepal law, including advertising regulation and consumer-protection rules. SARAS may pause or reject any advertisement that appears inaccurate or non-compliant.</p>
`,

  legal_sponsored_content_disclosure: `
<h2>Sponsored Content Disclosure</h2>
${DRAFT_NOTICE}
<p>SARAS believes students and parents should always be able to tell the difference between organic directory information and paid promotion.</p>
<h3>1. How sponsored content is labelled</h3>
<ul>
  <li><strong>Banners and display placements:</strong> Every paid homepage or category banner carries a visible <strong>&ldquo;Sponsored&rdquo;</strong> badge and an <code>Advertisement</code> / sponsored link attribute (<code>rel=&ldquo;sponsored&rdquo;</code>).</li>
  <li><strong>Sponsored listing cards and jobs:</strong> Paid promotional cards on category pages and sponsored vacancies are visibly marked <strong>&ldquo;Sponsored&rdquo;</strong>.</li>
  <li><strong>Featured listings:</strong> Free or paid featured highlights on directory pages are marked <strong>&ldquo;Featured&rdquo;</strong>.</li>
</ul>
<h3>2. What sponsorship does and does not buy</h3>
<p>Sponsorship buys visibility in clearly marked positions for an agreed period. It does <strong>not</strong> buy:</p>
<ul>
  <li>Verified status for an institution, university, consultancy, or employer.</li>
  <li>A higher seven-criterion institutional score or profile completeness score.</li>
  <li>Placement in &ldquo;Suggested Colleges by Course&rdquo; based on payment.</li>
  <li>Editorial endorsement or immunity from correction and removal requests.</li>
</ul>
<h3>3. Fair rotation and measurement</h3>
<p>Where multiple non-exclusive campaigns share a placement, SARAS rotates them fairly based on measured impressions. SARAS does not fabricate impressions, clicks, or availability labels.</p>
`,

  legal_listing_verification_policy: `
<h2>Listing and Verification Policy</h2>
${DRAFT_NOTICE}
<p>This policy explains how organizations are listed on SARAS and what each verification status means.</p>
<h3>1. How listings are created</h3>
<p>Basic organization listings are free. Currently, all organization records are created and managed manually by the SARAS Super Admin to protect accuracy. Public self-registration is not enabled.</p>
<h3>2. Verification statuses</h3>
<ul>
  <li><strong>Verified:</strong> Checked by the Super Admin against at least one named official source (such as a registration letter, official website notice, or supporting document) with reviewer notes recorded. Verification includes a review date and may include an expiry date.</li>
  <li><strong>Unverified:</strong> A starter or newly added listing whose details have not yet been independently confirmed. Users should verify details directly with the organization.</li>
  <li><strong>Pending review:</strong> Currently under review by the Super Admin while evidence is being checked.</li>
  <li><strong>Rejected:</strong> Submitted information could not be confirmed or did not match the named source.</li>
  <li><strong>Sample / demonstration record:</strong> Clearly marked example content published only to illustrate layout and format; never presented as a verified live organization.</li>
  <li><strong>Suspended:</strong> Temporarily hidden from the public directory, for example while a complaint, expired approval, or serious accuracy concern is reviewed.</li>
</ul>
<h3>3. Study-abroad consultancies</h3>
<p>Consultancy profiles keep business registration, licence number, issuing authority, licence validity, and university representation claims separate from general listing details. A consultancy&rsquo;s licence or university representation is displayed as <em>verified</em> only after supporting evidence has been inspected and explicitly confirmed by the Super Admin.</p>
<h3>4. Independence from payment</h3>
<p>Payment for advertising or featured placement never grants, accelerates, or preserves verified status. If verified information expires or becomes inaccurate, the status is updated regardless of any commercial relationship.</p>
`,

  legal_content_correction_policy: `
<h2>Content Correction and Removal Policy</h2>
${DRAFT_NOTICE}
<p>Accurate information protects students and respects institutions. If you find an error, outdated detail, unauthorised logo, or inaccurate claim on SARAS, please tell us.</p>
<h3>1. What can be reported</h3>
<ul>
  <li>Outdated fees, seats, programmes, affiliations, addresses, phone numbers, or deadlines.</li>
  <li>Wrong ownership type (public, community, or private) or wrong verification status.</li>
  <li>Unauthorised use of a logo, photograph, examination paper, or copyrighted material.</li>
  <li>Misleading consultancy claims, suspected fake vacancies, or misleading advertisements.</li>
  <li>Requests from an authorised representative to update or remove an organization listing.</li>
</ul>
<h3>2. How to submit a request</h3>
<p>Send a message through our <a href="/contact?subject=Content%20correction">Contact page</a> or email <a href="mailto:hello@saras.edu.np">hello@saras.edu.np</a> with:</p>
<ul>
  <li>The page link or name of the listing, resource, or advertisement.</li>
  <li>The exact detail that is inaccurate or should be removed.</li>
  <li>Supporting official evidence (such as a link to an official notice, website, or letter) where available.</li>
  <li>Your name, role, and contact email so we can follow up.</li>
</ul>
<h3>3. How we handle requests</h3>
<p>We review requests in order, prioritising safety, copyright, misleading advertisements, and active-admission errors. Where a serious error or ownership dispute is raised, we may temporarily mark a listing <em>Pending review</em> or suspend it while checking evidence. Verified changes are recorded in the Super Admin audit log.</p>
`,

  legal_contact_complaints_policy: `
<h2>Contact and Complaints Policy</h2>
${DRAFT_NOTICE}
<p>We welcome questions, feedback, data corrections, and formal complaints from students, parents, institutions, advertisers, and the public.</p>
<h3>1. How to reach SARAS</h3>
<ul>
  <li><strong>Email:</strong> <a href="mailto:hello@saras.edu.np">hello@saras.edu.np</a></li>
  <li><strong>Online form:</strong> <a href="/contact">Contact SARAS</a> (use a clear subject such as &ldquo;Complaint&rdquo;, &ldquo;Correction&rdquo;, &ldquo;Privacy request&rdquo;, or &ldquo;Advertising enquiry&rdquo;).</li>
  <li><strong>Location:</strong> Kathmandu, Nepal.</li>
</ul>
<h3>2. What to include in a complaint</h3>
<p>Please describe what happened, which listing, advertisement, or resource is involved, the date, and any supporting details. Please do not include sensitive identity documents unless specifically requested through a secure channel.</p>
<h3>3. Review and response</h3>
<ul>
  <li>Enquiries and complaints are stored privately in the Super Admin inbox and are never published publicly.</li>
  <li>We aim to review and respond to messages within normal working days. Because SARAS starts as a single-operator platform, response times may be longer during peak admission periods.</li>
  <li>Complaints involving suspected fraud, unlicensed services, expired licences, or misleading claims may result in a listing or advertisement being paused or suspended pending verification.</li>
</ul>
<h3>4. Scope</h3>
<p>SARAS can update or remove content on SARAS. Because SARAS is an independent discovery platform, we cannot adjudicate fee disputes, refund demands, admission decisions, or visa outcomes between you and a third-party school, college, consultancy, or employer. For those matters, contact the relevant organization or competent authority in Nepal directly.</p>
`,

  legal_membership_pricing: `
<h2>Institution Listings &amp; Verification</h2>
<p>Basic organization listings on SARAS are free for schools, colleges, universities, preschools, and approved organizations. If you would like us to add or update your profile, send us your official brochure, verified contact details, programmes, and admission notices through the enquiry form.</p>
<p><strong>Important:</strong> Verification is based strictly on checked official evidence and is never granted automatically by payment or sponsorship. Optional promotional placements are clearly labelled as sponsored and follow our Advertising Policy.</p>
`,

  legal_promote_college_school: `
<h2>Partner With SARAS</h2>
<p>If your school, college, consultancy, or organization wants students and parents to find accurate information about you, send us your official details and supporting documentation for verification review. Optional advertising placements are configured separately, require Super Admin approval, require manual payment confirmation before activation, and are always labelled as sponsored.</p>
`,

  legal_service_pricing: `
<h2>Advertising &amp; Listing Services</h2>
<p>Students and parents use SARAS free of charge, and basic organization listings remain free. Commercial advertising rates are not fixed globally and are configured through the Super Admin package system. Contact us to discuss available placements, dates, and agreed pricing. Payment never buys verification or influences academic suggestions.</p>
`,
};
