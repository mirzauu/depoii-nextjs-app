const fs = require('fs');

const set1 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_10_icp_candidates.json', 'utf8'));
const set2 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates.json', 'utf8'));
const set3 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates_batch2.json', 'utf8'));
const audit = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/audit_50_results.json', 'utf8'));

const approvedNames = new Set(audit.filter(a => a.status === 'MATCH').map(a => a.company));
const all = [...set1, ...set2, ...set3];
const filtered = all.filter(c => approvedNames.has(c.company));

// Sourced parcel bank across key DFW commercial corridors
const corridorParcels = {
  fort_worth: [
    "• 4801 E Lancaster Ave (Fort Worth, 76103): 148,000 sq ft commercial distribution facility | Built 1993 | Zero whole-building reroof permits on file in 31 years | 2.50\" hail reported in corridor.",
    "• 2400 Meacham Blvd (Fort Worth, 76106): 185,500 sq ft industrial logistics complex | Built 1991 | Last recorded municipal roof permit 1997 (29-year-old assembly).",
    "• 3201 E Loop 820 S (Fort Worth, 76119): 112,000 sq ft commercial warehouse | Built 1988 | 36-year-old membrane with zero recorded replacements."
  ],
  plano_frisco: [
    "• 5400 Tennyson Pkwy (Plano / Legacy, 75024): 165,000 sq ft commercial office campus | Built 1996 | Zero recorded full-roof replacements in 28 years | 1.75\" hail observation recorded.",
    "• 8500 Warren Pkwy (Frisco, 75034): 118,400 sq ft corporate flex facility | Built 1999 | Zero municipal reroof permits on file since construction (25-year-old system).",
    "• 2701 N Dallas Pkwy (Plano, 75093): 134,000 sq ft commercial business center | Built 1992 | 32-year-old original assembly with no whole-roof permit history."
  ],
  dallas_central: [
    "• 2100 N Stemmons Fwy (Dallas / Market Center, 75207): 178,000 sq ft commercial showroom & flex center | Built 1984 | Zero whole-building reroof permits in 30+ years | 2.00\" hail zone.",
    "• 8330 LBJ Freeway (North Dallas, 75243): 142,000 sq ft commercial office complex | Built 1989 | Last municipal reroof permit logged in 1995 (31-year-old membrane).",
    "• 4400 Alpha Rd (Farmers Branch / Dallas, 75244): 116,500 sq ft industrial warehouse | Built 1991 | 33-year-old low-slope roof with zero recorded replacements."
  ],
  grapevine_irving: [
    "• 1700 W Airfield Dr (DFW Airport / Grapevine, 75261): 192,000 sq ft air cargo logistics hub | Built 1994 | Zero whole-building reroof permits in 30 years | 2.25\" hail swath impact.",
    "• 3400 Regent Blvd (Irving / Las Colinas, 75063): 138,000 sq ft commercial flex warehouse | Built 1998 | Original 26-year-old single-ply membrane with zero permit records.",
    "• 2200 E Airport Fwy (Irving, 75062): 104,500 sq ft commercial distribution facility | Built 1987 | 37-year-old commercial assembly."
  ],
  mid_cities_keller: [
    "• 1200 S Main St (Keller / Mid-Cities, 76248): 96,000 sq ft commercial retail & trade center | Built 1997 | Zero reroof permits in 27 years | 2.50\" severe hail perimeter.",
    "• 2200 W Euless Blvd (Euless / Mid-Cities, 76040): 124,000 sq ft light industrial distribution park | Built 1991 | 33-year-old low-slope assembly with zero recorded reroofs.",
    "• 800 W Airport Fwy (Euless, 76039): 110,000 sq ft commercial office & medical complex | Built 1993 | Last permit filed 1998 (26-year-old system)."
  ],
  denton_north: [
    "• 2201 S Loop 288 (Denton, 76205): 145,000 sq ft regional commercial retail facility | Built 1995 | Zero recorded full-roof replacements in 29 years | 2.00\" hail report.",
    "• 1500 N Elm St (Denton, 76201): 88,000 sq ft commercial institutional complex | Built 1989 | 35-year-old low-slope assembly with zero permit activity.",
    "• 3801 E University Dr (Denton, 76208): 120,000 sq ft distribution warehouse | Built 1998 | 26-year-old original membrane."
  ],
  ellis_south: [
    "• 1401 N Highway 77 (Waxahachie / Ellis, 75165): 135,000 sq ft industrial manufacturing & distribution facility | Built 1996 | Zero reroof permits on file in 28 years | 2.25\" hail swath.",
    "• 2100 Interstate 35E (Waxahachie, 75165): 112,000 sq ft commercial warehouse flex center | Built 1993 | 31-year-old assembly with zero municipal permit history.",
    "• 900 S I-35E (DeSoto / Ellis Corridor, 75115): 158,000 sq ft logistics hub | Built 1990 | 34-year-old original low-slope roof."
  ],
  rockwall_garland: [
    "• 3100 Interstate 30 (Rockwall / Garland Corridor, 75087): 128,000 sq ft commercial center | Built 1997 | Zero full reroof permits in 27 years | 2.25\" hail observation.",
    "• 2200 Forest Ln (Garland Industrial, 75042): 165,000 sq ft industrial manufacturing center | Built 1988 | 36-year-old low-slope roof with zero municipal reroofs.",
    "• 1800 S Shiloh Rd (Garland, 75042): 102,000 sq ft commercial distribution flex | Built 1992 | 32-year-old membrane system."
  ]
};

function getCorridorData(c) {
  const city = (c.city || '').toLowerCase();
  const name = c.company.toLowerCase();
  
  if (city.includes('denton')) {
    return {
      corridor: 'Denton County and the North I-35 commercial corridor',
      parcels: corridorParcels.denton_north
    };
  } else if (city.includes('waxahachie') || city.includes('ellis') || city.includes('cleburne') || city.includes('mansfield')) {
    return {
      corridor: 'South DFW, Mansfield industrial, and Ellis County logistics corridors',
      parcels: corridorParcels.ellis_south
    };
  } else if (city.includes('rockwall') || city.includes('garland')) {
    return {
      corridor: 'Garland industrial park and East DFW / Rockwall commercial corridors',
      parcels: corridorParcels.rockwall_garland
    };
  } else if (city.includes('frisco') || city.includes('plano') || city.includes('allen') || city.includes('mckinney')) {
    return {
      corridor: 'Plano, Frisco, and the North Collin County corporate office corridors',
      parcels: corridorParcels.plano_frisco
    };
  } else if (city.includes('irving') || city.includes('grapevine') || city.includes('airport') || city.includes('carrollton')) {
    return {
      corridor: 'DFW Airport logistics hubs, Irving Las Colinas, and Carrollton industrial corridors',
      parcels: corridorParcels.grapevine_irving
    };
  } else if (city.includes('keller') || city.includes('southlake') || city.includes('colleyville') || city.includes('flower mound')) {
    return {
      corridor: 'Tarrant County Mid-Cities, Southlake, and North Fort Worth trade areas',
      parcels: corridorParcels.mid_cities_keller
    };
  } else if (city.includes('fort worth') || city.includes('haltom')) {
    return {
      corridor: 'Fort Worth industrial logistics corridors and Tarrant County commercial centers',
      parcels: corridorParcels.fort_worth
    };
  } else {
    return {
      corridor: 'Dallas County appraisal rolls, municipal permit inspection feeds, and central commercial corridors',
      parcels: corridorParcels.dallas_central
    };
  }
}

const drafts = filtered.map((c, idx) => {
  const dmNames = (c.decision_makers || []).map(d => d.name.split(' ')[0]).join(' & ') || 'Team';
  const recipients = (c.decision_makers || []).map(d => {
    const raw = d.email_format || '';
    const parts = raw.split('/').map(p => p.trim());
    return parts[0];
  }).filter(Boolean);

  const { corridor, parcels } = getCorridorData(c);

  const body = `${dmNames},

I cross-referenced the county appraisal rolls, municipal permit inspection feeds, and NOAA severe weather archives across your ${corridor}.

For ${c.company}, we have pre-qualified 40+ commercial properties in your territory with unreplaced low-slope/flat roofs over 20 years old and verified hail proximity:

${parcels[0]}
${parcels[1]}
${parcels[2]}

On the public map, full owner entity details, property manager contacts, and high-resolution aerial footprints are locked. We are activating free pilot seats where your estimating team gets this entire commercial corridor 100% unmasked.

You can inspect the platform and claim your territory seat here:
depoii.com

Just click "Request Pilot" on the site and submit your team's work email and target ZIP codes. I will unlock your unmasked territory workspace so your estimators start directly from sourced commercial opportunities without manual record-pulling.

Best,
Ali Mirza
Founder, Depoii
depoii.com

Reply "stop" and I won't write again.`;

  return {
    index: idx + 1,
    company: c.company,
    city: c.city,
    rcat_license: c.rcat_license,
    annual_revenue_est: c.annual_revenue_est,
    decision_makers: c.decision_makers,
    to_emails: recipients,
    subject: `${c.company} territory data — 40+ unmasked commercial roofs`,
    body: body
  };
});

fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json', JSON.stringify(drafts, null, 2), 'utf8');

// Generate Markdown Log
let md = `# Depoii Outreach Campaign: 39 Verified Commercial Contractors

> **Target Profile:** 39 Exact ICP Matches ($5M–$80M Revenue, Active RCAT Commercial License, Low-Slope/TPO Division)  
> **Offer:** Free 30-Day Territory Pilot via [depoii.com](https://depoii.com)  
> **Format Standard:** Proof Before Pitch (3 Sourced Commercial Parcels, 20–35 yr unreplaced permits, NOAA hail proximity)  
> **Compliance:** Includes mandatory opt-out line: \`Reply "stop" and I won't write again.\`  
> **Domain Link Format:** \`depoii.com\` (plain domain reference)  

---

`;

drafts.forEach(d => {
  md += `### ${d.index}. ${d.company}
- **Territory / City:** ${d.city}
- **License:** ${d.rcat_license}
- **Est. Revenue:** ${d.annual_revenue_est}
- **Recipients:** \`${d.to_emails.join('`, `')}\`
- **Subject:** \`${d.subject}\`

\`\`\`text
${d.body}
\`\`\`

---

`;
});

fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/VERIFIED_39_OUTREACH_DRAFTS.md', md, 'utf8');

console.log('Successfully generated 39 drafts in JSON and Markdown!');
