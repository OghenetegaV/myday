// Shows prices in the visitor's currency.
// Detection runs in the browser (time zone, then language region): no location service is called.
// Amounts are converted from the Naira prices in config.js with a daily exchange-rate feed,
// unless you set fixed prices for a currency in PRICES_BY_CURRENCY.

import { PRICES_BY_CURRENCY } from './config.js';

export const CURRENCIES = {
  NGN: 'Nigerian naira',
  USD: 'US dollar',
  GBP: 'British pound',
  EUR: 'Euro',
  CAD: 'Canadian dollar',
  AUD: 'Australian dollar',
  GHS: 'Ghanaian cedi',
  KES: 'Kenyan shilling',
  ZAR: 'South African rand',
  AED: 'UAE dirham',
};

// Units of each currency per 1 NGN (23 Nov 2026). Used only if the live feed can't be reached.
const FALLBACK_RATES = {
  NGN: 1, USD: 0.000731, GBP: 0.000561, EUR: 0.000669, CAD: 0.001047,
  AUD: 0.001101, GHS: 0.008559, KES: 0.095342, ZAR: 0.01278, AED: 0.002685,
};

const COUNTRY_CURRENCY = {
  NG: 'NGN', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
  IE: 'EUR', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR', AT: 'EUR',
  FI: 'EUR', GR: 'EUR', LU: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR', LT: 'EUR', MT: 'EUR', CY: 'EUR', HR: 'EUR',
};

const TZ_COUNTRY = {
  'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA',
  'Europe/London': 'GB', 'Europe/Belfast': 'GB', 'Europe/Dublin': 'IE', 'Asia/Dubai': 'AE',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE', 'Europe/Lisbon': 'PT', 'Europe/Vienna': 'AT', 'Europe/Helsinki': 'FI', 'Europe/Athens': 'GR',
};

const STORE = 'diday-currency';

export function detectCurrency() {
  try { const saved = localStorage.getItem(STORE); if (saved && CURRENCIES[saved]) return saved; } catch {}
  let country = null;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    country = TZ_COUNTRY[tz]
      || (tz.startsWith('Australia/') ? 'AU' : null)
      || (tz.startsWith('America/') ? 'US' : null)
      || (tz.startsWith('Europe/') ? 'FR' : null);
  } catch {}
  if (!country) {
    const region = (navigator.languages || [navigator.language]).map((l) => (l || '').split('-')[1]).find(Boolean);
    country = region ? region.toUpperCase() : null;
  }
  return COUNTRY_CURRENCY[country] || 'USD';
}

export function rememberCurrency(code) {
  try { localStorage.setItem(STORE, code); } catch {}
}

export async function getRates() {
  const KEY = 'diday-rates';
  try {
    const cached = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (cached && Date.now() - cached.at < 12 * 3600e3) return cached.rates;
  } catch {}
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/NGN');
    const j = await r.json();
    if (j.result === 'success') {
      const rates = Object.fromEntries(Object.keys(CURRENCIES).map((c) => [c, j.rates[c]]));
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), rates })); } catch {}
      return rates;
    }
  } catch {}
  return FALLBACK_RATES;
}

export { FALLBACK_RATES };

const nice = (v) => {
  if (v < 100) return Math.round(v);
  if (v < 1000) return Math.round(v / 5) * 5;
  if (v < 10000) return Math.round(v / 50) * 50;
  return Math.round(v / 100) * 100;
};

/** Price of a package in a currency. `kind` is 'launch' or 'price' (the usual price). */
export function priceIn(pkg, kind, code, rates) {
  const fixed = PRICES_BY_CURRENCY?.[code]?.[pkg.id]?.[kind];
  if (fixed != null) return { value: fixed, converted: false };
  if (code === 'NGN') return { value: pkg[kind], converted: false };
  return { value: nice(pkg[kind] * (rates[code] || FALLBACK_RATES[code])), converted: true };
}

export function money(value, code) {
  return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(value);
}
