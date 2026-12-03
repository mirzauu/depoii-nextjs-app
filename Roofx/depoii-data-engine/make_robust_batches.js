const fs = require('fs');
const path = require('path');

const campaign = JSON.parse(fs.readFileSync(path.join(__dirname, 'remaining_31_outreach_campaign.json'), 'utf8'));

// Remaining 18 companies:
// Batch A (3 companies to complete the 5-batch with KPost & Arrington): Castro, Texas Roof Management, Maze Roofing
// Batch B (5 companies): Integrated, MHH, Boyd Bone Dry, Zenith, Ducker
// Batch C (5 companies): CGJ, Superior, RestoreMasters, All Seasons, Monaco
// Batch D (5 companies): Great Lakes, Spokane, Brink, Chandlers, Maverick

function generateRobustScript(items, outputName) {
  const jsonStr = JSON.stringify(items, null, 2);
  const code = `async (page) => {
  const items = ${jsonStr};
  const results = [];
  
  for (const item of items) {
    try {
      // 1. Clean compose view
      await page.goto('https://mail.google.com/mail/u/0/#inbox');
      await page.waitForTimeout(3000);
      
      // Close any open popups / drafts
      await page.evaluate(() => {
        const okButtons = Array.from(document.querySelectorAll('button')).filter(btn => btn.innerText.trim() === 'OK');
        okButtons.forEach(btn => btn.click());
        const discards = Array.from(document.querySelectorAll('div[aria-label*="Discard draft"], div[data-tooltip*="Discard"]'));
        discards.forEach(d => d.click());
      });
      await page.waitForTimeout(1000);
      
      // 2. Click Compose via DOM evaluate to prevent overlay timeouts
      const clickedCompose = await page.evaluate(() => {
        const btn = document.querySelector('div[aria-label*="Compose"][role="button"], div.T-I.T-I-KE.L3');
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      });
      if (!clickedCompose) {
        throw new Error('Compose button not found');
      }
      await page.waitForTimeout(3000);
      
      // 3. Fill Recipient
      // Focus the To field via DOM click or fallback
      await page.evaluate(() => {
        const toInput = document.querySelector('input[aria-label="To recipients"], input.agP.aFw, div[name="to"] input');
        if (toInput) {
          toInput.focus();
          toInput.click();
        }
      });
      await page.waitForTimeout(500);
      
      const recipients = (Array.isArray(item.to) ? item.to : item.to.split(',')).map(s => s.trim()).filter(Boolean);
      for (const r of recipients) {
        await page.keyboard.type(r, { delay: 35 });
        await page.keyboard.press('Enter');
        await page.waitForTimeout(400);
      }
      
      // 4. Fill Subject
      await page.evaluate(() => {
        const subjInput = document.querySelector('input[name="subjectbox"]');
        if (subjInput) {
          subjInput.focus();
          subjInput.click();
        }
      });
      await page.waitForTimeout(300);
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
      
      // 6. Click Send via DOM evaluate to bypass tracking overlays
      const clickedSend = await page.evaluate(() => {
        const sendBtn = document.querySelector('div[aria-label*="Send"][role="button"], div.T-I.J-J5-Ji.aoO.v7.T-I-atl.L3');
        if (sendBtn) {
          sendBtn.click();
          return true;
        }
        return false;
      });
      if (!clickedSend) {
        throw new Error('Send button not found');
      }
      await page.waitForTimeout(4500);
      
      results.push({ company: item.company, to: item.to, status: 'SENT' });
    } catch (err) {
      results.push({ company: item.company, to: item.to, status: 'ERROR', error: err.message });
    }
  }
  return results;
}`;

  fs.writeFileSync(path.join(__dirname, outputName), code, 'utf8');
}

// 1. Batch A: Castro, Texas Roof Management, Maze (completes 5-batch with KPost & Arrington)
generateRobustScript(campaign.slice(13, 16), 'send_batch_A_3_roofers.js');

// 2. Batch B: Integrated, MHH, Boyd Bone Dry, Zenith, Ducker (5 roofers)
generateRobustScript(campaign.slice(16, 21), 'send_batch_B_5_roofers.js');

// 3. Batch C: CGJ, Superior, RestoreMasters, All Seasons, Monaco (5 roofers)
generateRobustScript(campaign.slice(21, 26), 'send_batch_C_5_roofers.js');

// 4. Batch D: Great Lakes, Spokane, Brink, Chandlers, Maverick (5 roofers)
generateRobustScript(campaign.slice(26, 31), 'send_batch_D_5_roofers.js');

console.log('Generated all 4 robust runner scripts!');
