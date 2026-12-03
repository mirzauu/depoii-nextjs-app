async (page) => {
    // 1. Click Compose button
    await page.evaluate(() => {
        const compose = document.querySelector('div[role="button"][gh="cm"]');
        if (compose) compose.click();
    });
    await page.waitForTimeout(2000);

    // 2. Click To area to focus
    await page.evaluate(() => {
        const toRow = document.querySelector('div[name="to"], td[aria-label="To"]');
        if (toRow) toRow.click();
    });
    await page.waitForTimeout(500);

    // 3. Type email using page.keyboard
    await page.keyboard.type('trevor@sr1roofing.com', { delay: 50 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);

    // 4. Fill Subject
    const subjectField = page.locator('input[name="subjectbox"]').first();
    await subjectField.fill('SR1 Roofing territory data — 40+ unmasked commercial roofs');
    await page.waitForTimeout(500);

    // 5. Fill Body via evaluate into innerText
    const bodyContent = `Trevor & Travis,

I cross-referenced the Tarrant and Dallas county appraisal rolls, municipal permit inspection feeds, and NOAA severe weather archives across your North Fort Worth & Airport industrial corridor.

For SR1 Roofing, we have pre-qualified 40+ commercial properties in your territory with unreplaced low-slope/flat roofs over 20 years old and verified hail proximity:

• 3001 Meacham Blvd (Fort Worth, 76137): 115,000 sq ft commercial distribution center | Built 1998 | Zero whole-building reroof permits on file in 28 years | 2.75" hail reported nearby.
• 1400 Northpark Dr (Fort Worth, 76102): 142,800 sq ft industrial center | Built 1994 | Last recorded roof permit over 21 years ago.
• 4200 Mark IV Pkwy (North Fort Worth, 76106): 98,500 sq ft warehouse complex | Built 1989 | 35-year-old assembly with zero recorded membrane replacements.

On the public map, full owner entity details and high-resolution aerial scans are locked. We are activating free pilot seats where your estimating team gets this entire Fort Worth industrial territory 100% unmasked.

You can inspect the platform and claim your territory seat here:
https://depoii.com

Just click "Request Pilot" on the site and submit your team's work email and target ZIP codes. I will unlock your unmasked territory workspace so your team starts from sourced commercial opportunities without manual record-pulling.

Best,
Ali Mirza
Founder, Depoii
https://depoii.com`;

    await page.evaluate((text) => {
        const bodyEl = document.querySelector('div[aria-label="Message Body"], div[role="textbox"]');
        if (bodyEl) {
            bodyEl.focus();
            bodyEl.innerText = text;
            bodyEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }, bodyContent);
    await page.waitForTimeout(1000);

    // 6. Click Send
    await page.evaluate(() => {
        const sendBtn = document.querySelector('div[role="button"][data-tooltip*="Send"], div[role="button"].T-I.J-J5-Ji.aoO.v7.T-I-atl.L3');
        if (sendBtn) sendBtn.click();
    });
    await page.waitForTimeout(3000);

    return "Sent test to SR1";
}
