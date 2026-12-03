# Priority 1 Heavyweights: Commercial Outbound Email Strategy & Playbook

This master strategy document establishes the exact outbound philosophy, persona segmentation, data selection rules, and deliverability guardrails applied across the **Priority 1 Heavyweight Commercial Contractors ($35M–$150M+ Revenue)** in Dallas-Fort Worth.

---

## 1. Executive Summary & Core Philosophy

### The "Show, Don't Tell" Product-Led Outbound (PLO) Model
Traditional B2B SaaS outbound fails in commercial roofing because contractors are inundated with generic software pitches ("Schedule a 30-minute demo to see our platform"). Contractors do not want another login, another password, or a sales presentation.

**Our Core Strategic Shift:**
Instead of selling Depoii as a software tool, we deliver Depoii's actual intelligence output directly to their inbox as an active **Commercial Territory Alert Feed**. The recipient experiences the full value and precision of Depoii without creating an account or logging in.

```
                           THE STRATEGIC SHIFT
  Traditional Approach (Fails)              Depoii PLO Approach (Wins)
┌──────────────────────────────┐          ┌──────────────────────────────┐
│ • "Check out our software"   │          │ • "Here is an un-permitted   │
│ • "Book a 30-min Zoom call"  │   VS     │    197k sq ft roof in Uptown │
│ • Login wall / Paywall       │          │ • 100% free open live link   │
│ • Generic pitch / No proof   │          │ • Verified public records    │
└──────────────────────────────┘          └──────────────────────────────┘
```

---

## 2. Key Architectural Decisions

### Decision A: Exclusively Using the Free Zone (Dallas Central / Uptown / CBD)
* **The Problem:** If an outreach email highlights a facility located in a restricted or paid territory, the prospect clicks the link, hits an "Account Locked / Subscribe to Access" paywall, feels misled, and immediately bounces.
* **The Final Decision:** Every email draft highlights real commercial facilities located strictly in the **Dallas Central / Uptown / CBD (`dallas-central-uptown`) free showcase zone**.
* **The Result:** When the recipient clicks the link (`depoii.com/roof-aging`), they are immediately taken to an interactive satellite view where they can examine the exact property, its 30-year permit timeline, and parcel boundary **with zero paywalls and zero credit card requirements**.

### Decision B: Leveraging "Previous Storms & Unresolved Damage" (Evergreen Pipeline)
* **The Problem:** Severe hail events (1.5"+) do not occur every week. Waiting for a live weather event creates months of dead pipeline.
* **The Final Decision:** We target **Unresolved Storm Exposure** from prior DFW severe weather corridors.
* **Why This Works in Commercial:** Commercial property owners, REITs, and facility managers take **6 to 18 months** to navigate insurance adjusters, board approvals, and capital budgets. Many building owners do not even realize their aged single-ply or modified bitumen roof sustained micro-fractures from a previous storm until an inspector points it out.
* Highlighting 25–40 year-old roofs with verified storm exposure and **zero whole-roof permits on municipal record** creates immediate, evergreen commercial opportunities.

### Decision C: The Two Real Depoii Anchor Targets
All outreach across Priority 1 references these verified, public-record targets:
1. **3102 Maple Ave (Uptown / Oak Lawn, 75201)**  
   * **Size:** 197,000 sq ft commercial facility  
   * **Age:** Built 1985 (Last municipal re-roof permit was 1993 — **33-year-old roof system**)  
   * **Signal:** Prior hail corridor exposure, zero whole-center replacement permits.
2. **2600 Stemmons Fwy (Dallas Market Center / CBD Border, 75207)**  
   * **Size:** 130,000 sq ft commercial flex/warehouse asset  
   * **Age:** Built 1984 (**40-year-old assembly** with zero whole-center permits on file).
3. **1834 N Henderson Ave (Knox-Henderson, 75204)**  
   * **Size:** 45,000 sq ft commercial retail/flex center  
   * **Age:** Built 1948 (**31 years** on current membrane; zero permits since 1995).

---

## 3. Persona Categorization & Treatment Matrix

Inside a $35M–$150M+ commercial roofing organization, different roles have radically different KPIs and pain points. Blasting the same email to everyone destroys credibility.

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                          COMMERCIAL CONTRACTOR ORGANIZATIONAL HIERARCHY                 │
└─────────────────────────────────────────────────────────────────────────────────────────┘
                                             │
      ┌───────────────────┬──────────────────┴──────────────────┬──────────────────┐
      ▼                   ▼                                     ▼                  ▼
EXECUTIVE SUITE    COMMERCIAL SALES                       ESTIMATING DESK    OPERATIONS & SERVICE
• CEOs             • VPs of Commercial Sales              • Chief Estimators • Operations Directors
• Presidents       • BDMs & Key Account Reps              • Senior Estimators• Service Managers
• Co-Founders      • Commercial Consultants               • Takeoff Leads    • Superintendents
```

### 1. The Executive Suite (Presidents, CEOs, Co-Founders, Managing Partners)
* **What keeps them awake:** Top-line portfolio volume, beating rival heavyweights (e.g. Flynn, Nations Roof, Tecta America) to major DFW accounts, keeping production crews fully booked months in advance.
* **How to treat them:**
  * Speak in terms of **total market inventory** (e.g. *"370k+ sq ft of un-permitted roof inventory across Dallas Central"*).
  * Never pitch small residential or single-building jobs. Frame the communication as high-level market intelligence.
* **Subject Line Style:** `[company] + dallas central commercial roofs`

### 2. Commercial Sales & Business Development (VPs of Sales, BDMs, Account Managers)
* **What keeps them awake:** Getting past the gatekeepers of commercial property managers, asset managers, and REITs; beating competitors to off-market buildings before a public RFP is issued.
* **How to treat them:**
  * Speak in terms of **unclaimed accounts and direct building owner opportunities**.
  * Emphasize pre-RFP opportunities where the building owner hasn't pulled permits yet.
* **Subject Line Style:** `unclaimed commercial roofs / uptown + market center` or `off-market commercial opportunities / dallas central`

### 3. Commercial Estimating & Pre-Construction (Chief Estimators, Project Estimators, Takeoff Desks)
* **What keeps them awake:** Estimator bandwidth. Estimators waste 50%+ of their working hours doing digital takeoffs on low-probability bids or roofs that aren't actually ready to replace.
* **How to treat them:**
  * Speak in terms of **pre-qualified takeoff inventory**, exact square footage, membrane type, and building age.
  * Offer clean data that plugs directly into their estimating workflow without site guesswork.
* **Subject Line Style:** `commercial takeoff inventory / dallas central` or `takeoff specs / uptown commercial roofs`

### 4. Operations, Maintenance & Service Leadership (Operations Directors, Service Managers)
* **What keeps them awake:** Fleet utilization, job-site access, safety compliance, recurring preventive maintenance contracts, emergency leak dispatch.
* **How to treat them:**
  * Speak in terms of **aging commercial envelopes prime for service/maintenance contracts**, building heights, and physical site boundaries.
* **Subject Line Style:** `aging commercial envelopes / service opportunities` or `commercial operations / central dallas facilities`

---

## 4. Deliverability, Compliance & Safety Architecture

Commercial roofing heavyweights protect their inboxes with enterprise-grade email security (Proofpoint, Microsoft 365 Advanced Threat Protection, Mimecast). Violating deliverability rules leads to instant domain blacklisting.

### Non-Negotiable Outbound Rules
1. **Length Limit:** Strictly under 95 words per email. If an email requires scrolling on mobile, it gets deleted.
2. **One Single Clean Link:** Only include one plain URL (`depoii.com/roof-aging`). Never use tracked redirect links, URL shorteners, or spam anchor text like *"click here"*.
3. **The Polite Opt-Out Line:** Every email concludes with:  
   `reply 'stop' and i won't write again.`
   * **Why this is critical:** When a prospect replies "stop", their mail server registers an **incoming email reply**. To email algorithms (Google Workspace, Outlook), replies signal high domain trust and positive engagement, which keeps your future emails out of the spam box.
4. **No Banned Buzzwords:** Absolutely zero buzzwords: *"revolutionary"*, *"game-changer"*, *"guarantee"*, *"act now"*, *"limited time"*, or *"I hope this email finds you well"*.
5. **No Em or En Dashes:** Use standard hyphens, commas, or colons. Long dashes trigger automated spam-detection scoring.

---

## 5. Multi-Threading & Cadence Strategy

Never email all 5–7 decision-makers at an enterprise contractor on the exact same day. If multiple executives receive the same email simultaneously, they will flag it internally as automated mass marketing.

### Recommended Staggered Outreach Schedule

```
Day 1: Commercial Sales Leader / VP of Estimating
       (Operational leaders review their inboxes early and act on pipeline data)
         │
         ▼ (Wait 2–3 Days)
Day 3: Commercial Estimator / Business Development Manager
       (Front-line reps looking for quick wins and digital takeoff specs)
         │
         ▼ (Wait 3–4 Days)
Day 6: President / CEO
       (Executive top-level touch referencing the earlier team outreach:
       "Reached out to Matt earlier regarding the Central Dallas territory...")
```

---

## 6. Directory of Stored Drafts

Every company folder in [Priority 1 Heavyweights](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights) has its verified email drafts permanently written and accessible in its `employee/employees.csv` file:

1. **Empire Roofing, Inc.:** [01_Empire_Roofing_Inc/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/01_Empire_Roofing_Inc/employee/employees.csv)
2. **KPost Company:** [02_KPost_Company/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/02_KPost_Company/employee/employees.csv)
3. **Lon Smith Roofing:** [03_Lon_Smith_Roofing/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/03_Lon_Smith_Roofing/employee/employees.csv)
4. **Supreme Roofing:** [04_Supreme_Roofing/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/04_Supreme_Roofing/employee/employees.csv)
5. **Chamberlin Roofing & Waterproofing:** [05_Chamberlin_Roofing_Waterproofing/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/05_Chamberlin_Roofing_Waterproofing/employee/employees.csv)
6. **Texas Roof Management:** [06_Texas_Roof_Management/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/06_Texas_Roof_Management/employee/employees.csv)
7. **Parsons Commercial Roofing:** [07_Parsons_Commercial_Roofing/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/07_Parsons_Commercial_Roofing/employee/employees.csv)
8. **Castro Roofing of Texas:** [08_Castro_Roofing_of_Texas/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/08_Castro_Roofing_of_Texas/employee/employees.csv)
9. **Tice Enterprises LTD:** [09_Tice_Enterprises_LTD/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/09_Tice_Enterprises_LTD/employee/employees.csv)
10. **CentiMark Commercial Corporation:** [10_CentiMark_Commercial_Corporation/employee/employees.csv](file:///d:/Depoii_nextjs/GTM_PLAN/plan_2/priority_1_heavyweights/10_CentiMark_Commercial_Corporation/employee/employees.csv)
