const fs = require('fs');

const drafts = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json', 'utf8'));

const batches = [
  { name: 'batch_1', start: 0, end: 10 },
  { name: 'batch_2', start: 10, end: 20 },
  { name: 'batch_3', start: 20, end: 30 },
  { name: 'batch_4', start: 30, end: 39 }
];

function generateScript(items, batchIndex) {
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
      // 1. Clean up any open modals/drafts first
      await page.evaluate(() => {
        const okButtons = Array.from(document.querySelectorAll('button')).filter(b => b.innerText.trim() === 'OK');
        okButtons.forEach(b => b.click());
        const discards = Array.from(document.querySelectorAll('div[aria-label*="Discard draft"], div[data-tooltip*="Discard"]'));
        discards.forEach(d => d.click());
      });
      await page.waitForTimeout(1000);
      
      // 2. Click Compose button
      const composeBtn = await page.waitForSelector('div[aria-label*="Compose"][role="button"], div.T-I.T-I-KE.L3', { timeout: 10000 });
      await composeBtn.click();
      await page.waitForTimeout(2000);
      
      // 3. Fill Recipient
      const toField = await page.waitForSelector('input[aria-label="To recipients"], input.agP.aFw, div[name="to"] input', { timeout: 10000 });
      await toField.click();
      const recipients = (Array.isArray(item.to) ? item.to : item.to.split(',')).map(s => s.trim()).filter(Boolean);
      for (const r of recipients) {
        await page.keyboard.type(r, { delay: 35 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
      }
      
      // 4. Fill Subject
      const subjectInput = await page.waitForSelector('input[name="subjectbox"]', { timeout: 10000 });
      await subjectInput.click();
      await page.keyboard.type(item.subject, { delay: 20 });
      await page.waitForTimeout(500);
      
      // 5. Fill Body
      await page.evaluate((bodyText) => {
        const bodyEl = document.querySelector('div[aria-label="Message Body"][role="textbox"], div.Am.aiL.Al.editable');
        if (bodyEl) {
          bodyEl.focus();
          bodyEl.innerText = bodyText;
          bodyEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, item.body);
      await page.waitForTimeout(1200);
      
      // 6. Click Send
      const sendBtn = await page.waitForSelector('div[aria-label*="Send"][role="button"], div.T-I.J-J5-Ji.aoO.v7.T-I-atl.L3', { timeout: 10000 });
      await sendBtn.click();
      await page.waitForTimeout(4000);
      
      results.push({ item: i + 1, company: item.company, to: item.to, status: 'SENT' });
    } catch (err) {
      results.push({ item: i + 1, company: item.company, to: item.to, status: 'ERROR', error: err.message });
    }
  }
  
  return results;
}
`;
}

batches.forEach((b, i) => {
  const chunk = drafts.slice(b.start, b.end);
  const code = generateScript(chunk, i + 1);
  const filePath = `d:/Depoii_nextjs/GTM_PLAN/dispatch_${b.name}.js`;
  fs.writeFileSync(filePath, code, 'utf8');
  console.log(`Generated ${filePath} with ${chunk.length} items (${b.start + 1} - ${b.end})`);
});
