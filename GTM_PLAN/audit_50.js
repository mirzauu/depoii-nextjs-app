const fs = require('fs');

const set1 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_10_icp_candidates.json', 'utf8'));
const set2 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates.json', 'utf8'));
const set3 = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/new_20_icp_candidates_batch2.json', 'utf8'));
const raw = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/verification_raw.json', 'utf8'));

let rcat = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/Roofx/depoii-data-engine/rcat_official_directory.json', 'utf8'));
if (typeof rcat === 'string') rcat = JSON.parse(rcat);

const all = [
  ...set1.map(x => ({ ...x, batch: 'Batch 1 (10)' })),
  ...set2.map(x => ({ ...x, batch: 'Batch 2 (20)' })),
  ...set3.map(x => ({ ...x, batch: 'Batch 3 (20)' }))
];

const audit = all.map(c => {
  const normName = c.company.toLowerCase().slice(0, 8);
  const r = rcat.find(x => x.company_name.toLowerCase().includes(normName));
  const w = raw.find(x => x.company === c.company);
  
  let issues = [];
  let status = 'MATCH';
  
  // 1. License Check
  if (r && r.license_type && !r.license_type.includes('Commercial')) {
    issues.push(`RCAT License is '${r.license_type}' (Residential Only, lacks Commercial License)`);
    status = 'MISMATCH';
  }
  
  // 2. Dorsey Hijacked Domain
  if (c.company.includes('Dorsey') || (w && w.title && w.title.includes('汶川'))) {
    issues.push('Web domain is hijacked / parked by foreign spam (汶川县工程多西屋面防水)');
    status = 'MISMATCH';
  }
  
  // 3. 3B Roofing Broken
  if (c.company.includes('3B Roofing') || (w && w.title && w.title.includes('SITE NOT FOUND'))) {
    issues.push('Website is offline / DNS broken ("SITE NOT FOUND")');
    status = 'MISMATCH';
  }
  
  // 4. Michael Young Roofing dead
  if (c.company.includes('Michael Young')) {
    issues.push('Website unreachable / server down (curl failed, textLength 114)');
    status = 'MISMATCH';
  }
  
  // 5. NWC dead
  if (c.company.includes('NWC General')) {
    issues.push('Website dead / empty blank response (content length 114)');
    status = 'MISMATCH';
  }
  
  // 6. Scott Exteriors (Residential window/siding/home)
  if (c.company.includes('Scott Exteriors')) {
    issues.push('Residential remodeling & window/siding contractor; no active commercial TPO/warehouse reroof division');
    status = 'MISMATCH';
  }
  
  // 7. Canek Construction (Residential shingle contractor)
  if (c.company.includes('Canek')) {
    issues.push('Residential shingle storm contractor; no commercial TPO/flat roof division');
    status = 'MISMATCH';
  }
  
  // 8. D. Bassett Roofing (Home remodeling / residential)
  if (c.company.includes('D. Bassett')) {
    issues.push('Home remodeling & residential repair focus; lacks institutional flat-roof scale');
    status = 'MISMATCH';
  }
  
  // 9. Imperial Roofing SSL error
  if (c.company.includes('Imperial Roofing')) {
    issues.push('Website SSL handshake error / insecure server configuration');
    status = 'BORDERLINE';
  }
  
  // 10. Alexander and Sons (Small residential contractor)
  if (c.company.includes('Alexander and Sons')) {
    issues.push('Primarily residential shingle / small family operation (< $2.5M est. scale)');
    status = 'BORDERLINE';
  }
  
  // 11. Pitts Roofing (Wordpress DB error)
  if (c.company.includes('Pitts Roofing') && w && w.title && w.title.includes('Error')) {
    issues.push('Website throwing WordPress database connection error');
    status = 'BORDERLINE';
  }

  return {
    company: c.company,
    batch: c.batch,
    city: c.city,
    license: r ? r.license_type : c.rcat_license,
    status: status,
    issues: issues,
    website: c.website
  };
});

fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/audit_50_results.json', JSON.stringify(audit, null, 2), 'utf8');

const matches = audit.filter(a => a.status === 'MATCH');
const mismatches = audit.filter(a => a.status === 'MISMATCH');
const borderline = audit.filter(a => a.status === 'BORDERLINE');

console.log(`Audited: ${audit.length}`);
console.log(`Verified Matches: ${matches.length}`);
console.log(`Direct Mismatches: ${mismatches.length}`);
console.log(`Borderline / Technical issues: ${borderline.length}`);
