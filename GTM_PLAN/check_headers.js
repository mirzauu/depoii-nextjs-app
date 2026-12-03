const { execSync } = require('child_process');

['http://www.michaelyoungroofing.com', 'http://www.nwcgeneralconstruction.com', 'http://imperialroofingandconstruction.net', 'http://www.pittsroofing.com'].forEach(u => {
  try {
    const res = execSync(`curl -I -s --max-time 5 "${u}"`, { encoding: 'utf8' });
    console.log(u, 'RESPONSE:\n', res);
  } catch (e) {
    console.log(u, 'FAILED:\n', e.message);
  }
});
