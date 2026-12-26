// One birthday SMS in 2027. Manual workflow runs only check the configuration.
const message = 'Feliz cumpleanos, Pricila! Sebastian preparo una sorpresa para ti. Abre de nuevo el enlace que te compartio. Que tengas un dia hermoso!';
const destinationDate = '2027-01-04';

if (Buffer.byteLength(message, 'utf8') > 140) {
  throw new Error('The SMS must fit in one free Textbelt segment.');
}

const now = new Date();
const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now).filter(part => part.type !== 'literal').map(part => [part.type, part.value])
);
const localDate = `${parts.year}-${parts.month}-${parts.day}`;

if (process.env.GITHUB_EVENT_NAME !== 'schedule') {
  console.log(`Dry run only. Message length: ${Buffer.byteLength(message, 'utf8')} bytes; Mexico City date: ${localDate}.`);
  process.exit(0);
}

if (localDate !== destinationDate) {
  console.log(`No SMS sent: this run is outside ${destinationDate} in Mexico City.`);
  process.exit(0);
}

const phone = process.env.SMS_TO || '';
if (!/^\+52\d{10}$/.test(phone)) {
  throw new Error('PRICILA_SMS_TO must be configured as a Mexican E.164 phone number.');
}

const body = new URLSearchParams({ phone, message, key: 'textbelt' });
const response = await fetch('https://textbelt.com/text', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body,
  signal: AbortSignal.timeout(30000)
});
const result = await response.json();
if (!response.ok || result.success !== true) {
  throw new Error(`Textbelt did not accept the SMS (HTTP ${response.status}; quota ${result.quotaRemaining ?? 'unknown'}).`);
}

console.log(`Textbelt accepted the SMS. Message ID: ${result.textId ?? 'unavailable'}.`);
