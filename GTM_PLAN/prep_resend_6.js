const fs = require('fs');

const drafts = JSON.parse(fs.readFileSync('d:/Depoii_nextjs/GTM_PLAN/verified_39_campaign_drafts.json', 'utf8'));

// The 6 bounced companies to resend to verified inboxes
const resendTargets = [
  {
    company: "Pillar Roofing & Construction",
    to: ["steve1@pillartx.com", "info@pillartx.com"],
    salutation: "Steve"
  },
  {
    company: "Brettco Roofing II, LLC",
    to: ["Service@BrettcoRoofing.com", "holly@brettcoroofing.com"],
    salutation: "Holly"
  },
  {
    company: "Silverado Roofing Group, LLC",
    to: ["Silverado@Silverado-Roof.com"],
    salutation: "Wendy"
  },
  {
    company: "24-7 Restoration and Roofing",
    to: ["admin@247roofingsolutions.com", "gregory@247roofingsolutions.com"],
    salutation: "Greg"
  },
  {
    company: "All Available Roofing LLC",
    to: ["info@allavailableroofing.com", "brandon@allavailableroofing.com"],
    salutation: "Brandon"
  },
  {
    company: "Denton Trinity Roofing, Inc.",
    to: ["mail@dentontrinityroofing.com"],
    salutation: "Alan"
  }
];

const resendItems = resendTargets.map(t => {
  const orig = drafts.find(d => d.company === t.company);
  if (!orig) throw new Error("Original draft not found for " + t.company);

  // Update salutation if needed
  let body = orig.body;
  const firstLine = body.split('\n')[0];
  if (!firstLine.includes(t.salutation)) {
    const rest = body.substring(body.indexOf('\n'));
    body = `${t.salutation},${rest}`;
  }

  return {
    company: t.company,
    to: t.to,
    subject: orig.subject,
    body: body
  };
});

fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/resend_6_items.json', JSON.stringify(resendItems, null, 2), 'utf8');

// Generate the Playwright runner script
const scriptContent = `async (page) => {
  const items = ${JSON.stringify(resendItems, null, 2)};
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

fs.writeFileSync('d:/Depoii_nextjs/GTM_PLAN/dispatch_resend_6.js', scriptContent, 'utf8');
console.log('Successfully prepared dispatch_resend_6.js for 6 verified companies!');
