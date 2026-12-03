const { execSync } = require('child_process');

const testUrls = [
  { name: 'PROCO', url: 'https://procoroof.com' },
  { name: 'Reclaim', url: 'https://reclaimconstruct.com' },
  { name: 'Pillar', url: 'https://www.pillartx.com' },
  { name: 'Atlas', url: 'https://restorewithatlas.com' },
  { name: '911 Exteriors', url: 'https://www.911exteriors.com' },
  { name: 'CSI', url: 'http://www.csiroofers.com' },
  { name: 'Denton Trinity', url: 'http://dentontrinityroofing.com' },
  { name: 'Imperial', url: 'http://imperialroofingandconstruction.net' },
  { name: 'Invictus', url: 'http://www.invictusroofing.com' },
  { name: 'Michael Young', url: 'http://www.michaelyoungroofing.com' },
  { name: 'NWC', url: 'http://www.nwcgeneralconstruction.com' },
  { name: '3B Roofing', url: 'http://www.3broofing.com' },
  { name: 'Dorsey', url: 'http://www.dorseyroof.com' },
  { name: 'Pitts', url: 'http://www.pittsroofing.com' }
];

testUrls.forEach(t => {
  try {
    const cmd = `curl -s -L -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" --max-time 6 "${t.url}"`;
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
    const titleMatch = out.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : 'No title';
    const comm = /commercial/i.test(out);
    const tpo = /tpo|single-ply|membrane|flat/i.test(out);
    console.log(`${t.name}: len=${out.length}, title="${title.slice(0, 45)}", comm=${comm}, tpo=${tpo}`);
  } catch (e) {
    console.log(`${t.name}: ERROR ${e.message.slice(0, 50)}`);
  }
});
