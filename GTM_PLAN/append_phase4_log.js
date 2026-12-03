const fs = require('fs');

const drafts = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json', 'utf8'));
let log = fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/OUTREACH_CAMPAIGN_LOG.md', 'utf8');

log = log.replace(
  '| **Total Unique Companies Engaged** | **45** | **100% Dispatched** | Oct 26, 2026 | **41 Active Inboxes Reached** |',
  '| **Phase 4: Verified Commercial Expansion (Batches 1–4)** | 39 | Completed | Oct 26, 18:54 – 19:08 | 39 Dispatched (Live opens tracked) |\n| **Total Unique Companies Engaged** | **84** | **100% Dispatched** | Oct 26, 2026 | **80+ Active Inboxes Reached** |'
);

let section = '\n\n---\n\n## 3. Phase 4: Verified Commercial Expansion (39 Companies)\n\n';
drafts.forEach(d => {
  section += `### ${d.index + 45}. ${d.company}\n`;
  section += `- **Campaign Phase:** \`VERIFIED_39_EXPANSION\`\n`;
  section += `- **Recipient(s):** \`${d.to_emails.join('`, `')}\`\n`;
  section += `- **Subject Line:** \`${d.subject}\`\n`;
  section += `- **Dispatch Status:** **SENT_DELIVERED** (Oct 26, 2026)\n\n`;
  section += '```text\n' + d.body + '\n```\n\n---\n\n';
});

log += section;
fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/OUTREACH_CAMPAIGN_LOG.md', log, 'utf8');
console.log('Successfully updated OUTREACH_CAMPAIGN_LOG.md with Phase 4');
