// HearMePsy — European crisis & support resources.
//
// ⚠️ Every number below must be re-verified against the operator's official
// site before any public launch, and re-checked at least quarterly. Helpline
// numbers and opening hours change. `lastReviewed` is the date of the last
// desk review, not an official verification.
//
// 112 works free of charge from any phone in every EU member state.
// 116 111 is the EU-harmonised child & youth helpline (most member states).
// 116 123 is the EU-harmonised emotional-support number (some member states).

export const LAST_REVIEWED = '2026-12-01';

export const EU_WIDE = {
  emergency: { name: 'Emergency services', phone: '112', note: 'Free, 24/7, every EU country' },
  youth: { name: 'Child & youth helpline', phone: '116111', display: '116 111', note: 'Most EU countries' },
  directory: { name: 'Find a Helpline (worldwide directory)', url: 'https://findahelpline.com' },
};

/** @type {Record<string, {name:string, lines:Array<{name:string, phone?:string, display?:string, sms?:string, smsBody?:string, hours?:string, url?:string}>}>} */
export const COUNTRIES = {
  AT: { name: 'Austria', lines: [
    { name: 'TelefonSeelsorge', phone: '142', hours: '24/7' },
    { name: 'Rat auf Draht (youth)', phone: '147', hours: '24/7' },
  ]},
  BE: { name: 'Belgium', lines: [
    { name: 'Zelfmoordlijn (NL)', phone: '1813', hours: '24/7', url: 'https://www.zelfmoord1813.be' },
    { name: 'Centre de Prévention du Suicide (FR)', phone: '080032123', display: '0800 32 123', hours: '24/7' },
  ]},
  CZ: { name: 'Czechia', lines: [
    { name: 'Linka první psychické pomoci', phone: '116123', display: '116 123', hours: '24/7' },
  ]},
  DE: { name: 'Germany', lines: [
    { name: 'TelefonSeelsorge', phone: '08001110111', display: '0800 111 0 111', hours: '24/7, free' },
    { name: 'TelefonSeelsorge (alt.)', phone: '08001110222', display: '0800 111 0 222', hours: '24/7, free' },
    { name: 'TelefonSeelsorge chat', url: 'https://online.telefonseelsorge.de' },
  ]},
  DK: { name: 'Denmark', lines: [
    { name: 'Livslinien', phone: '70201201', display: '70 201 201', url: 'https://www.livslinien.dk' },
  ]},
  ES: { name: 'Spain', lines: [
    { name: 'Línea 024 (suicide prevention)', phone: '024', hours: '24/7, free' },
  ]},
  FI: { name: 'Finland', lines: [
    { name: 'MIELI Crisis Helpline', phone: '0925250111', display: '09 2525 0111', hours: '24/7' },
  ]},
  FR: { name: 'France', lines: [
    { name: '3114 – Numéro national de prévention du suicide', phone: '3114', hours: '24/7, free' },
    { name: 'SOS Amitié', phone: '0972394050', display: '09 72 39 40 50', hours: '24/7' },
  ]},
  GR: { name: 'Greece', lines: [
    { name: 'Klimaka suicide prevention line', phone: '1018', hours: '24/7' },
  ]},
  HU: { name: 'Hungary', lines: [
    { name: 'Lelki Elsősegély Telefonszolgálat', phone: '116123', display: '116 123', hours: '24/7' },
  ]},
  IE: { name: 'Ireland', lines: [
    { name: 'Samaritans', phone: '116123', display: '116 123', hours: '24/7, free' },
    { name: 'Pieta', phone: '1800247247', display: '1800 247 247', sms: '51444', smsBody: 'HELP', hours: '24/7' },
    { name: '50808 text line', sms: '50808', smsBody: 'HELLO', display: 'Text HELLO to 50808', hours: '24/7' },
  ]},
  IT: { name: 'Italy', lines: [
    { name: 'Telefono Amico Italia', phone: '0223272327', display: '02 2327 2327' },
    { name: 'Samaritans Onlus', phone: '0677208977', display: '06 77208977' },
  ]},
  LT: { name: 'Lithuania', lines: [
    { name: 'Vilties linija', phone: '116123', display: '116 123', hours: '24/7' },
    { name: 'Jaunimo linija (youth)', phone: '880028888', display: '8 800 28888', hours: '24/7' },
  ]},
  LU: { name: 'Luxembourg', lines: [
    { name: 'SOS Détresse', phone: '454545', display: '45 45 45' },
  ]},
  NL: { name: 'Netherlands', lines: [
    { name: '113 Zelfmoordpreventie', phone: '113', hours: '24/7' },
    { name: '113 (free number)', phone: '08000113', display: '0800-0113', hours: '24/7, free' },
    { name: '113 chat', url: 'https://www.113.nl' },
  ]},
  PL: { name: 'Poland', lines: [
    { name: 'Telefon Zaufania (adults)', phone: '116123', display: '116 123' },
    { name: 'Centrum Wsparcia', phone: '800702222', display: '800 70 2222', hours: '24/7, free' },
  ]},
  PT: { name: 'Portugal', lines: [
    { name: 'SNS 24 (psychological support)', phone: '808242424', display: '808 24 24 24', hours: '24/7' },
    { name: 'SOS Voz Amiga', phone: '213544545', display: '213 544 545' },
  ]},
  RO: { name: 'Romania', lines: [
    { name: 'Alianța Română de Prevenție a Suicidului', phone: '0800801200', display: '0800 801 200' },
  ]},
  SE: { name: 'Sweden', lines: [
    { name: 'Mind Självmordslinjen', phone: '90101', display: '90101', hours: '24/7', url: 'https://mind.se' },
  ]},
  SI: { name: 'Slovenia', lines: [
    { name: 'Zaupni telefon Samarijan', phone: '116123', display: '116 123', hours: '24/7' },
  ]},
  // Non-EU neighbours commonly needed by EU residents & travellers
  CH: { name: 'Switzerland', lines: [
    { name: 'Die Dargebotene Hand / La Main Tendue', phone: '143', hours: '24/7' },
  ]},
  NO: { name: 'Norway', lines: [
    { name: 'Mental Helse', phone: '116123', display: '116 123', hours: '24/7' },
  ]},
  GB: { name: 'United Kingdom', lines: [
    { name: 'Samaritans', phone: '116123', display: '116 123', hours: '24/7, free' },
    { name: 'Shout text line', sms: '85258', smsBody: 'SHOUT', display: 'Text SHOUT to 85258', hours: '24/7' },
  ]},
  OTHER: { name: 'Other / not listed', lines: [] },
};

export function emergencyNumberFor(code) {
  return code === 'GB' ? '999' : '112'; // 112 also works in the UK
}

/** Best-effort country guess from browser locale. User can always change it. */
export function guessCountry() {
  const langs = [...(navigator.languages || []), navigator.language].filter(Boolean);
  for (const l of langs) {
    const m = /[-_]([A-Za-z]{2})$/.exec(l);
    if (m && COUNTRIES[m[1].toUpperCase()]) return m[1].toUpperCase();
  }
  const byLang = { de: 'DE', fr: 'FR', es: 'ES', it: 'IT', nl: 'NL', pl: 'PL', pt: 'PT', sv: 'SE', da: 'DK', fi: 'FI', el: 'GR', hu: 'HU', cs: 'CZ', ro: 'RO', sl: 'SI', lt: 'LT' };
  for (const l of langs) {
    const c = byLang[l.slice(0, 2).toLowerCase()];
    if (c) return c;
  }
  return 'OTHER';
}

export function linesFor(code) {
  return (COUNTRIES[code] || COUNTRIES.OTHER).lines;
}

export function primaryLine(code) {
  return linesFor(code).find((l) => l.phone) || null;
}

/** sms: URI that pre-fills a body on both iOS and Android. */
export function smsHref(number, body = '') {
  return `sms:${String(number).replace(/[^\d+]/g, '')}${body ? `?&body=${encodeURIComponent(body)}` : ''}`;
}

export function telHref(number) {
  return `tel:${String(number).replace(/[^\d+]/g, '')}`;
}

// Therapy & non-crisis support directories (link-outs; no data shared).
export const FIND_HELP = [
  { name: 'Talk to your GP / family doctor', note: 'In most EU countries a GP can refer you to psychological care, often covered by public insurance.' },
  { name: 'Find a Helpline', url: 'https://findahelpline.com', note: 'Free, confidential helplines by country and topic.' },
  { name: 'Mental Health Europe', url: 'https://www.mhe-sme.org', note: 'European network of mental-health organisations.' },
];
