# Texas Public Information Act (TPIA § 552) Formal Public Records Requests
## Municipal Commercial Building Permit Datasets (2013 – 2026)

**Purpose:** Comprehensive acquisition of 100% legal, certified public records for commercial building and reroofing permits for Depoii's commercial building intelligence warehouse.  
**Governing Law:** Texas Government Code Chapter 552 (Texas Public Information Act)  
**Electronic Delivery Requirement:** Texas Government Code § 552.228(b)  
**Standard Cost:** \$0.00 (Email / Electronic Transmission under 1 TAC § 70.3)

---

## 1. Request to City of Garland, Texas

**To:**  
City of Garland – Office of the City Secretary / Public Information Officer  
Building Inspection Department  
200 N. Fifth Street, Garland, TX 75040  
**Email:** `citysecretary@garlandtx.gov`, `buildinginspections@garlandtx.gov`  
**Online Portal:** Garland Open Records Portal (GovQA / JustFOIA)

**Subject:** Texas Public Information Act Request: Commercial Building & Roofing Permits (2013–Present)

```text
Dear Public Information Officer:

Pursuant to the Texas Public Information Act, Texas Government Code Chapter 552 (Tex. Gov't Code § 552.001 et seq.), I hereby request electronic access to and copies of the following public records maintained by the City of Garland:

RECORDS REQUESTED:
A complete database export or tabular dataset of all commercial building permits, roofing/re-roofing permits, commercial alterations, and certificates of occupancy issued by the City of Garland Building Inspection Department from January 1, 2013, through the date this request is processed.

Specifically, please include the following fields if maintained within your database (Accela / Salesforce / Permitting System):
1. Permit / Application Number
2. Issue Date / Application Date
3. Permit Type and Subtype (e.g., Commercial Building, Commercial Roofing, Alteration, Shell)
4. Scope of Work / Project Description
5. Project Street Address, Suite/Unit Number, and ZIP Code
6. Dallas County Appraisal District (DCAD) Parcel Account Number or Legal Description
7. Declared Job Valuation / Construction Value ($)
8. Current Permit Status (e.g., Issued, Finaled, Completed, Closed, Expired)
9. Completion / Final Inspection Date
10. Contractor / Company Name, Business Address, and Contact / License Number

ELECTRONIC FORMAT REQUIREMENT:
Under Texas Government Code § 552.228(b), if public information exists in an electronic or computer-readable format, the governmental body is required to provide the information in that electronic format. Please provide these records electronically via email attachment or secure digital download link in CSV, Excel (.xlsx), or SQL/JSON format.

FEE LIMIT & WAIVER:
Under 1 Texas Administrative Code § 70.3, charges for electronic data delivery via email are $0.00. If the City estimates that responding to this request will require programming or personnel charges exceeding $40.00, please provide an itemized written estimate of charges in advance pursuant to Texas Government Code § 552.2615.

TIMEFRAME:
Pursuant to Texas Government Code § 552.221, governmental bodies must produce requested information promptly. If the information cannot be produced within 10 business days from the date of receipt, please notify me in writing specifying the date and hour the records will be available.

Thank you for your assistance.

Sincerely,

Depoii Data Intelligence Team
support@depoii.com
```

---

## 2. Request to City of Richardson, Texas

**To:**  
City of Richardson – City Secretary's Office  
Building Inspection Department  
411 W. Arapaho Road, Suite 101, Richardson, TX 75080  
**Email:** `citysecretary@cor.gov`, `permits@cor.gov`  
**Phone:** 972-744-4180

**Subject:** Texas Public Information Act Request: Commercial Building & Roofing Permits (2013–Present)

```text
Dear Public Information Officer:

Pursuant to the Texas Public Information Act, Texas Government Code Chapter 552, I respectfully request an electronic export of the following public records from the City of Richardson Building Inspection Department:

RECORDS REQUESTED:
An electronic database export of all commercial permits issued from January 1, 2013, to the present date, including but not limited to:
- Commercial Building Permits (New, Addition, Remodel)
- Commercial Roofing and Re-Roofing Permits
- Certificates of Occupancy

DESIRED DATA FIELDS:
1. Permit Number / Application ID
2. Issue Date and Application Date
3. Permit Classification / Work Type
4. Detailed Description of Work
5. Job Site Address and ZIP Code
6. Parcel Account Number (DCAD or Collin CAD)
7. Estimated Valuation / Job Value
8. Permit Status (Issued, Finaled, Expired, etc.)
9. Final Inspection Date
10. Primary Contractor Name and Contact Information

FORMAT & DELIVERY:
Pursuant to Tex. Gov't Code § 552.228(b), please deliver the records in an electronic spreadsheet or delimited format (CSV, Excel, or TSV) via email.

FEE THRESHOLD:
If total costs are estimated to exceed $40.00, please provide an itemized cost estimate prior to fulfilling the request pursuant to Tex. Gov't Code § 552.2615.

Sincerely,

Depoii Data Intelligence Team
support@depoii.com
```

---

## 3. Request to City of Farmers Branch, Texas

**To:**  
City of Farmers Branch – City Secretary / Public Information Officer  
Building and Inspection Department  
13000 William Dodson Pkwy, Farmers Branch, TX 75234  
**Email:** `citysecretary@farmersbranchtx.gov`, `building@farmersbranchtx.gov`  
**Phone:** 972-919-2549

**Subject:** Texas Public Information Act Request: Commercial Building & Roofing Permits (2013–Present)

```text
Dear Public Information Officer:

Under the Texas Public Information Act (Tex. Gov't Code § 552.001 et seq.), I am requesting electronic copies of the following public records:

RECORDS REQUESTED:
All commercial building and roofing permit records issued by the City of Farmers Branch from January 1, 2013, to the date of fulfillment.

DATA FIELDS:
1. Permit Number & Issue Date
2. Type of Permit / Subtype
3. Project Description / Scope of Work
4. Site Address & ZIP Code
5. DCAD Parcel Account ID
6. Valuation ($)
7. Status & Final Date
8. Contractor Business Name & Details

FORMAT:
Please provide this data in an electronic format (CSV or Excel) via email in accordance with Tex. Gov't Code § 552.228(b). If costs exceed $40.00, please notify me in advance.

Sincerely,

Depoii Data Intelligence Team
support@depoii.com
```

---

## 4. Ingestion Automation Upon Receipt

When any municipality provides its TPIA export file:
1. Place the CSV or Excel file in `d:\Depoii_nextjs\data\suburban_tpia_exports\`.
2. Run Depoii's standardized ingestion and linking engine:
   ```bash
   node scripts/harvest_and_link_dallas_permits.mjs --file data/suburban_tpia_exports/garland_permits_2013_2026.csv
   ```
3. The deterministic normalizer joins the records to `warehouse.parcels` via DCAD parcel ID or normalized address, immediately updating `roof_age_basis = 'PERMIT'` and populating `warehouse.normalized_permits`.

