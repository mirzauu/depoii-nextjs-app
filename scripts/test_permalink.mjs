import https from 'https';

const testUrl = 'https://aca-prod.accela.com/DALLASTX/Cap/CapDetail.aspx?Module=Building&TabName=Building&capID1=REC26&capID2=00000&capID3=01FRO&agencyCode=DALLASTX&IsToShowInspection=';

https.get(testUrl, {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  }
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('Status Code:', res.statusCode);
    console.log('Body length:', body.length);
    console.log('Title match:', body.match(/<title>(.*?)<\/title>/i)?.[1]);
    console.log('Contains Permit info:', body.includes('COM-ALT-ADD-26-001477') || body.includes('Record Details'));
    console.log('Contains Address:', body.includes('11167 ABLES LN'));
  });
}).on('error', err => console.error(err));
