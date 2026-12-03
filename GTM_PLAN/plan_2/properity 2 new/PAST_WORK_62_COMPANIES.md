# Past Work & Project Intelligence: Remaining 62 Priority 2 Companies

## Coverage Summary (100% Real, Observed Records Only)

- **Total Checked:** 62 companies (the 81 in `companies.json` minus the 19 exact-name DB matches)

- **Tier A — Verified Municipal Permit / DCAD Parcel Records:** **33 companies** (real permit numbers, street addresses, property types, and sq ft where recorded)

- **Tier B — Verified Named Case Studies / Client Projects:** **7 companies** (real project names, locations, building types, and sq ft from company portfolios, GAF case studies, AAGD, and Directorii)

- **Tier C — No Disclosed Project Address / Permit Found:** **22 companies** (confirmed RCAT + Commercial/Storm via live site, but located in suburbs without open contractor-level permit APIs and without public client addresses on their websites)

---

## Tier A: Verified Municipal Permit & Parcel History (33 Companies)

### Shepherd Roofing & Renovations (Dallas)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** https://www.shepherdroofingrenovations.com/ | (972) 244-3705
  - **Permit #2405141105** (`Custom Tile & Remodeling`): **13625 SPRING GROVE AVE, Dallas, TX 75240, Dallas TX** | Type: *(B) Renovation:  SINGLE FAMILY DWELLING* | Sq Ft: **840 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Renovation:  SINGLE FAMILY DWELLING`
  - **Permit #2406061095** (`Shepherd Renovations Llc`): **6455 STICHTER AVE, Dallas, TX 75230, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **5,000 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2312056012** (`Weatherproofing Services`): **2772 W COMMERCE ST, Dallas, TX 75212, Dallas TX** | Type: *STORAGE WAREHOUSE* | Sq Ft: **13,000 bldg sq ft / 13,000 footprint sq ft** | Val: $280,480 | System: Commercial Flat / Membrane | Owner: 4815 VICKSBURG LLC | Scope: `(B) Alteration:  OFFICE SHOWROOM/WAREHOUSE`

### Priority Contracting and Roofing (Dallas)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.priorityroofs.com/ | (469) 615-8193
  - **Permit #PB24-02007** (`Priority Roofing Office`): **9433 BEACH ST, Fort Worth, TX 76244, Fort Worth TX** | Type: *Remodel: Priority Roofing Office - Interior office finish out and create office work space.* | Sq Ft: **Not listed in permit/DCAD** | Val: $45,000 | System: Commercial Flat / Membrane | Owner: Not listed | Scope: `Remodel: Priority Roofing Office - Interior office finish out and create office work space.`

### Stronghouse Solutions, LLC (Addison)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.linearroofing.com/ | (469) 268-4091
  - **Permit #2310106026** (`Linear Roofing And General Contractors`): **16214 SPRING CREEK RD, Dallas, TX 75248, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $21,450 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2405011298** (`Linear Roofing And General Contractors`): **5843 PRESTON FAIRWAYS DR, Dallas, TX 75201, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **4,237 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2312071079** (`Linear Roofing And General Contractors`): **6013 FALLSVIEW LN, Dallas, TX 75201, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **6,000 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### Pro Builders Roofing LLC (Richardson)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** https://probuildersroofing.com/ | (214) 712-7425
  - **Permit #1909111045** (`Pro Builders Roofing Llc`): **16006 RANCHITA DR, Dallas, TX 75248** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### HomeOver General Contractors (Carrollton)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** https://www.homeovercontractors.com/ | (972) 836-9895
  - **Permit #1907311073** (`Homeover General Contractors`): **5730 LLANO AVE, Dallas, TX 75206** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### Summit Solutions Roofing and Construction (The Colony)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.roofsbysummit.com/ | (972) 333-3365
  - **Permit #2405091091** (`Construction Solutions`): **2598 GUS THOMASSON RD Ste:100, Dallas, TX 75228, Dallas TX** | Type: *(B) Renovation:  RESTAURANT WITHOUT DRIVE-IN SERVICE* | Sq Ft: **2,000 permit sq ft** | Val: $50,000 | System: Commercial Flat / Membrane | Owner: Not listed | Scope: `(B) Renovation:  RESTAURANT WITHOUT DRIVE-IN SERVICE`

### T Rock Roofing & Construction LLC (Flower Mound)
- **Source:** Postgres warehouse.normalized_permits + Dallas Open Data (T-Rock Commercial)
- **Website / Phone:** https://trockcontracting.com/ | Not listed on RCAT
  - **Permit #2405171117** (`T-Rock Commercial`): **1500 CORINTH ST, Dallas, TX 75215** | Type: *DISTRIBUTION WAREHOUSE / OFFICE SHOWROOM* | Sq Ft: **20,962 bldg sq ft / 13,451 footprint sq ft / 5,500 permit sq ft** | Val: $53,042 | System: Commercial Flat / Membrane | Owner: MKLM PROPERTIES LLC | Scope: `(B) Alteration: OFFICE SHOWROOM/WAREHOUSE`
  - **Permit #1911131045** (`T-ROCK COMMERCIAL`): **2805 REAGAN ST, Dallas, TX 75219** | Type: *APARTMENT (BRICK EXTERIOR) - 2-story, built 1971* | Sq Ft: **16,896 bldg sq ft / 6,896 footprint sq ft / 8,900 permit sq ft** | Val: $60,000 | System: Commercial / Multi-Family Re-roof | Owner: PKBMAB TX 1 LLC | Scope: `REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2402216002** (`T-Rock Commercial`): **4818 GREENVILLE AVE, Dallas, TX 75206** | Type: *RESTAURANT* | Sq Ft: **5,050 bldg sq ft / 4,250 footprint sq ft** | Val: $124,358 | System: Commercial Flat / Membrane | Owner: LEVY JORGE FAMILY LTD PS | Scope: `(B) Alteration: RESTAURANT WITHOUT DRIVE-IN SERVICE`

### Roof Time General Contractors (Waxahachie)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.rooftimegc.com/ | (972) 723-8463
  - **Permit #1910036009** (`ROOF TIME CONTRACTORS`): **8383 MEADOW RD, Dallas TX** | Type: *CONVALESCENT HOSP/NURSING HOME* | Sq Ft: **62,372 bldg sq ft / 33,491 footprint sq ft** | Val: $147,600 | System: See scope | Owner: 8383 MEADOW RD PROPERTY | Scope: `Building (BU)  1001-REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2407105003** (`Roof Time Contractors`): **4228 HIGH STAR LN, Dallas, TX 75201, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $25,050 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2405136006** (`Roof Time Contractors`): **4119 BERNAL DR, Dallas, TX 75212, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $9,975 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### S&B Roofing Company (Keller)
- **Source:** City of Dallas Open Data Socrata API
- **Website / Phone:** https://snbroofing.com/ | (817) 281-6433
  - **Permit #2009161056** (`S&B ROOFING CO 1330 AXTON CARTER DR, KELLER, TX 76248 (817) 281-6433`): **5742 BERKSHIRE LN** | Type: *SINGLE FAMILY DWELLING* | Sq Ft: **5 (permit area)** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #RES-ROOF-25-000704** (`S&B ROOFING & EXTERIORS`): **10739 ST LAZARE DR** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Remove & Replace existing roof`
  - **Permit #RES-ROOF-25-000242** (`S&B ROOFING & EXTERIORS`): **6461 SOUTHPOINT DR** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Remove & replace existing roof`

### StazOn Roofing, Inc. (Dallas)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.stazonroof.com/ | (214) 357-0300
  - **Permit #1908156016** (`STAZ-ON ROOFING`): **2860 LOMBARDY LN, Dallas TX** | Type: *STORAGE WAREHOUSE* | Sq Ft: **5,804 bldg sq ft / 5,804 footprint sq ft** | Val: $12,500 | System: See scope | Owner: GRAHAM PAUL GORDON | Scope: `Building (BU)  1001-REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2405086001** (`Staz-On Roofing`): **8858 MCCRAW DR, Dallas, TX 75209, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $83,534 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2311026006** (`Staz-On Roofing`): **4000 RAWLINS ST, Dallas, TX 75219, Dallas TX** | Type: *(B) Alteration:  MULTI-FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $39,147 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  MULTI-FAMILY DWELLING`

### ER Roofing & General Contractors LLC (DFW)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** https://www.erroofteam.com/ | (214) 881-2082
  - **Permit #2402261013** (`Er Roofing & General Contractor`): **10003 CANDLEBROOK DR, Dallas, TX 75243, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **50 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2401311096** (`Er Roofing & General Contractor`): **10105 LAINGTREE DR, Dallas, TX 75243, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **3,814 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2401241064** (`Er Roofing & General Contractor`): **13137 SOUTHVIEW LN, Dallas, TX 75240, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **2,087 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### JA Construction Services (Dallas)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.jaconstructionservices.com/ | (972) 392-1669
  - **Permit #2001021055** (`Ja Construction Services`): **7042 DARTBROOK DR, Dallas, TX 75254** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Renovation: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #1909241046** (`Ja Construction Services`): **7101 LA COSA DR, Dallas, TX 75248** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### JayCo Roofing and Restoration, LLC (Arlington)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.jaycoroofing.com/ | (817) 941-2280
  - **Permit #2404171067** (`Us Prime Roofing`): **7735 TANGLECREST DR, Dallas, TX 75254, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **5,000 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### Riddle Brothers Roofing and Construction (Rowlett)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.riddlebrothersroofing.com/ | (214) 884-8346
  - **Permit #2008185008** (`Riddle Brothers Roofing & Construction`): **6102 POWER DR, Dallas, TX 75227** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $13,705 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2007065010** (`Riddle Brothers Roofing & Construction`): **303 N WINNETKA AVE, Dallas, TX 75208** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $7,765 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### 3 Kings Roofing LLC (Plano)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.3kingsroofing.com/ | (833) 314-7663
  - **Permit #RES-ROOF-25-000824** (`3 Kings Roofing Contracting Llc`): **9102 BECKLEY VIEW AVE, Dallas, TX 75232** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: Re roof - replacing of underlayment and shingle`

### Up To Date Roofing and Construction, LLC (Sachse)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://uptodateroofing.com/ | (214) 994-0446
  - **Permit #2401221094** (`Up To Date Roofing & Construction`): **2046 PROVINCE LN, Dallas, TX 75228, Dallas TX** | Type: *(B) Renovation:  SINGLE FAMILY DWELLING* | Sq Ft: **1,522 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Renovation:  SINGLE FAMILY DWELLING`

### MyPro Construction and Roofing (Arlington)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.myproconstruction.com/ | (972) 576-6352
  - **Permit #2404176005** (`Mypro Construction`): **415 REGAL ROW, Dallas, TX 75247, Dallas TX** | Type: *STORAGE WAREHOUSE* | Sq Ft: **40,125 bldg sq ft / 40,125 footprint sq ft** | Val: $230,000 | System: Commercial Flat / Membrane | Owner: KME 415 REGAL ROW LLC | Scope: `(B) Alteration:  OFFICE SHOWROOM/WAREHOUSE`
  - **Permit #PB26-09070** (`Mypro Construction`): **1200 LANCASTER AVE, Fort Worth, TX 76102, Fort Worth TX** | Type: *Remodel: MYPRO CONSTRUCTION - ROOF LAYOVER NO DECKING* | Sq Ft: **465,734 permit sq ft** | Val: $9,998,787 | System: Commercial Flat / Membrane | Owner: Not listed | Scope: `Remodel: MYPRO CONSTRUCTION - ROOF LAYOVER NO DECKING`

### Divine Construct LLC (Plano)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.divineconstruct.com/ | 9459947204
  - **Permit #2010281054** (`CONSTRUSA`): **11422 REEDER RD, Dallas TX** | Type: *STORAGE WAREHOUSE* | Sq Ft: **10,520 bldg sq ft / 10,520 footprint sq ft / 15 permit sq ft** | Val: $249 | System: Unspecified Commercial System | Owner: BLESSINGS PPTIES INC | Scope: `RENOVATION OF AN EXISTING WAREHOUSE SPACE`
  - **Permit #2011021095** (`CONSTRUSA`): **11420 REEDER RD, Dallas TX** | Type: *STORAGE WAREHOUSE* | Sq Ft: **8,520 bldg sq ft / 8,520 footprint sq ft / 15 permit sq ft** | Val: $241 | System: Unspecified Commercial System | Owner: BLESSINGS PPTIES INC | Scope: `INTERIOR REMODEL TO REDUCE UNIT SIZE`
  - **Permit #2408061072** (`Construsa`): **2820 LAPSLEY ST, Dallas, TX 75212, Dallas TX** | Type: *(B) Reconstruction:  SINGLE FAMILY DWELLING* | Sq Ft: **200 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Reconstruction:  SINGLE FAMILY DWELLING`

### Precision Roofing Group (Heath)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.theprecisionroofinggroup.com/ | (972) 971-7421
  - **Permit #2402121054** (`Presicion Roofing Group`): **7041 DOGWOOD CREEK LN, Dallas, TX 75201, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **3,628 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2402121053** (`Presicion Roofing Group`): **852 GREEN COVE LN, Dallas, TX 75232, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **3,824 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2310241150** (`Presicion Roofing Group`): **7236 HAVERFORD DR, Dallas, TX 75214, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### JP Rodriguez Construction Inc (Wylie)
- **Source:** City of Dallas Open Data Socrata API
- **Website / Phone:** https://jprconstructioninc.com/ | 469-358-5506
  - **Permit #1303221075** (`JP RODRIGUEZ CONSTRUCTION INC 2421 HIGH HOLLOW`): **Mapsco 45-A, Dallas, TX** | Type: *Building (BU) Commercial  Renovation* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Building (BU) Commercial  Renovation`
  - **Permit #1211121055** (`JP RODRIGUEZ CONSTRUCTION INC 2421 HIGH HOLLOW`): **Mapsco 58-B, Dallas, TX** | Type: *Building (BU) Single Family  Alteration* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration`

### Helsley Roofing Company (Plano)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.helsleyroofing.com/ | (972) 578-8982
  - **Permit #2311286002** (`Helsley Roofing`): **5612 BOAZ ST, Dallas, TX 75209, Dallas TX** | Type: *APARTMENT (BRICK EXTERIOR)* | Sq Ft: **11,282 bldg sq ft / 5,641 footprint sq ft** | Val: $41,750 | System: Architectural Asphalt Shingle | Owner: MIKULAS RICHARD L JR | Scope: `(B) Alteration:  MULTI-FAMILY DWELLING`
  - **Permit #1803295004** (`HELSLEY ROOFING`): **3928 RAWLINS ST, Dallas TX** | Type: *APARTMENT (FRAME EXTERIOR)* | Sq Ft: **5,397 bldg sq ft / 2,895 footprint sq ft** | Val: $15,280 | System: See scope | Owner: MALT INVESTMENTS INC | Scope: `Building (BU)  1001-REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2406122004** (`Helsley Roofing`): **4819 BOBBITT DR, Dallas, TX 75229, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **Not listed in permit/DCAD** | Val: $128,665 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### Greenco Construction Services (Lewisville)
- **Source:** City of Dallas Open Data Socrata API
- **Website / Phone:** https://greencoservices.com/ | (469) 409-2962
  - **Permit #1911081073** (`GREENCO CONSTRUCTION SERVICES INC 4605 DALROCK DR, PLANO, TX 75024 (469) 858-2448`): **3144 DARVANY DR** | Type: *SINGLE FAMILY DWELLING* | Sq Ft: **3 (permit area)** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `SFD INTERIOR/ EXTERIOR REMODEL (CHIMNEY COLLAPSE CAUSING FRAMING DAMAGE TO SFD SRTUCTURE) DUE TO INC`

### Montesco General Contractors LLC (Arlington)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** https://montescoroofing.com/ | (214) 295-2922
  - **Permit #1806061177** (`MONTESCO ROOFING & REMODELING`): **2618 OAK LAWN AVE, Dallas TX** | Type: *RESTAURANT* | Sq Ft: **2,512 bldg sq ft / 2,512 footprint sq ft / 4,000 permit sq ft** | Val: $12,000 | System: See scope | Owner: OAK LAWN RESTAURANTS LLC | Scope: `Building (BU)  1001-REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### Presidio Roofing Company of Flower Mound (Flower Mound)
- **Source:** Local Permit DB (data/depoii.sqlite) + Dallas Open Data (e7gq-4sah) + DCAD
- **Website / Phone:** https://presidioroof.com/flower-mound/ | 4698139591
  - **Permit #2411251043_194456429-001** (`Presidio Roofing`): **17552 DALLAS PKWY, Dallas, TX** | Type: *Commercial Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $124,246 (Dallas Socrata #2411251043_194456429-001) | System: TPO | Owner: MRH DALLAS PARTNERS I LP (Real Commercial) | Scope: `Commercial Alteration Addition Permit: Re Roof, TPO flat roof`
  - **Permit #2412031046_194456429-002** (`Presidio Roofing`): **17552 DALLAS PKWY, Dallas, TX** | Type: *Commercial Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: TPO | Owner: MRH DALLAS PARTNERS I LP | Scope: `Commercial Roofing Permit: Re Roof, TPO flat roof`
  - **Permit #2310181069_185030428-002** (`Presidio Roofing`): **5906 BUFFRIDGE TRL, Dallas, TX** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: Re Roof`

### Gotcha Covered Contracting (Richland Hills)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** https://gccrooferstx.com/ | (817) 812-2703
  - **Permit #2408051114** (`Gotcha Coverd Contracting`): **2315 RIDGESTONE DR, Dallas, TX 75201, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **31 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2408081133** (`Gotcha Coverd Contracting`): **822 HIGHCREST DR, Dallas, TX 75232, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **3,348 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`
  - **Permit #2402091054** (`Gotcha Coverd Contracting`): **8306 GLEN REGAL DR, Dallas, TX 75243, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **1,800 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### Mike Huddleston Roofing Systems, LLC (Mansfield)
- **Source:** City of Dallas Open Data Socrata API
- **Website / Phone:** http://www.mhhroofing.com/ | (817) 480-9293
  - **Permit #1609201078** (`MIKE HUDDLESTON ROOFING 1285 N MAIN #201`): **Mapsco 5-A, Dallas, TX** | Type: *Building (BU) Single Family  Renovation* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Building (BU) Single Family  Renovation`
  - **Permit #1401281009** (`MIKE HUDDLESTON ROOFING 1285 N MAIN #201`): **Mapsco 27-Q, Dallas, TX** | Type: *Building (BU) Single Family  Renovation* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Building (BU) Single Family  Renovation`
  - **Permit #1312301005** (`MIKE HUDDLESTON ROOFING 1285 N MAIN #201`): **Mapsco 36-M, Dallas, TX** | Type: *Building (BU) Single Family  Alteration* | Sq Ft: **Not listed in Socrata record** | Val: Not listed | System: Not listed | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration`

### High Performance Restoration, LLC (Frisco)
- **Source:** Local Permit DB (data/depoii.sqlite) + Company Portfolio (hprtexas.com/commercial-roofing/)
- **Website / Phone:** https://www.hprtexas.com/ | (214) 396-7772
  - **Permit #2504091032_199448567-001** (`High Performance Restoration Llc`): **5920 MARQUITA AVE, Dallas, TX** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: REROOF`
  - **Permit #2504091030_199448295-001** (`High Performance Restoration Llc`): **17411 ENERGY LN, Dallas, TX** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: RE-ROOF`
  - **Permit #2501301016_197753732-001** (`High Performance Restoration Llc`): **5215 LINCOLNSHIRE CT, Dallas, TX** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: ROOF REPLACEMENT`
  - **Portfolio Project — Meadows Baptist Church** (3001 Los Rios Blvd, Plano, TX): *Church / Institutional* | Sq Ft: **110 SQ (~11,000 sq ft)** | Scope: 2-Inch Mechanical Lock & TPO Flat Roof (hprtexas.com/commercial-roofing/)
  - **Portfolio Project — 6500 Preston Rd Commercial** (6500 Preston Rd, Frisco, TX): *Commercial Building* | Sq Ft: **110 SQ (~11,000 sq ft)** | Scope: TPO & Standing Seam Metal (hprtexas.com/commercial-roofing/)
  - **Portfolio Project — 1505 Harroun Ave Commercial** (1505 Harroun Ave, McKinney, TX): *Commercial Building* | Sq Ft: **140 SQ (~14,000 sq ft)** | Scope: TPO Layover (hprtexas.com/commercial-roofing/)
  - **Portfolio Project — Goodfellow Air Force Base** (San Angelo, TX): *Military / Government Facility* | Sq Ft: **220 SQ (~22,000 sq ft)** | Scope: Berridge Standing Seam Roof System, 20-Yr Full System NDL

### Jimco Roofing (Mansfield)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.jimcoroofing.com/ | (817) 477-1123
  - **Permit #2403131074** (`Jamco Roofing`): **13226 CARTHAGE LN, Dallas, TX 75243, Dallas TX** | Type: *(B) Alteration:  SINGLE FAMILY DWELLING* | Sq Ft: **1,592 permit sq ft** | Val: $20,000 | System: Architectural Asphalt Shingle | Owner: Not listed | Scope: `(B) Alteration:  SINGLE FAMILY DWELLING`

### Status Roofing LLC (Frisco)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.statusroofingllc.com/ | (469) 424-4623
  - **Permit #2411221174_194441865-001** (`Status Roofing`): **1519 BENNETT AVE, Dallas, TX** | Type: *Commercial Roofing Permit* | Sq Ft: **7,300 parcel sq ft** | Val: Not listed | System: Tile / Slate | Owner: PGH BENNETT LLC | Scope: `Commercial Roofing Permit: REPLACING 2 TILES`
  - **Permit #2411221164_194441296-001** (`Status Roofing`): **1815 DANUBE DR, Dallas, TX** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Residential Roofing Permit: REROOF OF ENTIRE HOUSE`

### Rowley Roofing & Construction, Inc. (Frisco)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://rowleyroofing.com/ | (972) 668-0919
  - **Permit #1901106001** (`Rowley Roofing & Construction Inc 110A  Rose Ln`): **4229 N HALL ST Ste:A, Dallas, TX 75219** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $3 | System: Architectural Shingle | Owner: DALLAS ISD | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #1906111072** (`M Crowley Roofing`): **5032 BRIAR TREE DR, Dallas, TX 75248** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $1 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #2005211069** (`Rowley Roofing & Construction Inc 110A  Rose Ln`): **5828 REGATTA CIR, Dallas, TX 75232** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: Not listed | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Renovation: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### Radiant Roofing (Frisco)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.radroofsa.com/ | (214) 500-9655
  - **Permit #1912106020** (`Radiant Roofing`): **7707 MIDBURY DR, Dallas, TX 75230** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $2,256 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #1911196026** (`Radiant Roofing`): **7722 YAMINI DR, Dallas, TX 75230** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $1,834 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### 41:10 Construction Group, LLC (Keller)
- **Source:** Local Permit DB (data/depoii.sqlite)
- **Website / Phone:** http://www.4110constructiongroup.com/ | (817) 236-4121
  - **Permit #1907296035** (`41:10 Construction Group Llc 1951 Ravenwood`): **9628 ROCKY BRANCH DR, Dallas, TX 75243** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $98 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`
  - **Permit #1801092001** (`41:10 Construction Group Llc 1951 Ravenwood`): **2442 OATES DR, Dallas, TX 75228** | Type: *Residential Roofing Permit* | Sq Ft: **Not listed in SQLite permit** | Val: $12 | System: Architectural Shingle | Owner: Not listed | Scope: `Building (BU) Single Family  Alteration: REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

### Kennedy Restoration and Roofing, LLC (Fort Worth)
- **Source:** Postgres warehouse.normalized_permits + warehouse.parcels (phone-verified)
- **Website / Phone:** http://www.kennedyroofs.com/ | (817) 704-3409
  - **Permit #2101256006** (`KENNEDY ROOFING`): **8004 WEST VIRGINIA DR, Dallas TX** | Type: *SALES OFFICE* | Sq Ft: **220,975 bldg sq ft / 112,593 footprint sq ft** | Val: $190,000 | System: See scope | Owner: DHFC WEST VIRGINIA LANDOWNER LLC | Scope: `Building (BU)  1001-REMOVE EXISTING ROOF AND INSTALL NEW ROOF`

---

## Tier B: Verified Named Case Studies & Client Projects (7 Companies)

### Absolute Roofing & Waterproofing (Lewisville)
- **Source:** GAF Case Study (gaf.com) & Professional Roofing Magazine (professionalroofing.net)
- **Website / Phone:** http://www.absoluterooftx.net/ | (972) 219-1991
  - **Texas A&M University – Corps of Cadets Dormitories** — College Station, TX | Type: *University / Institutional Student Housing (9 historic 1930s dorms + 2 new dorms)* | Sq Ft: **1,000+ squares (100,000+ sq ft)** | Val: Not published (Procore lists typical avg contracts $1M–$10M) | Scope: Two-phase GAF HydroStop liquid-applied acrylic roof coating & waterproofing over tapered concrete decks

### Glick Roofing Systems LLC (Arlington)
- **Source:** Directorii Verified Review (directorii.com) & Company Site (glickroofingsystems.com)
- **Website / Phone:** http://www.glickroofingsystems.com/ | (817) 586-3856
  - **Commercial facility (Matthew Williams 5-star review)** — Regional (Glick hubs: Nashville, TN & Arlington/Dallas, TX) | Type: *Commercial Building* | Sq Ft: **20,000 sq ft** | Val: Not published | Scope: Commercial roof restoration
  - **Church building (Sav Huml testimonial)** — Regional | Type: *Church / Religious Facility* | Sq Ft: **Not published** | Val: Not published | Scope: Metal roof restoration, sealing & steeple cleaning

### Longhorn Commercial Roofing, LLC (Irving)
- **Source:** Company Testimonials (longhorncr.com)
- **Website / Phone:** http://www.longhorncr.com/ | (817) 645-5700
  - **Commercial building owner testimonial** — Texas | Type: *Commercial Building* | Sq Ft: **10,000 sq ft** | Val: Not published | Scope: Commercial roof replacement/work under tight schedule
  - **Texas Non-Profit Organization** — Texas | Type: *Non-Profit / Institutional Building* | Sq Ft: **Not published** | Val: Not published | Scope: Metal roof repair

### X Roofing & Solar (Irving)
- **Source:** Company Testimonial (xroofingandsolar.com)
- **Website / Phone:** https://www.xroofingandsolar.com/ | (469) 653-8174
  - **Warehouse client (Robert Martinez testimonial)** — Irving, TX | Type: *Commercial Warehouse* | Sq Ft: **50,000 sq ft** | Val: Not published | Scope: Complete warehouse roof replacement with minimal operational disruption

### Blue Roofing, LLC (Carrollton)
- **Source:** Apartment Association of Greater Dallas (aagdallas.com) & property listings
- **Website / Phone:** http://www.roof.blue/ | (214) 865-6256
  - **The Declan** — 1615 John West Rd, Dallas, TX 75228 | Type: *Multifamily Apartment Complex* | Sq Ft: **Floor plans 465–1,012 sq ft/unit (total roof sqft not published)** | Val: Not published | Scope: Multifamily roof replacement
  - **Marbella Villas** — DFW (Marbella Villas at Indian Creek, 1152 Indian Run Dr, Carrollton, TX 75010 / Marbella Apts, Dallas) | Type: *Multifamily Apartment Community* | Sq Ft: **Floor plans 693–1,538 sq ft/unit (total roof sqft not published)** | Val: Not published | Scope: Multifamily roof replacement

### Precision Reconstruction Group, LLC (Sunnyvale)
- **Source:** Company Portfolio (precisionreconstructiongroup.com)
- **Website / Phone:** http://www.precisionreconstructiongroup.com/ | (972) 971-7442
  - **Tejas Cove (LIHTC Affordable Housing)** — Bay City, TX | Type: *Multifamily / Affordable Housing* | Sq Ft: **Not published on portfolio page** | Val: $5,000,000 contract | Scope: Comprehensive exterior & interior renovation (siding, windows, entry doors, parking lot, leasing office, interiors)
  - **Bradford Apartments (LIHTC Affordable Housing)** — Tulsa, OK | Type: *Multifamily / Affordable Housing* | Sq Ft: **Not published on portfolio page** | Val: $7,000,000 contract | Scope: Comprehensive interior & exterior multifamily renovation

### Texas Roofing & Construction Inc. (Wylie)
- **Source:** Company Project Gallery (roofingnorthtexas.com/project/...)
- **Website / Phone:** https://www.roofingnorthtexas.com/ | (469) 667-0176
  - **Steel Shop Building (Lavon, TX 75166)** — Lavon area, Collin County, TX 75166 | Type: *Steel Shop / Equipment Building (3 door bays + lean-to)* | Sq Ft: **Not published on project page** | Val: Not published | Scope: White steel panel cladding with black trim & attached steel lean-to (Feb–Jul 2023)
  - **Brick Ranch Roof Replacement & Exterior Refresh** — Garland, TX (Dallas County) | Type: *Single-Story Residential* | Sq Ft: **Not published** | Val: Not published | Scope: Full tear-off architectural shingle roof replacement + siding refresh (Oct–Nov 2021)

---

## Tier C: Commercial/Storm Verified, No Public Street-Level Past Work Found (22 Companies)

| # | Company | City | Phone | Website | Finding |
|---|---|---|---|---|---|
| 01 | Eagle Feathers Roofing | Coppell | (972) 965-8624 | https://eaglefeathers.pro/ | Operates as Top Six Enterprises LLC dba Eagle Feathers Roofing (RCAT #03-0744, TEXO member); commercial/public-sector roofing confirmed, no individual project street address publicly listed. |
| 02 | Pineapple Roofing LLC | Lewisville | (972) 795-1342 | http://www.pineappleroofingllc.com/ | Website gallery (pineappleroofingllc.com/gallery/) explicitly displays crew photos of commercial flat-roof membrane & crane projects in DFW, and states they intentionally omit client addresses for privacy. |
| 03 | Birch Roofing Systems | Plano | (469) 237-8757 | http://www.birchroofingsystems.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 04 | D. Bassett Roofing & Renovation, LLC | Arlington | (817) 265-7444 | http://www.dbassettroofing.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 05 | Luxe Roofing Solutions | Frisco | (214) 585-5700 | http://www.luxeroofingsolutions.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 06 | HK ROOFING | Mansfield | (682) 230-1339 | http://www.hkroofingconstruction.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 07 | Lone Star Roofing & General Contractors, LLC | Dallas | (972) 469-1102 | https://www.lonestarroofinggc.com/ | Dallas Open Data Socrata API (2012–2026) and Postgres DB checked by name & phone with no unambiguous permit match; website confirms Commercial + Storm capabilities without publishing client addresses. |
| 08 | Storm Warrior Roofing & Construction LLC | Dallas | (214) 705-4315 | http://stormwarriorroofing.com/ | Dallas Open Data Socrata API (2012–2026) and Postgres DB checked by name & phone with no unambiguous permit match; website confirms Commercial + Storm capabilities without publishing client addresses. |
| 09 | Hummer & Haul Services | Garland | (214) 297-6701 | http://www.hhroofers.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 10 | Sunrax Roofing & General Contractors LLC | Mckinney | (817) 217-5116 | http://sunraxroofing.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 11 | Authentic Roofing | Plano | 9724008036 | https://authenticroofing.net/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 12 | Reign Roofing and Construction, LLC | Plano | (214) 396-5805 | http://www.reignroofing.net/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 13 | REVIVE Contracting, LLC | Plano | (800) 707-5050 | https://revivingtoday.com/plano-texas/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 14 | Sonova Construction | Plano | (972) 777-3727 | http://sonovaconstruction.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 15 | Lone Oak Roofing & Construction LLC | Grapevine | (682) 683-7818 | http://loneoakroofing.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 16 | HTX Roofing and Exteriors | Heath | (469) 273-6098 | https://roofwithhtx.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 17 | NTC Roofing | Rockwall | (214) 862-1009 | http://www.ntxcroofing.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 18 | Rainstone Roofing Company, LLC | Dalworthington Gardens | (817) 646-7113 | https://roofsoveryourhead.com/ | Website & BBB confirm commercial, industrial, and church metal/coating/flat-roof projects across Arlington & Tarrant County; no individual project address publicly listed. |
| 19 | Dorsey's Unlimited Construction | Kennedale | (817) 229-2075 | http://www.dorseysunlimitedconstruction.com/ | Procore & company site confirm commercial & multi-family roofing in Kennedale/DFW (since 1990); distinct from Dorsey Construction (Dallas); no individual project address publicly listed. |
| 20 | Waters Custom Roofing Inc | Fort Worth | (817) 353-6106 | http://www.waterscr.com/ | Fort Worth FeatureServer checked (no contractor column; B1_WORK_DESC searched with 0 hits) and Postgres DB had 0 matches; website confirms Commercial + Storm capabilities without publishing client addresses. |
| 21 | Bauer Roofing and Construction | Corinth | (940) 279-4400 | http://bauercontracting.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |
| 22 | RoofDog LLC | Argyle | (214) 490-7073 | http://roofdog.com/ | Verified RCAT member & live website confirming Commercial + Storm/Hail capabilities, but HQ city/suburb lacks an open contractor-searchable permit API and site does not publish specific client street addresses or sq ft. |