# SARAS — Audit of the 91 Starter Organization Records (Phase 2.1)

**Date:** December 2026  
**Source checked:** `src/db/catalog-seed.ts` (merged into `src/lib/admin-seed.ts`)  
**Total organization records:** **91** (42 colleges incl. 1 dual-level college/school + 24 schools/preschools + 15 universities + 10 consultancies)  
**Preview job listings (separate):** **9** (all labelled `Preview:` / sample — not live vacancies)

> **Non-overwrite rule followed:** No existing organization records were deleted or silently overwritten. All 91 records currently carry verification status **`Unverified`** (and `isVerified = false`). None are claimed to be verified, and none have invented fees, phone numbers, emails, rankings, academic scores, or licence numbers.

---

## 1. Summary by verification status

| Category | Count | Verified | Unverified | Pending review | Rejected | Sample / demo | Suspended |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Colleges (1 is College + School) | 42 | 0 | 42 | 0 | 0 | 0 | 0 |
| Schools & preschools (school-only) | 24 | 0 | 24 | 0 | 0 | 0 | 0 |
| Universities | 15 | 0 | 15 | 0 | 0 | 0 | 0 |
| Study-abroad consultancies | 10 | 0 | 10 | 0 | 0 | 0 | 0 |
| **Total organizations** | **91** | **0** | **91** | **0** | **0** | **0** | **0** |
| Job vacancies (separate table) | 9 | 0 | 0 | 0 | 0 | **9** (preview) | 0 |

---

## 2. Priority factual discrepancies flagged for Super Admin review

During inspection of `src/db/catalog-seed.ts`, several starter fields appeared to have **inaccurate or unconfirmed classifications/affiliations** imported from generic web summaries. Because this task forbids silently overwriting existing records, they are listed here so the Super Admin can verify each one against the institution's official website or letter and edit it in **Admin → Organizations**:

1. **Kathmandu Medical College** (id `19`) — currently linked to `Tribhuvan University (TU)` (`universityId: 1`). Verify official affiliation (commonly **Kathmandu University**).
2. **Thames International College** (id `13`) — currently linked to `Purbanchal University (PU)` (`universityId: 3`) with `BBA, BHM, BIT`. Verify official affiliation and programme list directly on `thamescollege.edu.np` (historically TU-affiliated management/IT/social sciences).
3. **King's College** (id `14`) — currently linked to `Purbanchal University (PU)` (`universityId: 3`). Verify official affiliation directly on the college's website (foreign-university partner, e.g. Westcliff University).
4. **Gandaki College of Engineering and Science** (id `26`) — currently lists `BE Civil, BE Computer, BBA, BHM` under Pokhara University. Verify exact approved engineering programmes (e.g. BE Software / BE Computer) and non-profit public-trust status.
5. **Budhanilkantha School** (id `55`) — currently marked `Private`. Verify ownership classification (**Public / National school** under Ministry of Education).
6. **Kalika Manavgyan Secondary School** (id `63`) — currently marked `Private`. Verify ownership classification (**Public / Community school** in Butwal).
7. **SOS Hermann Gmeiner School, Sanothimi** (id `59`) — currently marked `Private`. Confirm non-profit / trust classification.
8. **Kathmandu University constituent schools** (ids `2`, `17`, `18`: School of Engineering, School of Management, School of Medical Sciences) — marked `Private` while parent `Kathmandu University (KU)` is marked `Public`. Confirm consistent autonomous non-profit/public classification.
9. **St. Xavier's College** (id `5`) — dual-level (`College` + `School`). Fixed a bug in `syncPublicStore()` where the `School` level was being dropped during sync; both levels are now preserved. Still needs direct verification of programmes, streams, and contact details.
10. **Foreign-affiliated colleges** (ids `27`, `36`, `37`, `38`, `39`: Informatics College Pokhara, The British College, Islington College, Softwarica College, GATE) — currently have `universityId: 0` (no foreign university row linked yet) and generic degree short names (`BIT`, `BBA`, `BHM`, `MBA`). Verify exact UK/Swiss awarding universities, MoEST approval, and honours degree titles.
11. **All 10 consultancies** — especially **Education First Consultancy** (id `10`) and **AIP Education** (id `8`) — must be verified as real, currently licensed Nepali entities via the Ministry of Education portal (`cims.moest.gov.np`) under the **2083 Regulations**. Do **not** assume any starter consultancy is currently licensed. If any cannot be confirmed or was used only as a generic name, change its status to **`Sample / demonstration`** or **`Unverified` / `Draft`**. Also fixed a bug where `syncPublicStore()` was wiping consultancy `destination` to `null`.
12. **Early childhood preschools** (ids `64`, `65`, `66`: EuroKids Preschool, Kidzee Preschool, Montessori Kinderworld) — verify exact branch address, ward/municipality, and operating status (franchise names operate multiple branches across Kathmandu/Lalitpur).
13. **9 preview job listings** (`preview-*`) — all are demonstration records (`SARAS sample listing — not a live vacancy`). Quick-apply submission is now **disabled** on preview jobs so no student submits personal details to a sample listing. Archive or remove them once employer-confirmed vacancies exist.

---

## 3. Complete verification checklist (all 91 records)

### Colleges (42)
1. Institute of Engineering, Pulchowk Campus — Lalitpur — `Unverified`
2. Kathmandu University School of Engineering — Kavrepalanchok — `Unverified` *(check ownership)*
3. Patan Multiple Campus — Lalitpur — `Unverified`
4. Amrit Science Campus — Kathmandu — `Unverified`
5. St. Xavier's College — Kathmandu (College + School) — `Unverified`
6. Deerwalk Institute of Technology — Kathmandu — `Unverified`
7. Prime College — Kathmandu — `Unverified`
8. Orchid International College — Kathmandu — `Unverified`
9. Texas International College — Kathmandu — `Unverified`
10. GoldenGate International College — Kathmandu — `Unverified`
11. Ace Institute of Management — Kathmandu — `Unverified`
12. Uniglobe College — Kathmandu — `Unverified`
13. Thames International College — Kathmandu — `Unverified` *(check affiliation & courses)*
14. King's College — Kathmandu — `Unverified` *(check affiliation)*
15. Kathmandu Model College — Kathmandu — `Unverified`
16. Nepal College of Information Technology — Lalitpur — `Unverified`
17. Kathmandu University School of Management — Lalitpur — `Unverified` *(check ownership)*
18. Kathmandu University School of Medical Sciences — Kavrepalanchok — `Unverified` *(check ownership)*
19. Kathmandu Medical College — Kathmandu — `Unverified` *(check affiliation)*
20. Nepal Medical College — Kathmandu — `Unverified`
21. Chitwan Medical College — Chitwan — `Unverified`
22. Bhaktapur Multiple Campus — Bhaktapur — `Unverified`
23. Padma Kanya Multiple Campus — Kathmandu — `Unverified`
24. Prithvi Narayan Campus — Kaski — `Unverified`
25. Pokhara Engineering College — Kaski — `Unverified`
26. Gandaki College of Engineering and Science — Kaski — `Unverified` *(check courses & ownership)*
27. Informatics College Pokhara — Kaski — `Unverified` *(foreign partner link needed)*
28. Butwal Multiple Campus — Rupandehi — `Unverified`
29. Bhairahawa Multiple Campus — Rupandehi — `Unverified`
30. Lumbini ICT College — Nawalpur — `Unverified`
31. Indreni College — Chitwan — `Unverified`
32. Mahendra Morang Adarsha Multiple Campus — Morang — `Unverified`
33. Mahendra Multiple Campus, Nepalgunj — Banke — `Unverified`
34. Central Campus of Technology, Dharan — Sunsari — `Unverified`
35. Nepalgunj Medical College — Banke — `Unverified`
36. The British College — Kathmandu — `Unverified` *(foreign partner link needed)*
37. Islington College — Kathmandu — `Unverified` *(foreign partner link needed)*
38. Softwarica College of IT and E-Commerce — Kathmandu — `Unverified` *(foreign partner link needed)*
39. Global Academy of Tourism and Hospitality Education — Kathmandu — `Unverified` *(foreign partner link needed)*
40. Nepal Law Campus — Kathmandu — `Unverified`
41. Central Department of Education, Tribhuvan University — Kathmandu — `Unverified`
42. Agriculture and Forestry University, Rampur Campus — Chitwan — `Unverified`

### Schools & Preschools — school-only (24)
43. Prasadi Academy — Lalitpur — `Unverified`
44. Kathmandu Model Secondary School — Kathmandu — `Unverified`
45. Trinity International Secondary School — Kathmandu — `Unverified`
46. Pinnacle Academy Secondary School — Lalitpur — `Unverified`
47. Omega Secondary School — Lalitpur — `Unverified`
48. United Academy Secondary School — Lalitpur — `Unverified`
49. Bluebird Secondary School — Lalitpur — `Unverified`
50. Xavier International School — Kathmandu — `Unverified`
51. Global School of Science — Kathmandu — `Unverified`
52. Reliance International Academy — Kathmandu — `Unverified`
53. Uniglobe Secondary School — Kathmandu — `Unverified`
54. Manaslu World School — Kathmandu — `Unverified`
55. Budhanilkantha School — Kathmandu — `Unverified` *(check Public ownership)*
56. St. Mary's School — Lalitpur — `Unverified`
57. Little Angels' School — Lalitpur — `Unverified`
58. DAV Sushil Kedia Vishwa Bharati School — Lalitpur — `Unverified`
59. SOS Hermann Gmeiner School, Sanothimi — Bhaktapur — `Unverified` *(check non-profit/trust)*
60. Prativa Secondary School — Kaski — `Unverified`
61. Motherland Secondary School — Kaski — `Unverified`
62. Tilottama Secondary School — Rupandehi — `Unverified`
63. Kalika Manavgyan Secondary School — Rupandehi — `Unverified` *(check Community/Public ownership)*
64. EuroKids Preschool — Kathmandu — `Unverified` *(verify exact branch)*
65. Kidzee Preschool — Lalitpur — `Unverified` *(verify exact branch)*
66. Montessori Kinderworld — Kathmandu — `Unverified` *(verify exact branch)*

### Universities (15)
67. Tribhuvan University (TU) — Kirtipur — `Unverified`
68. Kathmandu University (KU) — Dhulikhel — `Unverified`
69. Purbanchal University (PU) — Sundar Haraicha — `Unverified`
70. Pokhara University (PoU) — Pokhara — `Unverified`
71. Nepal Sanskrit University (NSU) — Beljhundi — `Unverified`
72. Lumbini Buddhist University (LBU) — Lumbini — `Unverified`
73. Agriculture and Forestry University (AFU) — Rampur — `Unverified`
74. Far Western University (FWU) — Bhimdatta — `Unverified`
75. Mid-West University (MU) — Birendranagar — `Unverified`
76. Nepal Open University (NOU) — Lalitpur — `Unverified`
77. Rajarshi Janak University (RJU) — Janakpur — `Unverified`
78. Gandaki University — Pokhara — `Unverified`
79. Manmohan Technical University — Budhiganga — `Unverified`
80. Madhesh Agricultural University — Rajbiraj — `Unverified`
81. Lumbini Technological University — Khajura — `Unverified`

### Study-Abroad Consultancies (10)
82. IDP Education Nepal — Kathmandu — `Unverified` *(licence not verified)*
83. Alfa Beta — Kathmandu — `Unverified` *(licence not verified)*
84. Global Reach Nepal — Kathmandu — `Unverified` *(licence not verified)*
85. Pac Asia Services Nepal — Kathmandu — `Unverified` *(licence not verified)*
86. AECC Nepal — Kathmandu — `Unverified` *(licence not verified)*
87. KIEC — Kathmandu — `Unverified` *(licence not verified)*
88. The Next Education Consultancy — Kathmandu — `Unverified` *(licence not verified)*
89. AIP Education — Kathmandu — `Unverified` *(verify entity & licence)*
90. VIEC Nepal — Kathmandu — `Unverified` *(verify entity & licence)*
91. Education First Consultancy — Kathmandu — `Unverified` *(verify entity & licence)*
