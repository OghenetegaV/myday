// Diday team: all weddings at a glance, and creating new ones.
import express from 'express';
import { all, one, run, pin, slugify, RESERVED, REVISIONS, TEMPLATES } from '../db.js';
import { page, html, raw, field, select, stat, money, date, daysUntil } from '../views/ui.js';
import { PACKAGES as PRICE_LIST } from '../../src/config.js';

const PACKAGES = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };
const DELIVERY_DAYS = { basic: 3, standard: 5, premium: 10 };
const NAV = [['/admin', 'Weddings'], ['/admin/weddings/new', 'New wedding']];

const addWorkingDays = (n) => {
  const d = new Date();
  while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6 !== 0) n--; }
  return d.toISOString().slice(0, 10);
};

export const adminRouter = express.Router();

adminRouter.get('/', (req, res) => {
  const filter = req.query.show || 'active';
  const ws = all(`SELECT w.*,
      (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.wedding_id = w.id AND p.currency = w.currency) paid,
      (SELECT COUNT(*) FROM rsvps r WHERE r.wedding_id = w.id AND r.attending = 1) coming,
      (SELECT COUNT(*) FROM rsvps r WHERE r.wedding_id = w.id) replies
    FROM weddings w ORDER BY COALESCE(w.wedding_date, '9999') ASC`);
  const today = new Date().toISOString().slice(0, 10);
  const shown = ws.filter((w) => filter === 'all' || (filter === 'past' ? (w.wedding_date && w.wedding_date < today) : !(w.wedding_date && w.wedding_date < today)));

  const dueSoon = ws.filter((w) => w.status === 'draft' && w.delivery_due && daysUntil(w.delivery_due) <= 3);
  const outstanding = ws.filter((w) => w.price && w.currency === 'NGN').reduce((s, w) => s + Math.max(0, w.price - w.paid), 0);
  const expiring = ws.filter((w) => w.hosting_expires && daysUntil(w.hosting_expires) <= 30 && daysUntil(w.hosting_expires) >= 0);

  res.send(page({
    title: 'Weddings', user: req.user, nav: NAV, current: '/admin', flash: req.query.msg,
    body: html`
      <div class="whead"><div><h1>Weddings</h1><p class="meta">${ws.length} in total</p></div>
        <div class="whead__actions"><a class="btn" href="/admin/weddings/new">New wedding</a></div></div>
      <div class="stats">
        ${stat('Live sites', ws.filter((w) => w.status === 'published').length)}
        ${stat('In progress', ws.filter((w) => w.status === 'draft').length)}
        ${stat('Due within 3 days', dueSoon.length, dueSoon.map((w) => w.partner1).join(', '))}
        ${stat('Outstanding (₦)', money(outstanding, 'NGN'))}
        ${expiring.length ? stat('Hosting renewals soon', expiring.length, expiring.map((w) => w.partner1).join(', ')) : ''}
      </div>
      <nav class="tabs tabs--small">${[['active', 'Upcoming'], ['past', 'Past'], ['all', 'All']].map(([k, l]) => html`<a href="?show=${k}" class="${filter === k ? 'is-on' : ''}">${l}</a>`)}</nav>
      <div class="table-wrap"><table class="table table--click">
        <thead><tr><th>Couple</th><th>Wedding</th><th>Package</th><th>Status</th><th>Delivery</th><th>Paid</th><th>RSVPs</th></tr></thead>
        <tbody>${shown.length ? shown.map((w) => {
          const dd = daysUntil(w.delivery_due);
          return html`<tr data-href="/admin/w/${w.id}">
            <td><a href="/admin/w/${w.id}"><b>${w.partner1} &amp; ${w.partner2}</b></a><small>/${w.slug}${w.client_name ? ` · ${w.client_name}` : ''}</small></td>
            <td>${date(w.wedding_date)}${w.city ? html`<small>${w.city}</small>` : ''}</td>
            <td>${PACKAGES[w.package]}<small>${TEMPLATES[w.template].split(' — ')[0]}</small></td>
            <td><span class="pill pill--${w.status}">${w.status === 'published' ? 'Live' : 'Draft'}</span></td>
            <td>${w.status === 'published' ? html`<span class="muted">Delivered</span>` : w.delivery_due ? html`<span class="${dd < 0 ? 'no' : dd <= 2 ? 'warn-text' : ''}">${date(w.delivery_due)}</span><small>${dd < 0 ? `${-dd} days late` : `${dd} days left`}</small>` : '—'}</td>
            <td>${money(w.paid, w.currency)}<small>${w.price ? (w.paid >= w.price ? 'Paid in full' : `of ${money(w.price, w.currency)}`) : 'No price set'}</small></td>
            <td>${w.replies}<small>${w.coming} coming</small></td>
          </tr>`; }) : html`<tr><td colspan="7" class="empty">Nothing here yet. <a href="/admin/weddings/new">Create the first wedding</a>.</td></tr>`}</tbody>
      </table></div>`,
  }));
});

adminRouter.get('/weddings/new', (req, res) => {
  res.send(page({
    title: 'New wedding', user: req.user, nav: NAV, current: '/admin/weddings/new', flash: req.query.msg,
    body: html`
      <div class="whead"><div><a class="back" href="/admin">All weddings</a><h1>New wedding</h1><p class="meta">You can change everything later.</p></div></div>
      <form class="card" method="post" action="/admin/weddings">
        <h2>The couple</h2>
        <div class="grid3">
          ${field('First name', 'partner1', '', { required: true, hint: 'e.g. Bisola' })}
          ${field('Second name', 'partner2', '', { required: true, hint: 'e.g. Tunde' })}
          ${field('Wedding date', 'wedding_date', '', { type: 'date' })}
          ${field('City', 'city', '')}
          ${select('Package', 'package', PACKAGES, 'standard')}
          ${select('Template', 'template', TEMPLATES, 'ivory')}
        </div>
        <h2>Client</h2>
        <div class="grid3">
          ${field('Client name', 'client_name', '')}
          ${field('Phone / WhatsApp', 'client_phone', '')}
          ${field('Email', 'client_email', '', { type: 'email' })}
        </div>
        <p class="hint">The price and delivery date are filled in from the package. Adjust them on the next screen if needed.</p>
        <button class="btn">Create wedding</button>
      </form>`,
  }));
});

adminRouter.post('/weddings', (req, res) => {
  const b = req.body;
  if (!b.partner1?.trim() || !b.partner2?.trim()) return res.redirect('/admin/weddings/new?msg=' + encodeURIComponent('Both names are needed.'));
  const pkg = PACKAGES[b.package] ? b.package : 'standard';
  let base = slugify(`${b.partner1}-and-${b.partner2}`) || 'wedding';
  if (RESERVED.has(base)) base += '-wedding';
  let slug = base, i = 2;
  while (one('SELECT id FROM weddings WHERE slug = ?', slug)) slug = `${base}-${i++}`;
  const price = PRICE_LIST.find((p) => p.id === pkg)?.launch ?? null;
  const r = run(`INSERT INTO weddings (slug, template, package, partner1, partner2, wedding_date, city, usher_pin, client_name, client_phone, client_email, price, currency, delivery_due, revisions_included, content)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'NGN', ?, ?, ?)`,
    slug, TEMPLATES[b.template] ? b.template : 'ivory', pkg, b.partner1.trim(), b.partner2.trim(), b.wedding_date || null, b.city || null, pin(),
    b.client_name || null, b.client_phone || null, b.client_email || null, price, addWorkingDays(DELIVERY_DAYS[pkg]), REVISIONS[pkg],
    JSON.stringify({ music: true, welcome: "We can't wait to celebrate with you. Everything you need is on this page." }));
  res.redirect(`/admin/w/${r.lastInsertRowid}/content?msg=${encodeURIComponent('Wedding created. Add the details, events and photos, then publish.')}`);
});

export { raw };
