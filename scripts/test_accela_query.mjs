import https from 'https';
import querystring from 'querystring';

const BASE_URL = 'https://aca-prod.accela.com/dallastx/Cap/CapHome.aspx?module=Building&TabName=Building';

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

async function testPermit(permitNum) {
  console.log(`\nTesting permit: ${permitNum}`);
  const initPage = await fetchWithRedirect(BASE_URL);
  console.log('Init status:', initPage.statusCode, 'Cookie:', initPage.cookie);
  const fields = extractForm(initPage.body);
  console.log('Fields extracted count:', Object.keys(fields).length);
  
  fields['ctl00$PlaceHolderMain$generalSearchForm$txtGSPermitNumber'] = permitNum;
  fields['ctl00$PlaceHolderMain$btnNewSearch'] = 'Search';
  delete fields['ctl00$PlaceHolderMain$btnResetSearch'];

  const postData = querystring.stringify(fields);
  const searchRes = await fetchWithRedirect(BASE_URL, { Referer: BASE_URL }, postData, initPage.cookie);
  console.log('Search status:', searchRes.statusCode, 'Location:', searchRes.location);
  console.log('Search body snippet:', searchRes.body?.slice(0, 500));

  if (searchRes.location) {
    console.log('Redirect location:', searchRes.location);
  } else {
    const reLink = /href="([^"]*(?:CapDetail)[^"]*)"/i;
    const match = reLink.exec(searchRes.body);
    console.log('CapDetail match:', match ? match[1] : 'NONE');
  }
}

async function run() {
  await testPermit('COM-ALT-ADD-26-001477');
}
run();
