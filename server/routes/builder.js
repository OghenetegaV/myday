// Visual website builder for the Diday team.
//   GET  /admin/w/:id/builder          the editor
//   POST /admin/w/:id/builder/preview  render unsaved changes (live preview)
//   POST /admin/w/:id/builder/save     validate and save
import express from 'express';
import { all, one, run, getWedding, slugify, RESERVED, PACKAGE_FEATURES, REVISIONS, TEMPLATES, SECTIONS, SECTION_IDS, HERO_LAYOUTS, sectionOrder } from '../db.js';
import { renderWedding } from '../templates/render.js';
import { esc, FONTS, V } from '../views/ui.js';

export const builderRouter = express.Router({ mergeParams: true });

builderRouter.use((req, res, next) => {
  const w = getWedding('id', +req.params.id);
  if (!w) return res.status(404).send('Wedding not found');
  req.w = w;
  next();
});

const PACKAGES = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };
const clip = (s, n) => String(s ?? '').slice(0, n);
const hex = (h) => (/^#[0-9a-f]{6}$/i.test(h || '') ? h.toLowerCase() : '');
const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : '');

/** Turns whatever the editor sends into safe, well-formed wedding data. */
function clean(input, w) {
  const b = input || {};
  const c = b.content || {};
  const template = TEMPLATES[b.template] ? b.template : w.template;
  const pkg = PACKAGES[b.package] ? b.package : w.package;
  const content = {
    ...w.content, // keeps music_file, sample, anything the editor doesn't touch
    welcome: clip(c.welcome, 1200), quote: clip(c.quote, 300), quote_by: clip(c.quote_by, 80),
    story: clip(c.story, 6000), dress_code: clip(c.dress_code, 1200), asoebi_note: clip(c.asoebi_note, 1500),
    gifts: clip(c.gifts, 2000), travel: clip(c.travel, 3000), hashtag: clip(c.hashtag, 40),
    rsvp_deadline: day(c.rsvp_deadline), music: c.music !== false,
    asoebi_colours: (Array.isArray(c.asoebi_colours) ? c.asoebi_colours : []).slice(0, 6)
      .map((x) => ({ name: clip(x?.name, 30).trim(), hex: hex(x?.hex) })).filter((x) => x.name && x.hex),
    faq: (Array.isArray(c.faq) ? c.faq : []).slice(0, 15)
      .map((x) => ({ q: clip(x?.q, 160).trim(), a: clip(x?.a, 800).trim() })).filter((x) => x.q || x.a),
    titles: Object.fromEntries(Object.entries(c.titles || {}).filter(([k, v]) => SECTION_IDS.includes(k) && typeof v === 'string' && v.trim()).map(([k, v]) => [k, clip(v.trim(), 60)])),
    style: { accent: hex(c.style?.accent), hero: HERO_LAYOUTS[c.style?.hero] ? c.style.hero : 'full', layout: c.style?.layout === 'book' ? 'book' : 'cards' },
    sections: sectionOrder({ sections: Array.isArray(c.sections) ? c.sections : [] }),
  };
  return {
    partner1: clip(b.partner1, 60).trim() || w.partner1,
    partner2: clip(b.partner2, 60).trim() || w.partner2,
    wedding_date: day(b.wedding_date) || null,
    city: clip(b.city, 60).trim() || null,
    slug: slugify(b.slug || w.slug) || w.slug,
    template, package: pkg, content,
  };
}

const related = (w) => ({
  events: all('SELECT * FROM events WHERE wedding_id = ? ORDER BY starts_at, sort', w.id),
  photos: all('SELECT * FROM photos WHERE wedding_id = ? ORDER BY sort, id', w.id),
});

builderRouter.post('/preview', express.json({ limit: '200kb' }), (req, res) => {
  const w = req.w;
  const draft = { ...w, ...clean(req.body, w) };
  const { events, photos } = related(w);
  const wishes = all('SELECT name, message FROM wishes WHERE wedding_id = ? AND approved = 1 ORDER BY created_at DESC LIMIT 6', w.id);
  res.set('Cache-Control', 'no-store').type('html').send(renderWedding({
    w: draft, events, photos, wishes, guest: null, origin: `${req.protocol}://${req.get('host')}`, preview: true, edit: true,
  }));
});

builderRouter.post('/save', express.json({ limit: '200kb' }), (req, res) => {
  const w = req.w;
  const d = clean(req.body, w);
  if (RESERVED.has(d.slug)) return res.status(400).json({ error: 'That web address is reserved. Try another.' });
  if (one('SELECT id FROM weddings WHERE slug = ? AND id != ?', d.slug, w.id)) return res.status(400).json({ error: `“${d.slug}” is already used by another wedding.` });
  run(`UPDATE weddings SET partner1=?, partner2=?, wedding_date=?, city=?, slug=?, template=?, package=?, content=?,
       revisions_included = CASE WHEN package != ? THEN ? ELSE revisions_included END, updated_at=datetime('now') WHERE id=?`,
    d.partner1, d.partner2, d.wedding_date, d.city, d.slug, d.template, d.package, JSON.stringify(d.content), d.package, REVISIONS[d.package], w.id);
  res.json({ ok: true, slug: d.slug, savedAt: new Date().toISOString() });
});

builderRouter.get('/', (req, res) => {
  const w = req.w;
  const { events, photos } = related(w);
  const state = {
    id: w.id, status: w.status,
    partner1: w.partner1, partner2: w.partner2, wedding_date: w.wedding_date || '', city: w.city || '', slug: w.slug,
    template: w.template, package: w.package,
    content: { ...w.content, sections: sectionOrder(w.content), style: { hero: 'full', accent: '', ...(w.content.style || {}) }, titles: w.content.titles || {}, faq: w.content.faq || [], asoebi_colours: w.content.asoebi_colours || [] },
  };
  const meta = {
    base: `/admin/w/${w.id}`, host: req.get('host'),
    sections: SECTIONS, templates: TEMPLATES, heroes: HERO_LAYOUTS, packages: PACKAGES, features: PACKAGE_FEATURES,
    events: events.map((e) => ({ id: e.id, title: e.title, starts_at: e.starts_at, venue: e.venue })),
    cover: photos.find((p) => p.kind === 'cover')?.file || null,
    gallery: photos.filter((p) => p.kind === 'gallery').map((p) => p.file),
  };
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  res.send(`<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>Builder · ${esc(w.partner1)} & ${esc(w.partner2)} · Diday</title>
  <link rel="icon" href="/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="${FONTS}" />
  <link rel="stylesheet" href="/static/dash.css?v=${V}" />
  <link rel="stylesheet" href="/static/builder.css?v=${V}" />
</head>
<body class="builder">
  <div id="app"></div>
  <script type="application/json" id="state">${json(state)}</script>
  <script type="application/json" id="meta">${json(meta)}</script>
  <script src="/static/builder.js?v=${V}" defer></script>
</body></html>`);
});
