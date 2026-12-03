---
name: depoii-seo-monitor
description: Run a repeatable technical SEO, crawlability, metadata, structured data, and Core Web Vitals audit for depoii.com (or a local Next.js build) and optionally pull Google Search Console, Bing Webmaster, and GA4 metrics.
---

# Depoii SEO Monitor

Use this skill whenever asked to audit, monitor, or check the SEO health of `https://www.depoii.com` (or `http://localhost:3001`).

## 1. Run the Automated Technical SEO Audit

Run the bundled audit script:

```bash
node .agents/skills/depoii-seo-monitor/scripts/audit_depoii.mjs --url https://www.depoii.com
```

Options:
- `--url <baseUrl>`: Target base URL (default: `https://www.depoii.com`).
- `--psi`: Also query Google PageSpeed Insights (mobile & desktop) for Core Web Vitals.

What the script checks deterministically:
1. `/robots.txt` returns `200` and `text/plain`.
2. `/sitemap.xml` returns `200` and valid XML `<loc>` entries.
3. Every URL in `sitemap.xml` returns `200 OK` and includes:
   - `<title>` and `<meta name="description">`
   - `<link rel="canonical">`
   - `<meta property="og:*">` and `<meta name="twitter:*">`
   - `<script type="application/ld+json">`
   - Non-empty `<h1>` and no `noindex` directive

## 2. Optional: Live Browser & Search Checks

- If deep JS-rendered DOM, console errors, or image/link checks are needed, use Playwright (`browser_navigate` + `browser_evaluate`).
- Use `search_web` with `site:depoii.com` to verify search engine indexation.

## 3. Optional: Connect Search Console, Bing, and GA4

If credentials are configured in `.env` (see `.env.example` in this skill folder):
- **Google Search Console API:** Query top queries, pages, impressions, clicks, CTR, and average position.
- **Bing Webmaster REST API:** Query Bing search performance and crawl status.
- **GA4 Data API:** Check `open-trial` and `open-demo` conversion events.

## 4. Reporting & Fixes

- Present a concise pass/fail table of all checks.
- If any check fails, offer to fix it directly in `d:\Depoii_nextjs\notion` and verify with `npx tsc --noEmit` and `npm run build`.
- To run this automatically every week, recommend `/schedule` (e.g., `"Run depoii-seo-monitor on https://www.depoii.com every Monday morning"`).
