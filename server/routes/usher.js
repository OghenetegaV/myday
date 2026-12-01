// Ushers at the door: PIN sign-in, camera scanner, manual lookup. Premium weddings only.
import express from 'express';
import { all, one, run, getWedding, PACKAGE_FEATURES } from '../db.js';
import { startSession, limit } from '../auth.js';
import { page, html, V } from '../views/ui.js';

export const usherRouter = express.Router();

const findWedding = (req, res, next) => {
  const w = getWedding('slug', req.params.slug);
  if (!w || !PACKAGE_FEATURES[w.package].passes) return res.status(404).send(page({ title: 'Not found', body: html`<div class="center"><h1>Check-in isn't set up for this wedding.</h1></div>` }));
  req.w = w;
  next();
};
const isUsher = (req) => req.usherWeddingId === req.w.id || req.user?.role === 'admin' || (req.user?.role === 'couple' && req.user.wedding_id === req.w.id);

usherRouter.get('/:slug', findWedding, (req, res) => {
  const w = req.w;
  if (!isUsher(req)) {
    return res.send(page({
      title: 'Usher sign in', bodyClass: 'usher',
      body: html`<div class="center">
        <p class="brand-script">Diday</p>
        <h1>${w.partner1} &amp; ${w.partner2}</h1>
        <p class="muted">Door check-in</p>
        <form method="post" action="/checkin/${w.slug}" class="card pinform">
          <label class="field"><span>Usher PIN</span><input name="pin" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" required autofocus /></label>
          ${req.query.msg ? html`<p class="no">${req.query.msg}</p>` : ''}
          <button class="btn">Start checking in</button>
        </form></div>`,
    }));
  }
  res.send(page({
    title: 'Check-in', bodyClass: 'usher',
    body: html`
      <div class="scanner" data-slug="${w.slug}">
        <header class="scanner__head"><div><b>${w.partner1} &amp; ${w.partner2}</b><span id="counts">…</span></div></header>
        <div class="scanner__view">
          <video id="cam" playsinline muted></video>
          <div class="scanner__frame"></div>
          <button class="btn" id="startCam">Start camera</button>
        </div>
        <div class="result" id="result" hidden></div>
        <form class="lookup" id="lookup"><input type="search" id="q" placeholder="Or search a guest by name" autocomplete="off" /></form>
        <ul class="matches" id="matches"></ul>
      </div>
      <script src="/static/vendor/jsQR.js?v=${V}" defer></script>
      <script src="/static/usher.js?v=${V}" defer></script>`,
  }));
});

usherRouter.post('/:slug', findWedding, (req, res) => {
  const key = `pin:${req.ip}:${req.w.id}`;
  if (!limit(key, 8, 10 * 60e3)) return res.redirect(`/checkin/${req.w.slug}?msg=${encodeURIComponent('Too many tries. Wait a few minutes.')}`);
  if (String(req.body.pin || '').trim() !== req.w.usher_pin) return res.redirect(`/checkin/${req.w.slug}?msg=${encodeURIComponent('That PIN is not right.')}`);
  startSession(res, { usherWeddingId: req.w.id });
  res.redirect(`/checkin/${req.w.slug}`);
});

/* JSON API used by the scanner */
export const usherApi = express.Router();
usherApi.use('/:slug', findWedding, (req, res, next) => (isUsher(req) ? next() : res.status(401).json({ error: 'Sign in with the usher PIN.' })));

const counts = (wid) => {
  const g = one('SELECT COUNT(*) n, COALESCE(SUM(party_size), 0) p FROM guests WHERE wedding_id = ?', wid);
  const a = one('SELECT COUNT(DISTINCT c.guest_id) n, COALESCE(SUM(g.party_size), 0) p FROM (SELECT DISTINCT guest_id FROM checkins WHERE wedding_id = ?) c JOIN guests g ON g.id = c.guest_id', wid);
  return { invitations: g.n, people: g.p, arrived: a.n, arrivedPeople: a.p };
};

usherApi.get('/:slug/counts', (req, res) => res.json(counts(req.w.id)));

usherApi.post('/:slug/scan', (req, res) => {
  const w = req.w;
  const raw = String(req.body.code || req.body.token || '');
  const tok = (raw.match(/\/pass\/([A-Za-z0-9_-]{6,})/) || [, raw.trim()])[1];
  const g = one('SELECT * FROM guests WHERE wedding_id = ? AND token = ?', w.id, tok);
  if (!g) return res.json({ status: 'unknown', counts: counts(w.id) });
  const prev = one('SELECT MIN(created_at) first_at, COUNT(*) n FROM checkins WHERE guest_id = ?', g.id);
  run('INSERT INTO checkins (wedding_id, guest_id, method) VALUES (?, ?, ?)', w.id, g.id, req.body.method === 'manual' ? 'manual' : 'scan');
  res.json({
    status: prev.n ? 'duplicate' : 'ok',
    guest: { name: g.name, party_size: g.party_size, table_no: g.table_no },
    firstAt: prev.first_at, counts: counts(w.id),
  });
});

usherApi.get('/:slug/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rows = all(`SELECT g.name, g.party_size, g.table_no, g.token, (SELECT MIN(created_at) FROM checkins c WHERE c.guest_id = g.id) checked_at
    FROM guests g WHERE g.wedding_id = ? AND g.name LIKE ? ORDER BY g.name LIMIT 12`, req.w.id, `%${q}%`);
  res.json(rows);
});
