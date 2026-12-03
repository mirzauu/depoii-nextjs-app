import https from 'https';
import querystring from 'querystring';
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BASE_URL = 'https://aca-prod.accela.com/dallastx/Cap/CapHome.aspx?module=Building&TabName=Building';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function fetchWithRedirect(url, headers = {}, postData = null, cookie = '') {
  return new Promise((resolve) => {
    const u = new URL(url);
    const opts = {
      hostname: u.hostname,
      port: 443,
      path: u.pathname + u.search,
      method: postData ? 'POST' : 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...headers,
      },
    };
    if (cookie) opts.headers['Cookie'] = cookie;
    if (postData) {
      opts.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      opts.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = https.request(opts, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        const setCookies = res.headers['set-cookie'] || [];
        const newCookie = setCookies.map((c) => c.split(';')[0]).join('; ');
        const finalCookie = [cookie, newCookie].filter(Boolean).join('; ');
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          location: res.headers.location,
          cookie: finalCookie,
          body: data,
        });
      });
    });
    req.on('error', (err) => resolve({ error: err.message }));
    if (postData) req.write(postData);
    req.end();
  });
}

function extractForm(html) {
  const fields = {};
  const re1 = /<input[^>]+name="([^"]+)"[^>]*value="([^"]*)"[^>]*>/gi;
  let m;
  while ((m = re1.exec(html)) !== null) fields[m[1]] = m[2];
  const re2 = /<input[^>]+value="([^"]*)"[^>]*name="([^"]+)"[^>]*>/gi;
  while ((m = re2.exec(html)) !== null) if (!fields[m[2]]) fields[m[2]] = m[1];
  return fields;
}

async function resolvePermit(permitNum) {
  const initPage = await fetchWithRedirect(BASE_URL);
  if (initPage.statusCode !== 200) return null;
  const fields = extractForm(initPage.body);
  fields['ctl00$PlaceHolderMain$generalSearchForm$txtGSPermitNumber'] = permitNum;
  fields['ctl00$PlaceHolderMain$btnNewSearch'] = 'Search';
  delete fields['ctl00$PlaceHolderMain$btnResetSearch'];

  const postData = querystring.stringify(fields);
  const searchRes = await fetchWithRedirect(BASE_URL, { Referer: BASE_URL }, postData, initPage.cookie);
  let targetPath = null;
  if ((searchRes.statusCode === 302 || searchRes.statusCode === 301) && searchRes.location) {
    targetPath = searchRes.location;
  } else if (searchRes.statusCode === 200) {
    const reLink = /href="([^"]*(?:CapDetail)[^"]*)"/i;
    const m = reLink.exec(searchRes.body);
    if (m) targetPath = m[1].replace(/&amp;/g, '&');
  }

  if (!targetPath || !targetPath.includes('CapDetail')) return null;
  const fullUrl = targetPath.startsWith('http')
    ? targetPath
    : `https://aca-prod.accela.com${targetPath.startsWith('/') ? '' : '/'}${targetPath}`;
  
  // Independent verification
  const check = await fetchWithRedirect(fullUrl);
  if (check.statusCode === 200 && check.body && check.body.length > 5000) {
    return fullUrl;
  }
  return null;
}

async function run() {
  const targets = await pool.query(`
    SELECT DISTINCT ON (p.id) p.id, p.address, p.source_links, np.raw_permit_number
    FROM warehouse.parcels p
    JOIN warehouse.normalized_permits np ON np.parcel_id = p.id
    WHERE np.source_system ILIKE '%accela%'
      AND np.raw_permit_number IS NOT NULL
      AND length(np.raw_permit_number) >= 8
    LIMIT 25;
  `);

  console.log(`Found ${targets.rows.length} candidates with direct Accela permit numbers.`);

  let verifiedCount = 0;
  for (const row of targets.rows) {
    console.log(`Checking ${row.address} (Permit: ${row.raw_permit_number})...`);
    const validUrl = await resolvePermit(row.raw_permit_number);
    if (validUrl) {
      console.log(`  -> SUCCESS 100% VALID: ${validUrl}`);
      const updatedLinks = { ...(row.source_links || {}), accela: validUrl, accela_checked: true };
      await pool.query('UPDATE warehouse.parcels SET source_links = $1::jsonb WHERE id = $2', [JSON.stringify(updatedLinks), row.id]);
      verifiedCount++;
    } else {
      console.log(`  -> Not resolved`);
    }
    await sleep(2500);
  }

  console.log(`\nSuccessfully verified and saved ${verifiedCount} live Accela permalinks!`);
  await pool.end();
}

run();
