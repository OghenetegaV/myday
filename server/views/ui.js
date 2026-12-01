/** Asset version: changes on every server start so browsers never use stale CSS/JS. */
export const V = Date.now().toString(36);

// Tiny view toolkit: auto-escaping html`` templates, layout, formatting.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));

const flat = (v) => {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(flat).join('');
  return esc(v);
};
export const html = (strings, ...vals) => raw(strings.reduce((out, s, i) => out + s + (i < vals.length ? flat(vals[i]) : ''), ''));

export const money = (n, cur = 'NGN') => (n == null || n === '' ? '—'
  : new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n));

export const date = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!d) return '—';
  const x = new Date(d.length === 10 ? `${d}T12:00:00` : d);
  return isNaN(x) ? d : x.toLocaleDateString('en-GB', opts);
};
export const dateTime = (d) => {
  if (!d) return '—';
  const x = new Date(d.includes('T') || d.includes('Z') ? d : d.replace(' ', 'T') + 'Z');
  return isNaN(x) ? d : x.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
export const daysUntil = (d) => (d ? Math.ceil((new Date(`${d.slice(0, 10)}T12:00:00`) - Date.now()) / 864e5) : null);

export const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT@9..144,300..600,100&family=Figtree:wght@400;500;600;700&family=Pinyon+Script&display=swap';

export function page({ title, body, user, nav = [], current = '', flash = '', bodyClass = '' }) {
  return html`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="robots" content="noindex" />
  <title>${title} · Diday</title>
  <link rel="icon" href="/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="${FONTS}" />
  <link rel="stylesheet" href="/static/dash.css?v=${V}" />
</head>
<body class="${bodyClass}">
  ${user ? html`
  <header class="bar">
    <a class="bar__brand" href="${user.role === 'admin' ? '/admin' : '/dashboard'}">Diday</a>
    <nav class="bar__nav">${nav.map(([href, label]) => html`<a href="${href}" class="${current === href ? 'is-on' : ''}">${label}</a>`)}</nav>
    <div class="bar__me"><span>${user.name}</span><form method="post" action="/logout"><button class="link">Sign out</button></form></div>
  </header>` : ''}
  <main class="main">
    ${flash ? html`<p class="flash">${flash}</p>` : ''}
    ${body}
  </main>
  <script src="/static/dash.js?v=${V}" defer></script>
</body>
</html>`.toString();
}

export const field = (label, name, value = '', { type = 'text', hint = '', required = false, attrs = '' } = {}) => html`
  <label class="field"><span>${label}${required ? html`<i>*</i>` : ''}</span>
    ${type === 'textarea'
      ? html`<textarea name="${name}" rows="4" ${raw(attrs)}>${value ?? ''}</textarea>`
      : html`<input type="${type}" name="${name}" value="${value ?? ''}" ${required ? raw('required') : ''} ${raw(attrs)} />`}
    ${hint ? html`<small>${hint}</small>` : ''}
  </label>`;

export const select = (label, name, options, value) => html`
  <label class="field"><span>${label}</span>
    <select name="${name}">${Object.entries(options).map(([v, l]) => html`<option value="${v}" ${v === value ? raw('selected') : ''}>${l}</option>`)}</select>
  </label>`;

export const stat = (label, value, sub = '') => html`<div class="stat"><small>${label}</small><b>${value}</b>${sub ? html`<span>${sub}</span>` : ''}</div>`;

export const csv = (rows) => rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
