#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skillEnvPath = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(skillEnvPath)) {
  for (const line of fs.readFileSync(skillEnvPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (k && !(k in process.env)) process.env[k] = v;
    }
  }
}

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const baseUrl = getArg("--url", "https://www.depoii.com").replace(/\/+$/, "");
const runPsi = args.includes("--psi");

async function fetchText(url) {
  const res = await fetch(url, { redirect: "follow" });
  const text = await res.text();
  return {
    status: res.status,
    url: res.url,
    contentType: res.headers.get("content-type") || "",
    xRobotsTag: res.headers.get("x-robots-tag") || null,
    text,
  };
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function auditHtml(url, res) {
  const html = res.text;
  const title = extractTag(html, /<title[^>]*>([^<]*)<\/title>/i);
  const description = extractTag(
    html,
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i
  ) || extractTag(
    html,
    /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i
  );
  const canonical = extractTag(
    html,
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i
  );
  const robotsMeta = extractTag(
    html,
    /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i
  );
  const h1 = extractTag(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i)?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || null;
  const ogCount = (html.match(/<meta[^>]+property=["']og:/gi) || []).length;
  const twitterCount = (html.match(/<meta[^>]+name=["']twitter:/gi) || []).length;
  const jsonLdCount = (html.match(/<script[^>]+type=["']application\/ld\+json["']/gi) || []).length;

  const issues = [];
  if (res.status !== 200) issues.push(`HTTP ${res.status}`);
  if (!title) issues.push("Missing <title>");
  if (!description) issues.push("Missing meta description");
  if (!canonical) issues.push("Missing canonical link");
  if (robotsMeta && /noindex/i.test(robotsMeta)) issues.push(`robots=${robotsMeta}`);
  if (ogCount === 0) issues.push("Missing Open Graph tags");
  if (twitterCount === 0) issues.push("Missing Twitter Card tags");
  if (jsonLdCount === 0) issues.push("Missing JSON-LD structured data");
  if (!h1) issues.push("Missing <h1>");

  return {
    url,
    status: res.status,
    title,
    descriptionLength: description ? description.length : 0,
    canonical,
    ogCount,
    twitterCount,
    jsonLdCount,
    h1,
    issues,
  };
}

async function checkPsi(url) {
  const apiKey = process.env.PAGESPEED_API_KEY ? `&key=${encodeURIComponent(process.env.PAGESPEED_API_KEY)}` : "";
  const endpoint = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile${apiKey}`;
  const res = await fetch(endpoint);
  if (!res.ok) return { error: `PSI HTTP ${res.status}` };
  const data = await res.json();
  const cats = data.lighthouseResult?.categories;
  const audits = data.lighthouseResult?.audits;
  return {
    performanceScore: cats?.performance?.score != null ? Math.round(cats.performance.score * 100) : null,
    seoScore: cats?.seo?.score != null ? Math.round(cats.seo.score * 100) : null,
    lcp: audits?.["largest-contentful-paint"]?.displayValue || null,
    cls: audits?.["cumulative-layout-shift"]?.displayValue || null,
  };
}

async function main() {
  const [robots, sitemap] = await Promise.all([
    fetchText(`${baseUrl}/robots.txt`),
    fetchText(`${baseUrl}/sitemap.xml`),
  ]);

  const sitemapUrls = [];
  if (sitemap.status === 200) {
    const matches = sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/gi);
    for (const m of matches) sitemapUrls.push(m[1].trim());
  }

  const targetUrls = sitemapUrls.length > 0 ? sitemapUrls : [`${baseUrl}/`];
  const pages = [];
  for (const u of targetUrls) {
    const res = await fetchText(u);
    pages.push(auditHtml(u, res));
  }

  const report = {
    baseUrl,
    checkedAt: new Date().toISOString(),
    robotsTxt: {
      status: robots.status,
      contentType: robots.contentType,
      ok: robots.status === 200 && robots.contentType.includes("text/plain"),
    },
    sitemapXml: {
      status: sitemap.status,
      contentType: sitemap.contentType,
      urlCount: sitemapUrls.length,
      ok: sitemap.status === 200 && sitemapUrls.length > 0,
    },
    pages,
    psi: runPsi ? await checkPsi(`${baseUrl}/`) : undefined,
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
