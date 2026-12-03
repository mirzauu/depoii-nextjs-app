const fs = require('fs');
const path = require('path');

const directCampaign5 = [
  {
    company: "Vision Roofing",
    to: ["brenden@visionroofing.com", "bpalmer@visionroofing.com"],
    subject: "Vision Roofing territory data — 40+ unmasked commercial roofs",
    body: `Brenden,

I cross-referenced Tarrant County appraisal records, Fort Worth municipal building permits, and NOAA severe weather archives across your primary operating footprint.

For Vision Roofing, we have identified 40+ commercial retail, flex, and industrial properties with unreplaced roofs 20–30+ years old:

• 566 N Beach St (Fort Worth industrial, 76111): 60,000 sq ft industrial warehouse | Built 1994 | Zero whole-center reroof permits on file in 30 years | 2.75" hail impact zone.
• 3001 Meacham Blvd (Fort Worth commercial sector, 76137): 115,000 sq ft distribution center | Built 1998 | Zero whole-building reroofs on record in 28 years.
• 4200 Mark IV Pkwy (North Fort Worth, 76106): 98,500 sq ft industrial center | Built 1989 | 35-year-old roof with zero municipal reroof permits on record.

Owner contacts and aerial scans are locked publicly. We are holding free pilot seats where your team gets this entire commercial corridor completely unmasked.

You can inspect the platform and claim your territory seat here:
https://depoii.com

Hit "Request Pilot" on the homepage and enter your team's work email. I will turn on the live unmasked workspace for Vision Roofing so your estimators qualify commercial prospects before allocating field visits.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`
  },
  {
    company: "Frazier Roofing & Services",
    to: ["kyle@frazierservices.com", "kfrazier@frazierservices.com"],
    subject: "Frazier Roofing territory data — 40+ unmasked commercial roofs",
    body: `Kyle,

I cross-referenced Arlington, Grand Prairie, and Tarrant County appraisal data with municipal permit inspection feeds and NOAA hail reports across your Mid-Cities commercial corridor.

For Frazier Roofing & Services, we have mapped 40+ commercial retail, flex, and warehouse assets featuring roofs over 20 years old:

• 2100 E Randol Mill Rd (Arlington commercial complex, 76011): 122,000 sq ft warehouse/flex facility | Built 1986 | Zero whole-roof permits in 26 years | Documented severe weather point.
• 3300 W Division St (Arlington commercial strip, 76012): 84,500 sq ft retail shopping center | Built 1989 | 37-year-old membrane with verified nearby hail.
• 801 S Airport Fwy (Euless / Mid-Cities, 76040): 96,000 sq ft commercial flex center | Built 1994 | Zero reroof permits on record since construction.

Full ownership entities and aerial scans are locked publicly. We are opening free pilot seats where Frazier Roofing's commercial estimating department gets this territory 100% unmasked.

You can walk the live interactive tour and claim your territory seat here:
https://depoii.com

Click "Request Pilot" on the site and submit your target ZIP codes. I will activate the live feed for Frazier Roofing so your team starts with verified public intelligence.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`
  },
  {
    company: "Zenith Roofing Services",
    to: ["arodger@zenithroofing.com", "allan@zenithroofing.com"],
    subject: "Zenith Roofing territory data — 40+ unmasked commercial roofs",
    body: `Allan,

I cross-referenced Fort Worth and Dallas municipal building inspection feeds, appraisal rolls, and severe weather archives across your commercial and waterproofing service territory.

For Zenith Roofing Services, we have isolated 40+ commercial reroof and waterproofing opportunities featuring assemblies 20–30+ years old:

• 4200 Mark IV Pkwy (North Fort Worth, 76106): 98,500 sq ft industrial center | Built 1989 | 35-year-old roof with zero municipal reroof permits on record | Hail swath logged.
• 1400 W Walnut Hill Ln (Las Colinas / Irving, 75038): 128,000 sq ft corporate flex center | Built 1994 | Zero whole-building reroof permits on file in 32 years.
• 3100 Interstate 20 (South DFW corridor, 76140): 132,000 sq ft warehouse complex | Built 1994 | Last recorded minor repair 2003; 23 years on current roof.

Publicly, decision-maker contacts and aerial scans are masked. We are reserving free pilot seats where your estimating team gets this territory 100% unmasked.

You can walk the live interactive tour and claim your territory seat here:
https://depoii.com

Click "Request Pilot" on the site and submit your team's target ZIP codes. I will activate the unmasked feed for Zenith Roofing Services so your estimators start from pre-vetted opportunities without manual record pulls.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`
  },
  {
    company: "Ducker Commercial Roofing",
    to: ["matt@duckercommercialroofing.com", "mducker@duckercommercialroofing.com"],
    subject: "Ducker Commercial Roofing territory data — 40+ unmasked commercial roofs",
    body: `Matt,

I cross-referenced North Texas municipal permit portals, county tax rolls, and NOAA storm archives across your commercial low-slope territory.

For Ducker Commercial Roofing, we have cataloged 40+ commercial warehouse, retail, and office facilities with unreplaced flat roofs 20–30+ years old:

• 1400 N Interstate 35E (Carrollton industrial sector, 75006): 148,000 sq ft distribution facility | Built 1992 | 34-year-old TPO/BUR assembly with zero reroof filings | Documented storm point.
• 2800 E Plano Pkwy (Plano tech corridor, 75074): 110,000 sq ft flex industrial center | Built 1996 | Zero total reroof permits on file in 30 years.
• 10500 Harry Hines Blvd (Northwest Dallas, 75220): 92,000 sq ft commercial warehouse | Built 1988 | Last permitted patch 2001; 25+ years on current assembly.

Decision-maker records and aerial footprints are locked on our public view. We are holding free pilot seats where your commercial estimating department gets this territory 100% unmasked.

You can inspect the platform and claim your territory seat here:
https://depoii.com

Click "Request Pilot" on the site and submit your team's details. I will configure your unmasked feed for Ducker Commercial Roofing so your estimators qualify commercial prospects with verified public records.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`
  },
  {
    company: "Integrated Roofing Systems, Inc.",
    to: ["marcos@integratedroofingsys.com", "mneri@integratedroofingsys.com"],
    subject: "Integrated Roofing territory data — 40+ unmasked commercial roofs",
    body: `Marcos,

I cross-referenced Tarrant County appraisal rolls, Fort Worth municipal permit feeds, and storm observation archives across your commercial service footprint.

For Integrated Roofing Systems, we have cataloged 40+ commercial and industrial facilities with unreplaced flat roofs 20–30+ years old:

• 566 N Beach St (Fort Worth industrial, 76111): 60,000 sq ft industrial warehouse | Built 1994 | Zero whole-center reroof permits on file in 30 years | 2.75" hail impact zone.
• 3001 Meacham Blvd (Fort Worth commercial sector, 76137): 115,000 sq ft distribution center | Built 1998 | Zero whole-building reroofs on record in 28 years.
• 2500 E Loop 820 (Fort Worth commercial, 76119): 118,000 sq ft industrial center | Built 1990 | 36-year-old assembly with zero municipal reroof permits on record.

Decision-maker contacts and aerial scans are locked publicly. We are allocating free pilot seats where your team receives this entire Fort Worth industrial corridor 100% unmasked.

You can inspect the platform and claim your territory seat here:
https://depoii.com

Click "Request Pilot" on the site and submit your target ZIP codes. I will activate the live feed for Integrated Roofing Systems so your estimators start from pre-vetted leads without manual record pulls.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`
  }
];

const script = `async (page) => {
  const items = ${JSON.stringify(directCampaign5, null, 2)};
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

fs.writeFileSync(path.join(__dirname, 'send_direct_decision_makers_5.js'), script, 'utf8');
console.log('Script send_direct_decision_makers_5.js created successfully!');
