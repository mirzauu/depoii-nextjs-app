const { execSync } = require('child_process');

try {
  const out = execSync('curl -s -L https://dentontrinityroofing.com/contact-us/', { encoding: 'utf8' });
  const emails = out.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  console.log('Denton Trinity emails found:', emails);
} catch (e) {
  console.log('Error:', e.message);
}

try {
  const out2 = execSync('curl -s -L https://allavailableroofing.com/', { encoding: 'utf8' });
  const emails2 = out2.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  console.log('All Available Roofing emails found:', emails2);
} catch (e) {
  console.log('Error:', e.message);
}

try {
  const out3 = execSync('curl -s -L https://www.silverado-roof.com/', { encoding: 'utf8' });
  const emails3 = out3.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  console.log('Silverado emails found:', emails3);
} catch (e) {
  console.log('Error:', e.message);
}

try {
  const out4 = execSync('curl -s -L https://247roofingsolutions.com/', { encoding: 'utf8' });
  const emails4 = out4.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  console.log('24-7 Restoration emails found:', emails4);
} catch (e) {
  console.log('Error:', e.message);
}
