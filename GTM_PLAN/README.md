# Depoii GTM Strategy & Outreach Framework

## 1. Core Go-To-Market Thesis
Commercial roofing contractors operating in the $5M–$80M revenue tier face an identical operational bottleneck: **Estimator bandwidth is wasted on manual, delayed intelligence.**

By the time a commercial building permit is filed with the city, or a competitor drives by an industrial park post-storm, the project is already spoken for or in a high-friction bidding war.

Depoii inverts this paradigm by providing:
1. **Pre-Permit Identification:** Correlating municipal construction archives with property tax rolls to identify commercial facilities with 20–35+ year unreplaced flat roofs.
2. **Severe Weather Interception:** Real-time overlay of NOAA severe hail swaths (1.50"–3.00"+ hail) onto large-footprint commercial roofs before insurance claim windows expire.
3. **Unmasked Ownership Intelligence:** Converting masked public county appraisal entities into verified commercial decision-maker contact records.

---

## 2. Cold Outreach Architecture: "Proof Before Pitch"

Standard cold emails that pitch SaaS platforms fail with commercial contractors because contractors receive dozens of automated solicitations daily. 

Our outreach framework succeeds by executing the **"Proof Before Pitch"** discipline:
* **Subject Line Formula:** `[Company Name] territory data — 40+ unmasked commercial roofs`
* **Opening Hook:** Name-checks the contractor's specific regional operating corridor (e.g. North Dallas, Mid-Cities, Fort Worth Industrial, Plano tech corridor).
* **The Sourced Proof (3 Real Facilities):** Instead of talking about the software, we present 3 live commercial assets in their backyard:
  * Exact street address and ZIP code
  * Square footage and building age
  * Municipal permit audit history (e.g., zero reroof permits in 30 years)
  * NOAA hail observation history
* **The "Curiosity Gap" / Frictionless Offer:** We state that full decision-maker contacts and aerial footprints are locked on the public map, but we are holding an exclusive unmasked pilot seat for their estimating department.
* **The Direct Action:** Directs them to [depoii.com](https://depoii.com) to click **"Request Pilot"** and claim their territory.

---

## 3. Deliverability & Sending Playbook

To ensure maximum primary inbox placement from a direct Google Workspace / Gmail account:
1. **Batch Cadence:** Senders must not blast 50+ emails concurrently. We grouped contacts into micro-batches of 5 recipients.
2. **5-Minute Interval Breaks:** A 300-second pause was enforced between batches to mimic human operational velocity and satisfy Google rate-limiting algorithms.
3. **Plain-Text Formatting:** Avoid marketing HTML templates, image trackers, or multiple external links. A clean plain-text message looks like a 1-to-1 operational memo from a founder.
4. **Dual Inboxes (Executive + Secondary):** For critical accounts, targeting both the primary owner and VP of Estimating ensures cross-department discussion.

---

## 4. Master File Directory in `GTM_PLAN/`

- **[DEPOII_ICP_SPECIFICATION.md](file:///d:/Depoii_nextjs/GTM_PLAN/DEPOII_ICP_SPECIFICATION.md):** Detailed ICP quantitative and qualitative criteria, target job sizes, contractor archetypes, and buyer personas.
- **[OUTREACH_CAMPAIGN_LOG.md](file:///d:/Depoii_nextjs/GTM_PLAN/OUTREACH_CAMPAIGN_LOG.md):** Full chronological log of all 45 roofing companies, their complete email bodies, recipient addresses, and delivery statuses.
- **[campaign_outreach_master.json](file:///d:/Depoii_nextjs/GTM_PLAN/campaign_outreach_master.json):** Programmatic JSON database containing metadata, subjects, bodies, recipient lists, and delivery timestamps.
- **[new_10_icp_candidates.json](file:///d:/Depoii_nextjs/GTM_PLAN/new_10_icp_candidates.json):** First expansion batch of 10 qualified commercial roofing companies matching Depoii ICP.
- **[new_20_icp_candidates.json](file:///d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates.json):** Second expansion batch of 20 qualified commercial roofing contractors ($5M–$80M tier).
- **[new_20_icp_candidates_batch2.json](file:///d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates_batch2.json):** Third expansion batch of 20 qualified commercial roofing contractors ($5M–$35M tier, 100% RCAT CRRL licensed).
- **[verified_39_campaign_drafts.json](file:///d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json):** Programmatic dataset containing all 39 verified commercial drafts, decision makers, and parcel proofs.
- **[VERIFIED_39_OUTREACH_DRAFTS.md](file:///d:/Depoii_nextjs/GTM_PLAN/VERIFIED_39_OUTREACH_DRAFTS.md):** Full, readable catalog of all 39 customized outreach emails with the plain `depoii.com` link and opt-out footer.
