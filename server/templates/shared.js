// Helpers shared by every wedding template.
import qrcode from 'qrcode-generator';
import { html } from '../views/ui.js';

export const when = (iso) => {
  if (!iso) return { day: '', time: '' };
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    short: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
    time: d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '').toLowerCase(),
  };
};
export const longDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');
export const mapUrl = (e) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue, e.address].filter(Boolean).join(', '))}`;
export const paras = (text) => String(text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => html`<p>${p.trim()}</p>`);
export const initial = (s) => (String(s || '').trim()[0] || '').toUpperCase();
export const safeHex = (h) => (/^#[0-9a-f]{6}$/i.test(h || '') ? h : null);
export const daysUntil = (iso) => (iso ? Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 864e5)) : null);

export function qrSvg(text, color = '#22325A') {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }).replace(/fill="black"/g, `fill="${color}"`).replace('<svg ', '<svg role="img" aria-label="Guest pass QR code" ');
}

export const monogram = (w, cls = '') => html`<span class="mono ${cls}" aria-hidden="true"><b>${initial(w.partner1)}</b><i>&amp;</i><b>${initial(w.partner2)}</b></span>`;

/* ───── Dates and times in invitation wording ───── */
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const words = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
export function ordinalWords(n) {
  const w = words(n);
  const parts = w.split('-');
  const last = parts.pop();
  const o = ORD[last] || (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return [...parts, o].join('-');
}
export function yearWords(y) {
  if (y >= 2000 && y < 2100) return `two thousand${y % 100 ? ` and ${words(y % 100)}` : ''}`;
  return String(y);
}
/** "Saturday, the twenty-second of April" + "two thousand and twenty-seven" */
export function dateInWords(d) {
  if (!d) return null;
  const x = new Date(`${d.slice(0, 10)}T12:00:00`);
  return {
    day: `${x.toLocaleDateString('en-GB', { weekday: 'long' })}, the ${ordinalWords(x.getDate())} of ${x.toLocaleDateString('en-GB', { month: 'long' })}`,
    year: yearWords(x.getFullYear()),
  };
}
/** "ten o'clock in the morning", "half past two in the afternoon" */
export function timeInWords(iso) {
  if (!iso || !iso.includes('T')) return '';
  const [h, m] = iso.split('T')[1].split(':').map(Number);
  const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening';
  const h12 = h % 12 || 12;
  if (h === 12 && m === 0) return 'twelve noon';
  const hw = ONES[h12] || words(h12);
  if (m === 0) return `${hw} o'clock ${part}`;
  if (m === 30) return `half past ${hw} ${part}`;
  if (m === 15) return `quarter past ${hw} ${part}`;
  if (m === 45) return `quarter to ${ONES[(h12 % 12) + 1]} ${part}`;
  return `${h12}:${String(m).padStart(2, '0')} ${part}`;
}
