const fs = require('fs');
const path = require('path');

const master = JSON.parse(fs.readFileSync(path.join(__dirname, 'campaign_outreach_master.json'), 'utf8'));

let md = '# Depoii GTM Master Outreach & Dispatch Log\n\n';
md += '> **Sender Account:** `mirzamailbox0@gmail.com`  \n';
md += '> **Primary Offer / CTA:** Free 30-Day Territory Pilot via [depoii.com](https://depoii.com)  \n';
md += '> **Strategy Order:** Value before pitch — 3 unmasked properties in contractor operating zone, highlighting 20–35+ year unreplaced flat roofs with verified NOAA hail swaths.  \n';
md += '> **Dispatch Discipline:** Batch-wise dispatch with strict 5-minute pauses between batches to protect domain reputation and inbox deliverability.  \n\n';

md += '## Campaign Dispatch Summary\n\n';
md += '| Phase | Target Count | Execution Status | Date / Time | Delivery Success |\n';
md += '| :--- | :---: | :---: | :---: | :---: |\n';
md += '| **Phase 1: Tier-1 ICP Commercial Roofers** | 14 | Completed | Oct 26, 13:25 – 13:28 | 13 Delivered, 1 Bounced |\n';
md += '| **Phase 2: Extended Commercial Corridors (Batches 1–6)** | 31 | Completed | Oct 26, 13:58 – 15:13 | 27 Delivered, 4 Bounced |\n';
md += '| **Phase 3: Direct Executive Inboxes Resend** | 5 | Completed | Oct 26, 18:08 | 5 Delivered |\n';
md += '| **Total Unique Companies Engaged** | **45** | **100% Dispatched** | Oct 26, 2026 | **41 Active Inboxes Reached** |\n\n';

md += '---\n\n';
md += '## 1. Direct Executive Resend (5 Companies)\n\n';
md += 'For companies initially receiving messages via inquiry (`info@`/`service@`) or bouncing due to slight domain variations, direct decision-maker personal inboxes were sourced and engaged:\n\n';

master.directExecutiveCampaign.forEach((c, idx) => {
  md += `### 1.${idx+1} ${c.company}\n`;
  md += `- **Decision Maker:** ${c.decisionMaker}\n`;
  md += `- **Email Address(es):** \`${c.to.join('`, `')}\`\n`;
  md += `- **Sent Time:** ${c.sentTime}\n`;
  md += `- **Status:** **${c.status}**\n\n`;
});

md += '---\n\n';
md += '## 2. Full Catalog of Dispatched Outreach Emails\n\n';

master.allCampaigns.forEach((c, idx) => {
  md += `### ${idx+1}. ${c.company}\n`;
  md += `- **Campaign Phase:** \`${c.campaignId}\`\n`;
  md += `- **Recipient(s):** \`${c.to.join('`, `')}\`\n`;
  md += `- **Subject Line:** \`${c.subject}\`\n`;
  md += `- **Dispatch Status:** **${c.status}** (${c.sentTime})\n\n`;
  md += '```text\n' + c.body + '\n```\n\n';
  md += '---\n\n';
});

fs.writeFileSync(path.join(__dirname, 'OUTREACH_CAMPAIGN_LOG.md'), md, 'utf8');
console.log('Saved OUTREACH_CAMPAIGN_LOG.md successfully!');
