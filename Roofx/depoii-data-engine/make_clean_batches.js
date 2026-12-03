const fs = require('fs');
const path = require('path');

const campaign = JSON.parse(fs.readFileSync(path.join(__dirname, 'remaining_31_outreach_campaign.json'), 'utf8'));

function createScript(items) {
  const jsonStr = JSON.stringify(items, null, 2);
  return `async (page) => {
  const items = ${jsonStr};
  const results = [];
  
  for (const item of items) {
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
      const recipients = item.to.split(',').map(s => s.trim()).filter(Boolean);
      for (const r of recipients) {
        await page.keyboard.type(r, { delay: 40 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
      }
      
      // 4. Fill Subject
      const subjectInput = await page.waitForSelector('input[name="subjectbox"]', { timeout: 10000 });
      await subjectInput.click();
      await page.keyboard.type(item.subject, { delay: 25 });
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
      
      results.push({ company: item.company, to: item.to, status: 'SENT' });
    } catch (err) {
      results.push({ company: item.company, to: item.to, status: 'ERROR', error: err.message });
    }
  }
  
  return results;
}`;
}

fs.writeFileSync(path.join(__dirname, 'send_batch_clean_3.js'), createScript(campaign.slice(11, 16)), 'utf8');
fs.writeFileSync(path.join(__dirname, 'send_batch_clean_4.js'), createScript(campaign.slice(16, 21)), 'utf8');
fs.writeFileSync(path.join(__dirname, 'send_batch_clean_5.js'), createScript(campaign.slice(21, 26)), 'utf8');
fs.writeFileSync(path.join(__dirname, 'send_batch_clean_6.js'), createScript(campaign.slice(26, 31)), 'utf8');

console.log('Clean batch scripts created successfully!');
