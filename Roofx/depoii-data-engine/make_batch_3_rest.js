const fs = require('fs');
const path = require('path');

const campaign = JSON.parse(fs.readFileSync(path.join(__dirname, 'remaining_31_outreach_campaign.json'), 'utf8'));

// Batch 3 rest: Arrington, Castro, Texas Roof Management, Maze (indices 12, 13, 14, 15)
const items = campaign.slice(12, 16);
const jsonStr = JSON.stringify(items, null, 2);

const script = `async (page) => {
  const items = ${jsonStr};
  const results = [];
  
  for (const item of items) {
    try {
      await page.goto('https://mail.google.com/mail/u/0/#inbox');
      await page.waitForTimeout(2500);
      
      await page.evaluate(() => {
        const okButtons = Array.from(document.querySelectorAll('button')).filter(btn => btn.innerText.trim() === 'OK');
        okButtons.forEach(btn => btn.click());
        const discards = Array.from(document.querySelectorAll('div[aria-label*="Discard draft"], div[data-tooltip*="Discard"]'));
        discards.forEach(d => d.click());
      });
      await page.waitForTimeout(1000);
      
      const composeBtn = await page.waitForSelector('div[aria-label*="Compose"][role="button"], div.T-I.T-I-KE.L3', { timeout: 10000 });
      await composeBtn.click();
      await page.waitForTimeout(2500);
      
      const toField = await page.waitForSelector('input[aria-label="To recipients"], input.agP.aFw, div[name="to"] input', { timeout: 10000 });
      await toField.click();
      const recipients = (Array.isArray(item.to) ? item.to : item.to.split(',')).map(s => s.trim()).filter(Boolean);
      for (const r of recipients) {
        await page.keyboard.type(r, { delay: 35 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
      }
      
      const subjectInput = await page.waitForSelector('input[name="subjectbox"]', { timeout: 10000 });
      await subjectInput.click();
      await page.keyboard.type(item.subject, { delay: 20 });
      await page.waitForTimeout(500);
      
      await page.evaluate((bodyText) => {
        const bodyEl = document.querySelector('div[aria-label="Message Body"][role="textbox"], div.Am.aiL.Al.editable');
        if (bodyEl) {
          bodyEl.focus();
          bodyEl.innerText = bodyText;
          bodyEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, item.body);
      await page.waitForTimeout(1200);
      
      const sendBtn = await page.waitForSelector('div[aria-label*="Send"][role="button"], div.T-I.J-J5-Ji.aoO.v7.T-I-atl.L3', { timeout: 10000 });
      await sendBtn.click();
      await page.waitForTimeout(4000);
      
      results.push({ company: item.company, to: item.to, status: 'SENT' });
    } catch (err) {
      results.push({ company: item.company, to: item.to, status: 'ERROR', error: err.message });
    }
  }
  return results;
}`;

fs.writeFileSync(path.join(__dirname, 'send_batch_3_rest.js'), script, 'utf8');
console.log('Successfully generated send_batch_3_rest.js');
