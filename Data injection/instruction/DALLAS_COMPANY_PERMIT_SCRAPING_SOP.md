# SOP: Company-Specific Building Permit Scraping & Ingestion in Dallas, TX

This standard operating procedure (SOP) documents the end-to-end process for discovering, extracting, deduplicating, and ingesting building permit history for any contractor or roofing company operating in the City of Dallas from 2013 to present.

---

## 1. Overview & Architectural Flow

Due to historical system migrations in the City of Dallas and specific licensing regulations in the State of Texas, permit data is divided across multiple public record systems:

```mermaid
flowchart TD
    A[Target Company Brand Name] --> B[Phase 1: Legal Entity & Qualifier Resolution]
    B --> C[Phase 2: DallasNow Accela Portal 2020-Present]
    B --> D[Phase 3: City of Dallas OpenData Socrata/POSSE 2013-2020]
    B --> E[Phase 4: Dallas County Mechanics' Liens & GC Awards]
    C --> F[Phase 5: Deduplication & Commercial vs Residential Classification]
    D --> F
    E --> F
    F --> G[Phase 6: Address Normalization & DCAD Parcel Matching]
    G --> H[Phase 7: Ingest into Depoii SQLite Database]
```

---

## Phase 1: Entity Resolution & Qualifier Discovery

> [!IMPORTANT]
> **Texas Roofing Regulation:** Texas does not require a state-level specialty trade license for roofing contractors. Consequently, permits in municipal databases are indexed under:
> 1. The **legal corporate name** (e.g. Inc, LLC),
> 2. The **DBA (Doing Business As)** name,
> 3. The **registered qualifier/principal's individual name**, or
> 4. The company's **primary physical address**.

### Step 1.1: Look up Texas Corporate Registration
1. Search the brand name on the [Texas Comptroller Taxable Entity Search](https://mycpa.cpa.state.tx.us/coa/) or [OpenCorporates Texas](https://opencorporates.com/).
2. Extract:
   - **Legal Corporate Name** (e.g., `MOB HOME SOLUTIONS INC`)
   - **Assumed Names / DBAs** (e.g., `NEW VIEW ROOFING`)
   - **Principal Officers / Directors** (e.g., `Michael O Gibson`)
   - **Registered Office Address** (e.g., `4722 Gaston Ave, Dallas, TX 75246`)

---

## Phase 2: DallasNow (Accela Citizen Access) [2020 – Present]

The City of Dallas migrated active permitting to **Accela Citizen Access (DallasNow)** around 2020.

* **Portal Base URL:** `https://aca-prod.accela.com/dallastx`
* **Building Module URL:** `https://aca-prod.accela.com/dallastx/Cap/CapHome.aspx?module=Building&TabName=Building`

### Step 2.1: Querying the Portal
1. Navigate to the Building Permits Search page.
2. Run separate searches using:
   - **Contractor / Organization Name:** Enter the DBA and the Legal Corporate Name.
   - **Licensed Professional / Contact Name:** Enter `First Name` + `Last Name` of the principal qualifier.
   - **Street Address:** Enter the contractor's headquarter street number and street name (e.g., `4722 Gaston`) to find direct owner/contractor pulls.
3. Click `Search` (`id="ctl00_PlaceHolderMain_btnNewSearch"`).

### Step 2.2: Automated Scraping & Pagination Notes
- **ASP.NET ViewState:** DallasNow uses ASP.NET WebForms. Paginating requires triggering postback links (`__doPostBack('ctl00$PlaceHolderMain$dgvPermitList$gdvPermitList', 'Page$2')`).
- **Required Fields to Capture:**
  - `Permit Number` (e.g., `COM-ROOF-25-000170`, `RES-ROOF-26-001879`)
  - `Record Type` (e.g., `Commercial Roof Permit`, `Residential Roof Permit`)
  - `Project Address`
  - `Issued Date`
  - `Status` (`Finaled`, `Issued`, `Closed`, `Under Review`)
  - `Scope Description` (e.g., tear-off, TPO installation, shingle replacement)

---

## Phase 3: City of Dallas Open Data (Legacy POSSE) [2013 – 2020]

Before 2020, Dallas logged permits into the **POSSE** system. These historical records are archived on the City of Dallas Socrata Open Data Portal.

* **Open Data Portal:** `https://www.dallasopendata.com`

### Key Datasets:
| Dataset Name | Socrata ID | Scope |
| :--- | :---: | :--- |
| **Master Building Permits Archive** | `e7gq-4sah` | 2015 – 2021 historical permits |
| **Active / Legacy Permits** | `fs84-rv8z` | 2013 – 2019 permits |
| **Completed Building Permits** | `rzm4-tcqx` | 2015 – 2020 completed projects |
| **Building Inspection History** | `w2uy-zn9f` | Inspection records and trade milestones |

### Step 3.1: Querying via OData V4 REST API
Query the Socrata OData V4 endpoints directly using URL filters:

```http
GET https://www.dallasopendata.com/api/odata/v4/<dataset-id>?$filter=<FILTER_EXPRESSION>&$format=json
```

**Filter Example:**
```http
https://www.dallasopendata.com/api/odata/v4/e7gq-4sah?$filter=contains(contractor_name, 'NEW VIEW') or contains(contractor_name, 'MOB HOME') or contains(applicant_name, 'GIBSON MICHAEL')&$format=json
```

*Tip:* When calling via Node.js or curl, pass `encodeURIComponent` on the filter query to avoid HTTP 400 Bad Request errors.

---

## Phase 4: Dallas County Clerk Public Records (Mechanic's Liens)

For commercial projects where a general contractor (GC) pulled the master permit and the roofing company acted as a sub-contractor:

* **County Clerk Portal:** [Dallas County Public Search](https://dallas.tx.publicsearch.us/)
* **Target Document Types:**
  - `MECHANIC'S LIEN`
  - `AFFIDAVIT OF LIEN`
  - `NOTICE OF UNPAID BALANCE`
  - `RELEASE OF LIEN`
* **Search Strategy:**
  - Search company legal and DBA names in **Grantor** (lien claimant).
  - Search owner/qualifier name in **Grantor**.
  - Any hit reveals the physical commercial project address, general contractor, and legal property owner.

---

## Phase 5: Normalization, Deduplication & Classification

### Step 5.1: Deduplication
Merge records across DallasNow and Socrata OpenData using a composite unique key:
`permitNumber` or `(issuedDate + normalizedAddress)`.

### Step 5.2: Commercial vs. Residential Classification
Classify every permit based on permit type prefix and work description:

- **Commercial / Multi-Family:**
  - Permit prefix: `COM-`
  - Membrane keywords: `TPO`, `EPDM`, `Modified Bitumen`, `Built-Up`, `BUR`, `PVC`, `Torch-Down`, `Commercial Low-Slope`, `Multi-Family`.
- **Residential:**
  - Permit prefix: `RES-`
  - Membrane keywords: `Architectural Shingle`, `Composition Shingle`, `Natural Slate`, `Clay Tile`, `Metal Standing Seam`.
- **Accessory:**
  - Keywords: `Fence`, `Carport`, `Storage Shed`.

---

## Phase 6: Matching to Depoii `parcels` Table

To link permits to specific real estate parcels in the Depoii SQLite database (`data/depoii.sqlite`):

### Address Normalization Rule:
1. Strip unit numbers, apartments, and suites (`APT`, `STE`, `UNIT`, `#`).
2. Remove standard directional prefixes (`N`, `S`, `E`, `W`, `NORTH`, `SOUTH`, `EAST`, `WEST`).
3. Standardize road suffixes (`AVE`, `ST`, `DR`, `RD`, `BLVD`, `PKWY`, `LN`, `CIR`, `CT`, `EXPY`).
4. Perform an exact street number match (`${streetNumber} %`) against `parcels.address`, combined with matching the primary street word.

---

## Phase 7: Depoii Database Ingestion Schema

Insert or update records into the `permits` and `permit_contacts` tables:

### 1. `permits` Table
```sql
INSERT OR REPLACE INTO permits (
  permit_no,
  kind,
  address,
  city,
  contractor_name,
  contractor_state,
  issued,
  valuation,
  scope,
  membrane,
  lat,
  lng,
  parcel_ids,
  record_url,
  portal,
  updated_at
) VALUES (
  ?, ?, ?, 'Dallas', '<Contractor Name>', 'TX', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
);
```

### 2. `permit_contacts` Table
```sql
INSERT OR REPLACE INTO permit_contacts (
  id,
  permit_no,
  role,
  name,
  company,
  phone,
  phone_formatted,
  email,
  email_type,
  deliverability,
  source,
  created_at
) VALUES (
  ?, ?, 'Contractor', '<Qualifier Name>', '<Company Legal / DBA>',
  '<Phone>', '<Formatted Phone>', '<Email>', 'work', 'valid', 'DallasNow Accela / City of Dallas', ?
);
```

---

## Reusable Reference Script

To execute this scraping and injection pipeline for a new company, use the reference scripts located in:
- `scratch/inject_permits_depoii.js`
- `scratch/reinject_permits_accurate.js`
- `scratch/inject_permit_contacts.js`

