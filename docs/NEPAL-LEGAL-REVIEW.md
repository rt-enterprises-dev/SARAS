# SARAS — Nepal Legal & Regulatory Review Notes (Phase 2.6)

> **Important disclaimer:** This document is a plain-language engineering and compliance checklist, **not** legal or tax advice. Generated website policies (edited in the admin under Website content, Policies and pages) do **not** guarantee legal compliance. Have a qualified advocate (lawyer) and Chartered Accountant / tax adviser in Nepal review your structure, policies, contracts, and tax filings before collecting commercial revenue or launching publicly.

---

## 1. Applicable Nepal laws & regulatory instruments (reference overview)

| Area | Key Nepal law / regulation | Why it matters to SARAS |
| --- | --- | --- |
| **Constitutional basis** | Constitution of Nepal, 2072 (Articles 17, 19, 28) | Protects freedom of communication/occupation and guarantees the constitutional right to personal privacy. |
| **Personal information & privacy** | Individual Privacy Act, 2075 (2018) & Individual Privacy Regulation, 2077 (2020) | Governs collection, consent, purpose limitation, security, and non-disclosure of personal information (names, emails, phones, education records, letters/enquiries). |
| **Electronic transactions & cyber law** | Electronic Transactions Act, 2063 (2008) *(note: check status of the pending Information Technology and Cyber Security Bill, 2082 tabled in Parliament)* | Covers electronic records, digital fraud, unauthorised access, and online communications. |
| **Advertising** | Advertisement (Regulation) Act, 2076 (2019), Rules 2077 & Amendment Rules 2080 (2023); Advertisement Board | Covers digital/online advertisements broadly, restricts false/misleading advertisements, and sets promotional consent rules (e.g. unsolicited SMS/email). |
| **Consumer protection** | Consumer Protection Act, 2075 (2018) | Prohibits false or misleading advertisements and deceptive trade practices; enforced by the Department of Commerce, Supplies and Consumer Protection. |
| **Study-abroad consultancies** | **Educational Counselling, Language Teaching and Preparatory Classes (Operation and Management) Regulations, 2083** *(gazetted July 2026; repealed the 2073 Directive in August 2026)* | Requires licensing through the federal Ministry of Education (`cims.moest.gov.np`) rather than relying solely on old provincial/local licences or company registration. Affects how SARAS describes and verifies consultancies and ensures SARAS itself does not act as an unlicensed consultancy. |
| **Copyright & academic content** | Copyright Act, 2059 (2002) | Applies to study notes, textbooks, past examination papers, logos, and photographs. |
| **Business registration** | Companies Act, 2063 (2006) *or* Private Firm Registration Act, 2014 (sole proprietorship) *or* Partnership Act, 2020 | Required before operating commercially, issuing invoices, or opening a business bank account (plus applicable ward/municipality business registration). |
| **Taxation (PAN, Income Tax, VAT)** | Income Tax Act, 2058 (2002); Value Added Tax Act, 2052 (1996) & VAT Rules, 2053 (as amended) | PAN is required for commercial operation. Check current VAT threshold for services (reported as **NPR 30 lakh / NPR 3,000,000** rolling 12-month taxable turnover; note that while *education services* are VAT-exempt, *advertising services* are generally taxable — confirm with a Nepal CA!), TDS withholding on advertising payments by institutional clients, and IRD invoicing/e-billing rules. |
| **Defamation, misrepresentation & contracts** | National Civil Code, 2074 & National Penal Code, 2074 | Relevant to unsupported "rankings", negative/false claims about institutions, and advertising insertion-order agreements. |

---

## 2. Confirmed obligations vs. recommended best practices

### A. Confirmed core legal obligations (general statutory principles — verify specifics with counsel)
1. **Do not publish false or misleading advertisements** (Advertisement (Regulation) Act, 2076; Consumer Protection Act, 2075). Reject guaranteed-admission, guaranteed-scholarship, guaranteed-visa, or misleading "Top #1" ads.
2. **Collect personal data with consent and use it only for the stated purpose** (Individual Privacy Act, 2075). Do not sell student enquiries or send unsolicited marketing emails/SMS without prior consent.
3. **Do not provide study-abroad counselling without a Ministry licence** (2083 Regulations). SARAS must remain strictly an information/discovery platform unless separately licensed.
4. **Register a legal business entity and obtain a PAN before invoicing B2B advertisers** (Companies Act / Private Firm Registration Act; Income Tax Act). Issue valid invoices/receipts and comply with applicable TDS/VAT rules.
5. **Respect copyright and trademarks** (Copyright Act, 2059). Publish only original notes, lawfully authorised past papers, and logos/photos with permission or valid royalty-free licences.
6. **Protect collected personal data from unauthorised access or disclosure** (Individual Privacy Act, 2075; Electronic Transactions Act, 2063). Browser `localStorage` is **not** acceptable for storing live student enquiries in production.

### B. Recommended protective practices (implemented in Phases 1–3 or planned)
1. **Remove unsupported ordinal rankings** — use `"Suggested Colleges by Course"` with transparent, explainable criteria instead of `"Top 1, 2, 3"`.
2. **Label sponsored content explicitly** (`Sponsored` badge + `rel="sponsored"`) and publish a dedicated Sponsored Content Disclosure page.
3. **Separate profile completeness from academic quality** — label un-audited scores `"Profile score (not an academic ranking)"`.
4. **Separate consultancy claims from verified facts** — require licence number, issuing authority, validity date, and inspected evidence before showing `"Licence verified"`.
5. **Enforce manual payment verification before activating paid ads** — never treat an uploaded screenshot as confirmed payment.
6. **Publish all 8 legal & trust pages** (drafted in `src/lib/legal-defaults.ts`, editable in Admin → Website content).
7. **Maintain a written advertising insertion order / agreement** with every advertiser containing advertiser indemnity for the accuracy of their ad claims and licence status.
8. **Use a server-side enquiry retention schedule** (e.g. purge or anonymise resolved enquiries after 12–24 months unless required for a dispute).

---

## 3. Matters requiring review by a qualified Nepal lawyer or tax professional

1. **Legal entity choice:** Sole proprietorship (Private Firm) vs. Private Limited company (`Pvt. Ltd.`), plus local municipality/ward registration.
2. **Domain eligibility (`.edu.np` vs `.com.np` vs `.com`):** Current site metadata references `saras.edu.np`. Mercantile's `.np` registry restricts `.edu.np` to registered educational institutions; confirm whether SARAS should launch on `.com.np` (free with Nepali registration) or a `.com` domain.
3. **Status under the 2083 Consultancy Regulations:** Confirm that listing independent consultancies and passing basic contact info does not trigger consultancy licensing obligations. Also verify how to handle consultancies transitioning from provincial licences to `cims.moest.gov.np`.
4. **Advertisement (Regulation) Act 2076 & 2080 Amendment Rules:** Confirm whether any digital-platform registration with the Advertisement Board applies, and confirm rules on ad creatives (including any rules regarding images/models and prohibited claims for educational institutions).
5. **Review & sign-off of all 8 draft policy pages** (`Terms and Conditions`, `Privacy Policy`, `Disclaimer`, `Advertising Policy`, `Sponsored Content Disclosure`, `Listing and Verification Policy`, `Content Correction and Removal Policy`, `Contact and Complaints Policy`).
6. **Minors' data:** Many SEE/+2 users are under 18. Confirm parental-consent wording and age-appropriate notices for enquiry forms under Nepal law.
7. **Taxation of B2B advertising:** Confirm VAT applicability on digital advertising (vs. VAT-exempt education services), current NPR 30 lakh service-turnover threshold, TDS deduction rates when colleges/banks pay SARAS for ads, and IRD-compliant billing/receipt formatting.
8. **Copyright on past examination papers:** Confirm written permission or lawful public-domain/fair-use basis before publishing NEB, TU, KU, IOE, or MEC past papers.
9. **Standard B2B Advertiser Agreement & Refund Terms:** Draft a one-page contract covering ad duration, manual payment confirmation, right to reject/pause misleading ads, exclusive-slot scope, and refund limits.
10. **Status of the IT & Cyber Security Bill, 2082:** Check whether it has been enacted into law and whether any new data-protection or breach-notification duties apply at launch.
