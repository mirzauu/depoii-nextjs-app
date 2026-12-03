import fs from 'fs';
import dns from 'dns/promises';
import pg from 'pg';

// Load .env manually so we don't depend on dotenv/tsx
fs.readFileSync('.env', 'utf8')
  .split(/\r?\n/)
  .forEach((line) => {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '');
  });

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const LIMIT = Number(process.argv[2] || 25);
const DRY_RUN = process.argv.includes('--dry-run');

const BLOCKED_DOMAINS = new Set([
  'properties.com',
  'example.com',
  'test.com',
  'sentry.io',
  'wixpress.com',
  'squarespace.com',
  'wordpress.com',
  'godaddy.com',
  'googleapis.com',
  'gstatic.com',
  'facebook.com',
  'linkedin.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'youtube.com',
  'yelp.com',
  'loopnet.com',
  'bizapedia.com',
  'opencorporates.com',
  'dallascad.org',
]);

function cleanLegalEntityName(raw) {
  return (raw || '')
    .replace(/&/g, ' ')
    .replace(
      /\b(THE|LLC|L\.L\.C\.|INC|INCORPORATED|LTD|LIMITED|LP|L\.P\.|GP|CO|COMPANY|CORP|CORPORATION|TRUST|FOUNDATION|HOLDINGS|VENTURES|PARTNERS|PTNRS|PROPERTIES|PROP|REALTY|REAL ESTATE|GROUP|MANAGEMENT|MGMT)\b/gi,
      ' '
    )
    .replace(/\b\d+\b/g, ' ') // strip street numbers from LLC names like "3101 MAIN LP"
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanLegalForComptroller(raw) {
  return (raw || '')
    .replace(/&/g, ' ')
    .replace(
      /\b(THE|LLC|L\.L\.C\.|INC|INCORPORATED|LTD|LIMITED|LP|L\.P\.|CO|COMPANY|CORP|CORPORATION|TRUST|FOUNDATION|HOLDINGS|VENTURES|PARTNERS|PTNRS)\b/gi,
      ' '
    )
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidPhone(phone) {
  if (!phone) return false;
  const digits = phone.replace(/\D/g, '');
  if (digits.length !== 10 && digits.length !== 11) return false;
  const d10 = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (d10.length !== 10) return false;
  if (d10.startsWith('55501') || /^(\d)\1{9}$/.test(d10)) return false;
  const area = d10.slice(0, 3);
  if (area.startsWith('0') || area.startsWith('1') || area === '800' || area === '999') return false;
  return true;
}

function formatPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  const d10 = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return `(${d10.slice(0, 3)}) ${d10.slice(3, 6)}-${d10.slice(6)}`;
}

async function fetchJson(url, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Depoii-Verifier/1.0' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url, timeoutMs = 5000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DepoiiBot/1.0)' },
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('text/plain')) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupDallasCO(address) {
  const parts = (address || '').trim().split(/\s+/);
  if (parts.length < 2) return null;
  const url = `https://www.dallasopendata.com/resource/9qet-qt9e.json?$where=address like '%25${encodeURIComponent(
    parts[0]
  )}%25' and address like '%25${encodeURIComponent(parts[1])}%25'&$limit=1`;
  const data = await fetchJson(url);
  if (!data || !data[0]) return null;
  return {
    business_name: String(data[0].business_name || '').trim(),
    land_use: String(data[0].land_use || '').trim(),
  };
}

async function lookupTexasComptroller(ownerName) {
  const clean = cleanLegalForComptroller(ownerName);
  if (!clean || clean.length < 3) return null;
  const url = `https://data.texas.gov/resource/9cir-efmm.json?$where=taxpayer_name like '%25${encodeURIComponent(
    clean
  )}%25'&$limit=1`;
  const data = await fetchJson(url);
  if (!data || !data[0]) return null;
  return {
    taxpayer_name: String(data[0].taxpayer_name || '').trim(),
    sos_file: data[0].secretary_of_state_sos_or_coa_file_number || null,
    isActive: data[0].right_to_transact_business_code === 'A',
  };
}

async function suggestDomainClearbit(query) {
  if (!query || query.length < 3) return null;
  const url = `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(query)}`;
  const data = await fetchJson(url, 4000);
  if (!Array.isArray(data) || data.length === 0) return null;

  const qTokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const allowedTlds = /\.(com|org|net|us|io|co)$/i;
  for (const item of data) {
    const domain = (item.domain || '').toLowerCase().trim();
    const name = (item.name || '').toLowerCase();
    if (!domain || !allowedTlds.test(domain) || BLOCKED_DOMAINS.has(domain)) continue;
    if ([...BLOCKED_DOMAINS].some((b) => domain.endsWith(`.${b}`) || domain.includes('properties.com'))) continue;
    // Require at least one meaningful token overlap with the suggested company name or domain
    const matchesToken = qTokens.some((t) => name.includes(t) || domain.includes(t));
    if (matchesToken) {
      return { name: item.name, domain };
    }
  }
  return null;
}

function isStreetOnlyQuery(query, address) {
  const addrWords = new Set(
    (address || '')
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
  const qWords = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  return qWords.length > 0 && qWords.every((w) => addrWords.has(w));
}

async function extractContactsFromDomain(domain) {
  try {
    const ips = await dns.resolve4(domain);
    if (!ips || ips.length === 0) return null;
  } catch {
    return null;
  }

  const candidatePaths = ['', '/contact', '/contact-us', '/about'];
  const emails = new Set();
  const phones = new Set();
  let liveUrl = null;
  let mentionsTexasOrDfw = false;

  for (const p of candidatePaths) {
    const url = `https://${domain}${p}`;
    const html = await fetchText(url);
    if (!html) continue;
    if (!liveUrl) liveUrl = url;

    // Extract mailto: and plain emails
    for (const m of html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
      emails.add(m[1].toLowerCase());
    }
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');

    if (/\b(dallas|dfw|fort worth|texas|\btx\b)\b/i.test(text)) {
      mentionsTexasOrDfw = true;
    }

    for (const m of text.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g)) {
      emails.add(m[1].toLowerCase());
    }

    // Extract tel: and formatted US phones
    for (const m of html.matchAll(/tel:([+\d().\-\s]{10,20})/gi)) {
      if (isValidPhone(m[1])) phones.add(formatPhone(m[1]));
    }
    for (const m of text.matchAll(/(?:\+?1[-.\s]?)?\(?\b([2-9]\d{2})\)?[-.\s](\d{3})[-.\s](\d{4})\b/g)) {
      const candidate = `(${m[1]}) ${m[2]}-${m[3]}`;
      if (isValidPhone(candidate)) phones.add(candidate);
    }

    if (emails.size > 0 && phones.size > 0) break;
  }

  if (!liveUrl) return null;

  const validEmails = [...emails].filter((e) => {
    const dom = e.split('@')[1] || '';
    if (!dom || dom.endsWith('.png') || dom.endsWith('.jpg') || dom.endsWith('.svg')) return false;
    if (BLOCKED_DOMAINS.has(dom) || dom.includes('properties.com')) return false;
    if (e.startsWith('noreply@') || e.startsWith('no-reply@') || e.startsWith('donotreply@')) return false;
    return true;
  });

  // Prefer email on the company's own domain
  validEmails.sort((a, b) => {
    const aSame = a.endsWith(`@${domain}`) || a.endsWith(`.${domain}`) ? 0 : 1;
    const bSame = b.endsWith(`@${domain}`) || b.endsWith(`.${domain}`) ? 0 : 1;
    return aSame - bSame;
  });

  const hasDfwPhone = [...phones].some((ph) => /^\((214|469|972|945|817|682)\)/.test(ph));
  if (!mentionsTexasOrDfw && !hasDfwPhone) {
    return null;
  }

  return {
    websiteUrl: liveUrl,
    email: validEmails[0] || null,
    phone: [...phones][0] || null,
  };
}

async function run() {
  console.log(`Starting free Dallas verification batch (limit=${LIMIT}, dryRun=${DRY_RUN})...`);

  const { rows } = await pool.query(
    `
    SELECT
      p.id AS parcel_id,
      p.address,
      p.owner_name,
      p.building_sqft,
      p.total_valuation
    FROM warehouse.parcels p
    JOIN warehouse.lead_contacts lc ON lc.parcel_id = p.id
    WHERE LOWER(COALESCE(p.city, '')) = 'dallas'
      AND COALESCE(p.is_mock, false) = false
      AND lc.confidence = 'UNVERIFIED'
      AND NULLIF(BTRIM(p.owner_name), '') IS NOT NULL
    ORDER BY COALESCE(p.building_sqft, 0) DESC, p.total_valuation DESC NULLS LAST
    LIMIT $1
  `,
    [LIMIT]
  );

  let verifiedCount = 0;
  let comptrollerMatched = 0;
  let coMatched = 0;
  const verifiedRows = [];

  async function processOne(row) {
    const [co, tx] = await Promise.all([
      lookupDallasCO(row.address),
      lookupTexasComptroller(row.owner_name),
    ]);
    if (co) coMatched++;
    if (tx) comptrollerMatched++;

    // Build candidate organization queries in priority order (owner/GP first, then CO business)
    const candidates = [
      tx ? cleanLegalEntityName(tx.taxpayer_name) : null,
      cleanLegalEntityName(row.owner_name),
      co ? cleanLegalEntityName(co.business_name) : null,
    ].filter((q, idx, arr) => q && q.length >= 3 && arr.indexOf(q) === idx);

    let resolvedOrg = tx?.taxpayer_name || row.owner_name;
    let extracted = null;

    for (const q of candidates) {
      if (isStreetOnlyQuery(q, row.address)) continue;
      const sug = await suggestDomainClearbit(q);
      if (!sug) continue;
      const contacts = await extractContactsFromDomain(sug.domain);
      if (contacts && (contacts.phone || contacts.email)) {
        resolvedOrg = sug.name || resolvedOrg;
        extracted = contacts;
        break;
      }
    }

    if (extracted) {
      verifiedCount++;
      const stage = co && tx ? 'CO_AND_PIR_RESOLVED' : co ? 'CO_TENANT_MATCHED' : 'OWNER_DEED_VERIFIED';
      const emailStatus = extracted.email ? 'VERIFIED' : 'NO_EMAIL';

      verifiedRows.push({
        address: row.address,
        sqft: row.building_sqft,
        owner: row.owner_name,
        resolvedOrg,
        co: co?.business_name || null,
        website: extracted.websiteUrl,
        phone: extracted.phone,
        email: extracted.email,
        stage,
      });

      if (!DRY_RUN) {
        await pool.query(
          `
          UPDATE warehouse.lead_contacts
          SET
            organization_name = $2,
            tenant_operating_name = COALESCE($3, tenant_operating_name),
            parent_sponsor_name = COALESCE($4, parent_sponsor_name),
            website_url = $5,
            phone_number = $6,
            email_address = $7,
            email_status = $8,
            confidence = 'HIGH',
            verification_stage = $9,
            source_system = 'free_public_waterfall',
            source_url = $5,
            waterfall_processed_at = NOW(),
            five_step_verified_at = NOW(),
            contact_evaluated_at = NOW()
          WHERE parcel_id = $1
        `,
          [
            row.parcel_id,
            resolvedOrg,
            co?.business_name || null,
            tx?.taxpayer_name || row.owner_name,
            extracted.websiteUrl,
            extracted.phone,
            extracted.email,
            emailStatus,
            stage,
          ]
        );

        await pool.query(`UPDATE warehouse.parcels SET has_contact = true WHERE id = $1`, [row.parcel_id]);
      }
    }
  }

  const CONCURRENCY = 4;
  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    await Promise.all(rows.slice(i, i + CONCURRENCY).map(processOne));
  }

  console.log('\n=== SUMMARY ===');
  console.log({
    processed: rows.length,
    comptrollerMatched,
    coMatched,
    verifiedWithRealContact: verifiedCount,
    dryRun: DRY_RUN,
  });
  console.log('\n=== VERIFIED PROPERTIES ===');
  console.table(verifiedRows);

  await pool.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
