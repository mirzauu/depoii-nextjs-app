const { execSync } = require('child_process');

try {
  const url = 'https://web.rcat.net/rcat/Contractor-(Contratista)/Denton-Trinity-Roofing,-Inc-467';
  const html = execSync(`curl -s -L "${url}"`, { encoding: 'utf8' });
  const emails = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const clean = [...new Set(emails.filter(e => !e.includes('.png') && !e.includes('.jpg') && !e.includes('sentry') && !e.includes('w3.org') && !e.includes('@media') && !e.includes('@keyframes')))];
  console.log('Clean emails:', clean);
} catch (e) {
  console.log('Error:', e.message);
}
