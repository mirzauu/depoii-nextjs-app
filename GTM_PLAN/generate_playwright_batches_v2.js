const fs = require('fs');

const drafts = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json', 'utf8'));

// Note: Item 0 (Empire Roofing) was already successfully sent at 18:54!
// So Batch 1 remaining is items 1 to 9 (indices 1 to 10 non-inclusive)
const batches = [
  { name: 'batch_1_rest', start: 1, end: 10, label: 'Batch 1 Remaining (Items 2-10)' },
  { name: 'batch_2', start: 10, end: 20, label: 'Batch 2 (Items 11-20)' },
  { name: 'batch_3', start: 20, end: 30, label: 'Batch 3 (Items 21-30)' },
  { name: 'batch_4', start: 30, end: 39, label: 'Batch 4 (Items 31-39)' }
];

function generateScript(items) {
  const itemsJson = JSON.stringify(items.map(it => ({
    company: it.company,
    to: it.to_emails,
    subject: it.subject,
    body: it.body
  })), null, 2);

  return `async (page) => {
  const items = ${itemsJson};
  const results = [];
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      // 1. Open Compose directly
      await page.goto('https://mail.google.com/mail/u/0/#inbox?compose=new');
      await page.waitForTimeout(2000);

      // 2. Fill To
      const toField = page.locator('input[aria-label="To recipients"], input[peoplekit-id], div[name="to"] input').first();
      for (const email of item.to) {
        await toField.fill(email);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
      }

      // 3. Fill Subject
      const subjectInput = page.locator('input[name="subjectbox"]').first();
      await subjectInput.fill(item.subject);
      await page.waitForTimeout(300);

      // 4. Fill Body
      await page.evaluate((text) => {
        const bodyEl = document.querySelector('div[aria-label="Message Body"][role="textbox"], div[role="textbox"]');
        if (bodyEl) {
          bodyEl.focus();
          bodyEl.innerText = text;
          bodyEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, item.body);
      await page.waitForTimeout(800);

      // 5. Click Send
      const sent = await page.evaluate(() => {
        const sendBtn = document.querySelector('div[data-tooltip*="Send"], div.aoO[role="button"]');
        if (sendBtn) {
          sendBtn.click();
          return true;
        }
        return false;
      });
      await page.waitForTimeout(4000);

      results.push({ item: i + 1, company: item.company, to: item.to, sent });
    } catch (err) {
      results.push({ item: i + 1, company: item.company, to: item.to, sent: false, error: err.message });
    }
  }
  
  return results;
}
`;
}

batches.forEach(b => {
  const chunk = drafts.slice(b.start, b.end);
  const code = generateScript(chunk);
  const filePath = `d:/Depoii_nextjs/GTM_PLAN/dispatch_${b.name}.js`;
  fs.writeFileSync(filePath, code, 'utf8');
  console.log(`Generated ${filePath} with ${chunk.length} items (${b.label})`);
});
