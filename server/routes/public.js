// Guest-facing: wedding sites, passes, calendar files, and the RSVP / wishes API.
import express from 'express';
import { all, one, run, getWedding, PACKAGE_FEATURES } from '../db.js';
import { limit } from '../auth.js';
import { renderWedding, renderPass, eventIcs } from '../templates/render.js';
import { page, html } from '../views/ui.js';

export const publicApi = express.Router();
export const siteRouter = express.Router();

const origin = (req) => `${req.protocol}://${req.get('host')}`;
const canPreview = (req, w) => req.user?.role === 'admin' || (req.user?.role === 'couple' && req.user.wedding_id === w.id);
const visible = (req, w) => w && (w.status === 'published' || canPreview(req, w));
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

const notFound = (res) => res.status(404).send(page({
  title: 'Not found',
  body: html`<div class="center"><p class="brand-script">Diday</p><h1>We couldn't find that wedding.</h1><p class="muted">Check the link with the couple, or <a href="/">visit Diday</a>.</p></div>`,
}));

/* ───────── API ───────── */
publicApi.post('/w/:slug/rsvp', (req, res) => {
  const w = getWedding('slug', req.params.slug);
  if (!visible(req, w)) return res.status(404).json({ error: 'Wedding not found.' });
  if (!limit(`rsvp:${req.ip}`, 20, 60 * 60e3)) return res.status(429).json({ error: 'Too many replies from this device. Please try later.' });
  const b = req.body || {};
  const name = clip(b.name, 120);
  if (!name) return res.status(400).json({ error: 'Please add your name.' });
  const guest = b.token ? one('SELECT * FROM guests WHERE wedding_id = ? AND token = ?', w.id, String(b.token)) : null;
  const attending = String(b.attending) === '1' ? 1 : 0;
  const max = guest ? guest.party_size : 10;
  const size = attending ? Math.min(max, Math.max(1, parseInt(b.party_size, 10) || 1)) : 0;
  run('INSERT INTO rsvps (wedding_id, guest_id, name, attending, party_size, phone, message) VALUES (?,?,?,?,?,?,?)',
    w.id, guest?.id ?? null, name, attending, size, clip(b.phone, 40) || null, clip(b.message, 1000) || null);
  res.json({ ok: true });
});

publicApi.post('/w/:slug/wish', (req, res) => {
  const w = getWedding('slug', req.params.slug);
  if (!visible(req, w) || !PACKAGE_FEATURES[w.package].wishes) return res.status(404).json({ error: 'Wedding not found.' });
  if (!limit(`wish:${req.ip}`, 10, 60 * 60e3)) return res.status(429).json({ error: 'Too many wishes from this device. Please try later.' });
  const name = clip(req.body?.name, 80), message = clip(req.body?.message, 600);
  if (!name || !message) return res.status(400).json({ error: 'Please add your name and a wish.' });
  run('INSERT INTO wishes (wedding_id, name, message) VALUES (?,?,?)', w.id, name, message);
  res.json({ ok: true, wish: { name, message } });
});

/* ───────── Our designs: live samples of every template ───────── */
const SAMPLES = [
  ['sample-ivory', 'Ivory', 'A letterpress invitation suite. Guests break the seal, open the envelope and find each card laid out on the table.'],
  ['sample-ivory?layout=book', 'Ivory booklet', 'The same invitation as a little book. Guests turn the pages one by one.'],
  ['sample-midnight', 'Midnight', 'An evening under string lights. Made for receptions, parties and anything after dark.'],
  ['sample-adire', 'Adire', 'Indigo and cream, with patterns inspired by Yoruba resist-dyed cloth. Beautiful for traditional weddings.'],
];
siteRouter.get(['/templates', '/designs'], (req, res) => {
  const wa = (name) => `https://wa.me/2347059044266?text=${encodeURIComponent(`Hi Diday, I love the ${name} design. Our wedding date is `)}`;
  res.send(page({
    title: 'Our designs', bodyClass: 'designs',
    body: html`
      <div class="designs__head"><a class="brand-script" href="/">Diday</a><h1>Our designs</h1><p class="muted">Three templates, each made personal with your photos, colours, words and music. Tap around: they work like the real thing.</p></div>
      <div class="designs__grid">${SAMPLES.map(([slug, name, blurb]) => html`
        <article class="design">
          <div class="design__phone"><iframe src="/${slug}${slug.includes('?') ? '&' : '?'}embed=1" title="${name} sample" loading="lazy"></iframe></div>
          <h2>${name}</h2><p class="muted">${blurb}</p>
          <div class="design__actions"><a class="btn" href="${wa(name)}" target="_blank" rel="noopener">I want this design</a><a class="btn btn--line" href="/${slug}" target="_blank">Open full screen</a></div>
        </article>`)}</div>
      <p class="designs__foot muted">Every design comes with three cover layouts and any accent colour. <a href="/#prices">See prices</a></p>`,
  }));
});

/* ───────── Sites ───────── */
siteRouter.get('/:slug', (req, res, next) => {
  const w = getWedding('slug', req.params.slug);
  if (!w) return next();
  if (!visible(req, w)) return notFound(res);
  const f = PACKAGE_FEATURES[w.package];
  const guest = f.guestLinks && req.query.g ? one('SELECT * FROM guests WHERE wedding_id = ? AND token = ?', w.id, String(req.query.g)) : null;
  res.set('Cache-Control', 'no-store');
  res.send(renderWedding({
    w, guest, origin: origin(req), embed: req.query.embed != null,
    forceLayout: w.content?.sample && ['book', 'cards'].includes(req.query.layout) ? req.query.layout : null,
    preview: w.status !== 'published' || req.query.preview != null,
    events: all('SELECT * FROM events WHERE wedding_id = ? ORDER BY starts_at, sort', w.id),
    photos: all('SELECT * FROM photos WHERE wedding_id = ? ORDER BY sort, id', w.id),
    wishes: f.wishes ? all('SELECT name, message FROM wishes WHERE wedding_id = ? AND approved = 1 ORDER BY created_at DESC LIMIT 200', w.id) : [],
  }));
});

siteRouter.get('/:slug/pass/:token', (req, res, next) => {
  const w = getWedding('slug', req.params.slug);
  if (!w) return next();
  if (!visible(req, w) || !PACKAGE_FEATURES[w.package].passes) return notFound(res);
  const guest = one('SELECT * FROM guests WHERE wedding_id = ? AND token = ?', w.id, req.params.token);
  if (!guest) return notFound(res);
  const checkedIn = !!one('SELECT 1 FROM checkins WHERE guest_id = ?', guest.id);
  res.set('Cache-Control', 'no-store');
  res.send(renderPass({ w, guest, origin: origin(req), checkedIn }));
});

siteRouter.get('/:slug/event/:eid.ics', (req, res, next) => {
  const w = getWedding('slug', req.params.slug);
  if (!w) return next();
  if (!visible(req, w)) return notFound(res);
  const e = one('SELECT * FROM events WHERE id = ? AND wedding_id = ?', +req.params.eid, w.id);
  if (!e || !e.starts_at) return notFound(res);
  res.type('text/calendar').attachment(`${w.slug}-${e.id}.ics`).send(eventIcs(w, e, origin(req)));
});
