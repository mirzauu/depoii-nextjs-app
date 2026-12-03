async (page) => {
    return await page.evaluate(() => {
        // Mail tracker element
        const mailTrackerEl = Array.from(document.querySelectorAll('span, div')).find(el => el.textContent && el.textContent.includes('Sent with Mail Tracker'));
        const bodyEl = document.querySelector('div[aria-label="Message Body"], div[role="textbox"]');
        return {
            hasMailTracker: !!mailTrackerEl,
            bodyElTag: bodyEl ? bodyEl.tagName : null,
            bodyElClass: bodyEl ? bodyEl.className : null
        };
    });
}
