// The workspace for one wedding. Mounted twice:
//   /admin/w/:id   — Diday team: everything
//   /dashboard     — the couple: RSVPs, wishes, guests and check-in for their package
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { db, one, all, run, token, pin, getWedding, slugify, RESERVED, PACKAGE_FEATURES, REVISIONS, TEMPLATES } from '../db.js';
import { hashPassword } from '../auth.js';
import { page, html, raw, field, select, stat, money, date, dateTime, daysUntil, csv } from '../views/ui.js';
import { UPLOADS } from '../paths.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 16 * 1024 * 1024, files: 30 } });

const PACKAGES = { basic: 'Basic', standard: 'Standard', premium: 'Premium' };
const CURRENCIES = { NGN: 'NGN ₦', USD: 'USD $', GBP: 'GBP £', EUR: 'EUR €', CAD: 'CAD $', GHS: 'GHS ₵' };

export function weddingRouter({ role }) {
  const r = express.Router({ mergeParams: true });
  const isAdmin = role === 'admin';

  // Resolve the wedding for this request
  r.use((req, res, next) => {
    const id = isAdmin ? +req.params.id : req.user.wedding_id;
    const w = id && getWedding('id', id);
    if (!w) return res.status(404).send(page({ title: 'Not found', user: req.user, body: html`<h1>Wedding not found</h1>` }));
    req.w = w;
    req.f = PACKAGE_FEATURES[w.package];
    req.base = isAdmin ? `/admin/w/${w.id}` : '/dashboard';
    next();
  });
  const adminOnly = (req, res, next) => (isAdmin ? next() : res.status(403).send('Only the Diday team can change this.'));

  const tabsFor = (req) => {
    const f = req.f;
    const t = [['', 'Overview']];
    if (isAdmin) t.push(['/builder', 'Builder'], ['/content', 'Content form'], ['/events', 'Events'], ['/photos', 'Photos']);
    if (isAdmin || f.passes) t.push(['/guests', 'Guests']);
    t.push(['/rsvps', 'RSVPs']);
    if (f.wishes) t.push(['/wishes', 'Wishes']);
    if (f.passes) t.push(['/checkin', 'Check-in']);
    if (isAdmin) t.push(['/payments', 'Payments'], ['/access', 'Access']);
    return t;
  };

  const shell = (req, tab, body) => {
    const w = req.w;
    const nav = isAdmin ? [['/admin', 'Weddings'], ['/admin/weddings/new', 'New wedding']] : [];
    return page({
      title: `${w.partner1} & ${w.partner2}`, user: req.user, nav, flash: req.query.msg,
      body: html`
        <div class="whead">
          <div>
            ${isAdmin ? html`<a class="back" href="/admin">All weddings</a>` : ''}
            <h1>${w.partner1} <span class="amp">&amp;</span> ${w.partner2}</h1>
            <p class="meta">
              <span class="pill pill--${w.status}">${w.status === 'published' ? 'Live' : 'Draft'}</span>
              <span>${PACKAGES[w.package]}</span><span>${TEMPLATES[w.template].split(' — ')[0]} template</span>
              <span>${date(w.wedding_date)}</span>${w.city ? html`<span>${w.city}</span>` : ''}
            </p>
          </div>
          <div class="whead__actions">
            <a class="btn btn--line" href="/${w.slug}${w.status === 'published' ? '' : '?preview=1'}" target="_blank" rel="noopener">${w.status === 'published' ? 'View site' : 'Preview'}</a>
            ${isAdmin ? html`<a class="btn btn--line" href="${req.base}/builder">Open builder</a>` : ''}
            ${isAdmin ? html`<form method="post" action="${req.base}/publish"><button class="btn">${w.status === 'published' ? 'Unpublish' : 'Publish'}</button></form>` : ''}
          </div>
        </div>
        <nav class="tabs">${tabsFor(req).map(([p, l]) => html`<a href="${req.base}${p}" class="${tab === p ? 'is-on' : ''}">${l}</a>`)}</nav>
        <section class="panel">${body}</section>`,
    });
  };
  const back = (req, res, path, msg) => res.redirect(`${req.base}${path}?msg=${encodeURIComponent(msg)}`);
  const touch = (id) => run("UPDATE weddings SET updated_at = datetime('now') WHERE id = ?", id);

  /* ───────── Overview ───────── */
  r.get('/', (req, res) => {
    const w = req.w;
    const rs = one('SELECT COUNT(*) n, SUM(attending) yes, SUM(CASE WHEN attending = 1 THEN party_size ELSE 0 END) people FROM rsvps WHERE wedding_id = ?', w.id);
    const guests = one('SELECT COUNT(*) n, SUM(party_size) people FROM guests WHERE wedding_id = ?', w.id);
    const checked = one('SELECT COUNT(DISTINCT guest_id) n FROM checkins WHERE wedding_id = ?', w.id);
    const paid = one('SELECT COALESCE(SUM(amount), 0) s FROM payments WHERE wedding_id = ? AND currency = ?', w.id, w.currency).s;
    const wishes = one('SELECT COUNT(*) n FROM wishes WHERE wedding_id = ?', w.id).n;
    const days = daysUntil(w.wedding_date);
    const link = `${req.protocol}://${req.get('host')}/${w.slug}`;
    res.send(shell(req, '', html`
      <div class="stats">
        ${stat('Wedding in', days == null ? '—' : days >= 0 ? `${days} days` : 'Done', date(w.wedding_date))}
        ${stat('Replies', rs.n || 0, `${rs.yes || 0} coming · ${rs.people || 0} people`)}
        ${req.f.passes ? stat('Guest list', guests.n || 0, `${guests.people || 0} people · ${checked.n || 0} checked in`) : ''}
        ${req.f.wishes ? stat('Wishes', wishes) : ''}
        ${isAdmin ? stat('Paid', money(paid, w.currency), w.price ? `of ${money(w.price, w.currency)}` : 'price not set') : ''}
      </div>
      <div class="card">
        <h2>Share the website</h2>
        <div class="copyrow"><input readonly value="${link}" /><button class="btn btn--line" data-copy="${link}">Copy link</button>
          <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`You're invited to the wedding of ${w.partner1} & ${w.partner2}. Everything you need is here: ${link}`)}">Share on WhatsApp</a></div>
        ${w.status !== 'published' ? html`<p class="hint">The site is still a draft. Guests will see it once it's published.</p>` : ''}
      </div>
      ${isAdmin ? html`
      <form class="card" method="post" action="${req.base}/client">
        <h2>Client and delivery</h2>
        <div class="grid3">
          ${field('Client name', 'client_name', w.client_name)}
          ${field('Phone / WhatsApp', 'client_phone', w.client_phone)}
          ${field('Email', 'client_email', w.client_email, { type: 'email' })}
          ${field('Agreed price', 'price', w.price, { type: 'number', attrs: 'min="0" step="1"' })}
          ${select('Currency', 'currency', CURRENCIES, w.currency)}
          ${field('Delivery due', 'delivery_due', w.delivery_due, { type: 'date', hint: w.delivery_due ? (daysUntil(w.delivery_due) >= 0 ? `${daysUntil(w.delivery_due)} days left` : 'Overdue') : '' })}
          ${field('Revisions used', 'revisions_used', w.revisions_used, { type: 'number', attrs: 'min="0"', hint: `${w.revisions_included} included with ${PACKAGES[w.package]}` })}
          ${field('Revisions included', 'revisions_included', w.revisions_included, { type: 'number', attrs: 'min="0"' })}
          ${field('Hosting expires', 'hosting_expires', w.hosting_expires, { type: 'date', hint: 'Set automatically to one year after first publishing' })}
        </div>
        ${field('Notes', 'notes', w.notes, { type: 'textarea' })}
        <button class="btn">Save client details</button>
      </form>` : html`
      <div class="card">
        <h2>Need a change?</h2>
        <p>Your package includes ${w.revisions_included} rounds of revisions (${w.revisions_used} used). Send us what you'd like changed.</p>
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/2347059044266?text=${encodeURIComponent(`Hi Diday, a change for ${w.partner1} & ${w.partner2}'s site (${link}): `)}">Message Diday on WhatsApp</a>
      </div>`}`));
  });

  r.post('/client', adminOnly, (req, res) => {
    const b = req.body;
    const n = (v) => (v === '' || v == null ? null : Math.max(0, Math.round(+v)));
    run(`UPDATE weddings SET client_name=?, client_phone=?, client_email=?, price=?, currency=?, delivery_due=?, revisions_used=?, revisions_included=?, hosting_expires=?, notes=?, updated_at=datetime('now') WHERE id=?`,
      b.client_name || null, b.client_phone || null, b.client_email || null, n(b.price), CURRENCIES[b.currency] ? b.currency : 'NGN',
      b.delivery_due || null, n(b.revisions_used) || 0, n(b.revisions_included) ?? 0, b.hosting_expires || null, b.notes || null, req.w.id);
    back(req, res, '', 'Client details saved.');
  });

  r.post('/publish', adminOnly, (req, res) => {
    const w = req.w;
    if (w.status === 'published') {
      run("UPDATE weddings SET status='draft', updated_at=datetime('now') WHERE id=?", w.id);
      return back(req, res, '', 'Unpublished. The site is hidden from guests.');
    }
    const firstTime = !w.published_at;
    const expires = w.hosting_expires || new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
    run(`UPDATE weddings SET status='published', published_at=COALESCE(published_at, datetime('now')), hosting_expires=?, updated_at=datetime('now') WHERE id=?`, expires, w.id);
    back(req, res, '', firstTime ? `Published. Hosting runs until ${date(expires)}.` : 'Published again.');
  });

  /* ───────── Content (admin) ───────── */
  r.get('/content', adminOnly, (req, res) => {
    const w = req.w, c = w.content;
    const colours = [...(c.asoebi_colours || []), {}, {}, {}].slice(0, 4);
    res.send(shell(req, '/content', html`
      <form class="card" method="post" action="${req.base}/content" enctype="multipart/form-data">
        <h2>The couple</h2>
        <div class="grid3">
          ${field('First name', 'partner1', w.partner1, { required: true })}
          ${field('Second name', 'partner2', w.partner2, { required: true })}
          ${field('Wedding date', 'wedding_date', w.wedding_date, { type: 'date' })}
          ${field('City', 'city', w.city)}
          ${field('Web address', 'slug', w.slug, { required: true, hint: `${req.get('host')}/${w.slug}` })}
          ${field('Hashtag', 'hashtag', c.hashtag, { hint: 'Optional, e.g. #BisTun27' })}
        </div>
        <div class="grid3">
          ${select('Package', 'package', PACKAGES, w.package)}
          ${select('Template', 'template', Object.fromEntries(Object.entries(TEMPLATES)), w.template)}
          ${field('RSVP by', 'rsvp_deadline', c.rsvp_deadline, { type: 'date' })}
        </div>
        <h2>Words</h2>
        ${field('Welcome note', 'welcome', c.welcome, { type: 'textarea', hint: 'A short line or two at the top of the site.' })}
        ${field('Dress code', 'dress_code', c.dress_code, { type: 'textarea' })}
        <div class="${req.f.story ? '' : 'locked'}">
          ${field('Our story', 'story', c.story, { type: 'textarea', hint: req.f.story ? 'Leave a blank line between paragraphs.' : 'Standard and Premium only.' })}
          ${field('Gifts', 'gifts', c.gifts, { type: 'textarea', hint: req.f.gifts ? 'Registry links or account details.' : 'Standard and Premium only.' })}
          ${field('Aso-ebi details', 'asoebi_note', c.asoebi_note, { type: 'textarea', hint: req.f.asoebi ? 'Fabric, price, who to contact, deadline.' : 'Standard and Premium only.' })}
          <div class="colours-edit"><span class="field__label">Colours</span>
            ${colours.map((x, i) => html`<div class="colour-row"><input type="color" name="colour_hex_${i}" value="${x.hex || '#ffffff'}" /><input name="colour_name_${i}" placeholder="Name, e.g. Navy" value="${x.name || ''}" /></div>`)}
            <small>Leave a name empty to skip that colour.</small>
          </div>
          <label class="check"><input type="checkbox" name="music" ${c.music !== false ? raw('checked') : ''} /> Play background music (Standard and Premium)</label>
          ${field('Own music (MP3, optional)', 'music_file', '', { type: 'file', attrs: 'accept="audio/mpeg"', hint: c.music_file ? 'A custom song is uploaded. Upload another to replace it.' : 'Without one, the site uses the Diday piano piece.' })}
        </div>
        <button class="btn">Save content</button>
      </form>`));
  });

  r.post('/content', adminOnly, upload.single('music_file'), async (req, res) => {
    const w = req.w, b = req.body;
    let slug = slugify(b.slug || `${b.partner1}-and-${b.partner2}`);
    if (!slug || RESERVED.has(slug)) return back(req, res, '/content', 'That web address is reserved. Try another.');
    const taken = one('SELECT id FROM weddings WHERE slug = ? AND id != ?', slug, w.id);
    if (taken) return back(req, res, '/content', `${slug} is already used by another wedding.`);
    const colours = [0, 1, 2, 3].map((i) => ({ name: (b[`colour_name_${i}`] || '').trim(), hex: b[`colour_hex_${i}`] })).filter((x) => x.name && /^#[0-9a-f]{6}$/i.test(x.hex));
    const content = {
      ...w.content,
      welcome: b.welcome || '', dress_code: b.dress_code || '', story: b.story || '', gifts: b.gifts || '',
      asoebi_note: b.asoebi_note || '', asoebi_colours: colours, rsvp_deadline: b.rsvp_deadline || '', hashtag: b.hashtag || '',
      music: b.music === 'on',
    };
    if (req.file && req.file.size) {
      const head = req.file.buffer.subarray(0, 3);
      const isMp3 = head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
      if (!isMp3) return back(req, res, '/content', 'That file is not an MP3.');
      const dir = join(UPLOADS, String(w.id));
      mkdirSync(dir, { recursive: true });
      const name = `${token(8)}.mp3`;
      writeFileSync(join(dir, name), req.file.buffer);
      content.music_file = `${w.id}/${name}`;
    }
    const pkg = PACKAGES[b.package] ? b.package : w.package;
    run(`UPDATE weddings SET partner1=?, partner2=?, wedding_date=?, city=?, slug=?, package=?, template=?, content=?, revisions_included=CASE WHEN package != ? THEN ? ELSE revisions_included END, updated_at=datetime('now') WHERE id=?`,
      b.partner1.trim(), b.partner2.trim(), b.wedding_date || null, b.city || null, slug, pkg,
      TEMPLATES[b.template] ? b.template : w.template, JSON.stringify(content), pkg, REVISIONS[pkg], w.id);
    back(req, res, '/content', 'Content saved.');
  });

  /* ───────── Events (admin) ───────── */
  r.get('/events', adminOnly, (req, res) => {
    const evs = all('SELECT * FROM events WHERE wedding_id = ? ORDER BY starts_at, sort', req.w.id);
    const edit = req.query.edit ? evs.find((e) => e.id === +req.query.edit) : null;
    const e = edit || {};
    res.send(shell(req, '/events', html`
      ${!req.f.multiEvents && evs.length > 1 ? html`<p class="warn">Basic shows one event. Upgrade to Standard to show all of them.</p>` : ''}
      <div class="list">${evs.length ? evs.map((x) => html`
        <div class="row">
          <div><b>${x.title}</b><span>${dateTime(x.starts_at)}${x.venue ? ` · ${x.venue}` : ''}</span></div>
          <div class="row__actions"><a class="btn btn--line btn--sm" href="?edit=${x.id}">Edit</a>
            <form method="post" action="${req.base}/events/${x.id}/delete" data-confirm="Delete this event?"><button class="btn btn--danger btn--sm">Delete</button></form></div>
        </div>`) : html`<p class="empty">No events yet. Add the first one below.</p>`}</div>
      <form class="card" method="post" action="${req.base}/events${edit ? `/${edit.id}` : ''}">
        <h2>${edit ? 'Edit event' : 'Add an event'}</h2>
        <div class="grid3">
          ${field('Title', 'title', e.title, { required: true, hint: 'e.g. Traditional engagement' })}
          ${field('Date and time', 'starts_at', e.starts_at, { type: 'datetime-local' })}
          ${field('Order', 'sort', e.sort ?? evs.length, { type: 'number' })}
          ${field('Venue', 'venue', e.venue)}
          ${field('Address', 'address', e.address, { hint: 'Used for the Google Maps link.' })}
          ${field('Dress', 'dress', e.dress)}
        </div>
        ${field('Notes', 'notes', e.notes, { type: 'textarea' })}
        <button class="btn">${edit ? 'Save event' : 'Add event'}</button> ${edit ? html`<a class="link" href="${req.base}/events">Cancel</a>` : ''}
      </form>`));
  });
  const eventArgs = (b) => [b.title.trim(), b.starts_at || null, b.venue || null, b.address || null, b.dress || null, b.notes || null, +b.sort || 0];
  r.post('/events', adminOnly, (req, res) => {
    run('INSERT INTO events (title, starts_at, venue, address, dress, notes, sort, wedding_id) VALUES (?,?,?,?,?,?,?,?)', ...eventArgs(req.body), req.w.id);
    touch(req.w.id); back(req, res, '/events', 'Event added.');
  });
  r.post('/events/:eid', adminOnly, (req, res) => {
    run('UPDATE events SET title=?, starts_at=?, venue=?, address=?, dress=?, notes=?, sort=? WHERE id=? AND wedding_id=?', ...eventArgs(req.body), +req.params.eid, req.w.id);
    touch(req.w.id); back(req, res, '/events', 'Event saved.');
  });
  r.post('/events/:eid/delete', adminOnly, (req, res) => {
    run('DELETE FROM events WHERE id=? AND wedding_id=?', +req.params.eid, req.w.id);
    back(req, res, '/events', 'Event deleted.');
  });

  /* ───────── Photos (admin) ───────── */
  r.get('/photos', adminOnly, (req, res) => {
    const ps = all('SELECT * FROM photos WHERE wedding_id = ? ORDER BY kind, sort, id', req.w.id);
    res.send(shell(req, '/photos', html`
      <form class="card" method="post" action="${req.base}/photos" enctype="multipart/form-data">
        <h2>Upload photos</h2>
        <p class="hint">JPEG, PNG or WebP. They're resized and cleaned of location data automatically.${req.f.gallery ? '' : ' Basic shows the cover photo only.'}</p>
        <div class="grid2">
          ${field('Cover photo', 'cover', '', { type: 'file', attrs: 'accept="image/*"' })}
          ${field('Gallery photos', 'gallery', '', { type: 'file', attrs: 'accept="image/*" multiple' })}
        </div>
        <button class="btn">Upload</button>
      </form>
      <div class="photos">${ps.map((p) => html`
        <figure class="${p.kind === 'cover' ? 'is-cover' : ''}">
          <img src="/uploads/${p.file}" alt="" loading="lazy" />
          <figcaption>${p.kind === 'cover' ? html`<b>Cover</b>` : html`<form method="post" action="${req.base}/photos/${p.id}/cover"><button class="link">Make cover</button></form>`}
            <form method="post" action="${req.base}/photos/${p.id}/delete" data-confirm="Delete this photo?"><button class="link link--danger">Delete</button></form></figcaption>
        </figure>`)}</div>`));
  });
  r.post('/photos', adminOnly, upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'gallery', maxCount: 30 }]), async (req, res) => {
    const w = req.w, dir = join(UPLOADS, String(w.id));
    mkdirSync(dir, { recursive: true });
    let n = 0;
    const save = async (file, kind) => {
      try {
        const name = `${token(8)}.webp`;
        const out = await sharp(file.buffer).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
        writeFileSync(join(dir, name), out.data);
        if (kind === 'cover') run("UPDATE photos SET kind='gallery' WHERE wedding_id=? AND kind='cover'", w.id);
        run('INSERT INTO photos (wedding_id, file, kind, width, height, sort) VALUES (?,?,?,?,?,?)', w.id, `${w.id}/${name}`, kind, out.info.width, out.info.height, Date.now() % 1e6);
        n++;
      } catch { /* not an image: skip */ }
    };
    for (const f of req.files?.cover || []) await save(f, 'cover');
    for (const f of req.files?.gallery || []) await save(f, 'gallery');
    touch(w.id); back(req, res, '/photos', n ? `${n} photo${n > 1 ? 's' : ''} uploaded.` : 'Nothing uploaded. Were those image files?');
  });
  r.post('/photos/:pid/cover', adminOnly, (req, res) => {
    run("UPDATE photos SET kind='gallery' WHERE wedding_id=? AND kind='cover'", req.w.id);
    run("UPDATE photos SET kind='cover' WHERE id=? AND wedding_id=?", +req.params.pid, req.w.id);
    back(req, res, '/photos', 'Cover photo changed.');
  });
  r.post('/photos/:pid/delete', adminOnly, (req, res) => {
    const p = one('SELECT * FROM photos WHERE id=? AND wedding_id=?', +req.params.pid, req.w.id);
    if (p) { run('DELETE FROM photos WHERE id=?', p.id); const f = join(UPLOADS, p.file); if (existsSync(f)) unlinkSync(f); }
    back(req, res, '/photos', 'Photo deleted.');
  });

  /* ───────── Guests ───────── */
  const canGuests = (req, res, next) => (isAdmin || req.f.passes ? next() : res.status(403).send('Guest lists are part of Premium.'));
  r.get('/guests', canGuests, (req, res) => {
    const w = req.w, origin = `${req.protocol}://${req.get('host')}`;
    const q = (req.query.q || '').trim();
    const gs = all(`SELECT g.*, (SELECT MIN(created_at) FROM checkins c WHERE c.guest_id = g.id) checked_at,
      (SELECT attending FROM rsvps r WHERE r.guest_id = g.id ORDER BY id DESC LIMIT 1) replied
      FROM guests g WHERE g.wedding_id = ? ${q ? 'AND g.name LIKE ?' : ''} ORDER BY g.name COLLATE NOCASE`, w.id, ...(q ? [`%${q}%`] : []));
    res.send(shell(req, '/guests', html`
      ${!req.f.guestLinks ? html`<p class="warn">Personal guest links and QR passes are part of Premium. You can still keep a list here.</p>` : ''}
      <div class="toolbar">
        <form method="get"><input type="search" name="q" value="${q}" placeholder="Search guests" /></form>
        <a class="btn btn--line" href="${req.base}/guests.csv">Download CSV</a>
      </div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Guest</th><th>Admits</th><th>Table</th><th>Reply</th><th>Arrived</th><th></th></tr></thead>
        <tbody>${gs.length ? gs.map((g) => {
          const link = `${origin}/${w.slug}?g=${g.token}`;
          const msg = `Dear ${g.name}, you're invited to the wedding of ${w.partner1} & ${w.partner2}. Your personal invitation: ${link}`;
          return html`<tr>
            <td><b>${g.name}</b>${g.phone ? html`<small>${g.phone}</small>` : ''}</td>
            <td>${g.party_size}</td><td>${g.table_no || '—'}</td>
            <td>${g.replied == null ? html`<span class="muted">No reply</span>` : g.replied ? html`<span class="ok">Coming</span>` : html`<span class="no">Not coming</span>`}</td>
            <td>${g.checked_at ? html`<span class="ok">${dateTime(g.checked_at)}</span>` : html`<span class="muted">—</span>`}</td>
            <td class="actions">${req.f.guestLinks ? html`
              <button class="link" data-copy="${link}">Copy link</button>
              <a class="link" target="_blank" rel="noopener" href="https://wa.me/${(g.phone || '').replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(msg)}">WhatsApp</a>
              ${req.f.passes ? html`<a class="link" target="_blank" rel="noopener" href="/${w.slug}/pass/${g.token}">Pass</a>` : ''}` : ''}
              <form method="post" action="${req.base}/guests/${g.id}/delete" data-confirm="Remove ${g.name}?"><button class="link link--danger">Remove</button></form></td>
          </tr>`; }) : html`<tr><td colspan="6" class="empty">No guests yet.</td></tr>`}</tbody>
      </table></div>
      <div class="grid2">
        <form class="card" method="post" action="${req.base}/guests">
          <h2>Add a guest</h2>
          ${field('Name', 'name', '', { required: true, hint: 'As it should appear on the invitation, e.g. Mr & Mrs Adeyemi' })}
          <div class="grid3">${field('Phone', 'phone', '')}${field('Admits', 'party_size', 1, { type: 'number', attrs: 'min="1" max="20"' })}${field('Table', 'table_no', '')}</div>
          <button class="btn">Add guest</button>
        </form>
        <form class="card" method="post" action="${req.base}/guests/import">
          <h2>Add many at once</h2>
          ${field('One guest per line', 'lines', '', { type: 'textarea', hint: 'Name, phone, admits, table. Only the name is required. Paste straight from a spreadsheet.' })}
          <button class="btn btn--line">Import guests</button>
        </form>
      </div>`));
  });
  r.get('/guests.csv', canGuests, (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const gs = all('SELECT g.*, (SELECT MIN(created_at) FROM checkins c WHERE c.guest_id = g.id) checked_at FROM guests g WHERE wedding_id = ? ORDER BY name', req.w.id);
    res.type('text/csv').attachment(`${req.w.slug}-guests.csv`).send(csv([['Name', 'Phone', 'Admits', 'Table', 'Personal link', 'Checked in'],
      ...gs.map((g) => [g.name, g.phone, g.party_size, g.table_no, `${origin}/${req.w.slug}?g=${g.token}`, g.checked_at || ''])]));
  });
  const addGuest = (wid, name, phone, size, table) => run('INSERT INTO guests (wedding_id, name, phone, party_size, table_no, token) VALUES (?,?,?,?,?,?)',
    wid, name.trim().slice(0, 120), phone || null, Math.min(20, Math.max(1, +size || 1)), table || null, token(9));
  r.post('/guests', canGuests, (req, res) => {
    if (!req.body.name?.trim()) return back(req, res, '/guests', 'Add a name.');
    addGuest(req.w.id, req.body.name, req.body.phone, req.body.party_size, req.body.table_no);
    back(req, res, '/guests', `${req.body.name.trim()} added.`);
  });
  r.post('/guests/import', canGuests, (req, res) => {
    const lines = String(req.body.lines || '').split(/\r?\n/).map((l) => l.split(/\t|,/).map((x) => x.trim())).filter((p) => p[0]);
    db.exec('BEGIN');
    try { for (const [name, phone, size, table] of lines) addGuest(req.w.id, name, phone, size, table); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
    back(req, res, '/guests', `${lines.length} guest${lines.length === 1 ? '' : 's'} imported.`);
  });
  r.post('/guests/:gid/delete', canGuests, (req, res) => {
    run('DELETE FROM guests WHERE id=? AND wedding_id=?', +req.params.gid, req.w.id);
    back(req, res, '/guests', 'Guest removed.');
  });

  /* ───────── RSVPs ───────── */
  r.get('/rsvps', (req, res) => {
    const w = req.w;
    const rs = all('SELECT * FROM rsvps WHERE wedding_id = ? ORDER BY created_at DESC', w.id);
    const yes = rs.filter((x) => x.attending), no = rs.filter((x) => !x.attending);
    const people = yes.reduce((s, x) => s + x.party_size, 0);
    const full = isAdmin || req.f.dashboard;
    res.send(shell(req, '/rsvps', html`
      ${full ? html`<div class="stats">${stat('Replies', rs.length)}${stat('Coming', yes.length, `${people} people in total`)}${stat('Not coming', no.length)}</div>` : ''}
      <div class="toolbar"><span class="muted">${rs.length} repl${rs.length === 1 ? 'y' : 'ies'}</span>${full ? html`<a class="btn btn--line" href="${req.base}/rsvps.csv">Download CSV</a>` : ''}</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Name</th><th>Reply</th><th>People</th><th>Phone</th><th>Note</th><th>When</th>${isAdmin ? html`<th></th>` : ''}</tr></thead>
        <tbody>${rs.length ? rs.map((x) => html`<tr>
          <td><b>${x.name}</b></td><td>${x.attending ? html`<span class="ok">Coming</span>` : html`<span class="no">Not coming</span>`}</td>
          <td>${x.attending ? x.party_size : '—'}</td><td>${x.phone || '—'}</td><td class="note-cell">${x.message || ''}</td><td>${dateTime(x.created_at)}</td>
          ${isAdmin ? html`<td><form method="post" action="${req.base}/rsvps/${x.id}/delete" data-confirm="Delete this reply?"><button class="link link--danger">Delete</button></form></td>` : ''}
        </tr>`) : html`<tr><td colspan="7" class="empty">No replies yet. They'll appear here as soon as guests respond.</td></tr>`}</tbody>
      </table></div>`));
  });
  r.get('/rsvps.csv', (req, res) => {
    if (!isAdmin && !req.f.dashboard) return res.status(403).send('Part of Standard and Premium.');
    const rs = all('SELECT * FROM rsvps WHERE wedding_id = ? ORDER BY created_at', req.w.id);
    res.type('text/csv').attachment(`${req.w.slug}-rsvps.csv`).send(csv([['Name', 'Coming', 'People', 'Phone', 'Note', 'Replied at'],
      ...rs.map((x) => [x.name, x.attending ? 'Yes' : 'No', x.attending ? x.party_size : 0, x.phone, x.message, x.created_at])]));
  });
  r.post('/rsvps/:rid/delete', adminOnly, (req, res) => {
    run('DELETE FROM rsvps WHERE id=? AND wedding_id=?', +req.params.rid, req.w.id);
    back(req, res, '/rsvps', 'Reply deleted.');
  });

  /* ───────── Wishes ───────── */
  r.get('/wishes', (req, res) => {
    const ws = all('SELECT * FROM wishes WHERE wedding_id = ? ORDER BY created_at DESC', req.w.id);
    res.send(shell(req, '/wishes', html`
      <p class="hint">Wishes appear on the website straight away. Hide any you'd rather not show.</p>
      <div class="wishlist">${ws.length ? ws.map((x) => html`
        <article class="${x.approved ? '' : 'is-hidden'}">
          <p>${x.message}</p>
          <footer><span>${x.name} · ${dateTime(x.created_at)}</span>
            <form method="post" action="${req.base}/wishes/${x.id}/toggle"><button class="link">${x.approved ? 'Hide' : 'Show'}</button></form>
            <form method="post" action="${req.base}/wishes/${x.id}/delete" data-confirm="Delete this wish?"><button class="link link--danger">Delete</button></form></footer>
        </article>`) : html`<p class="empty">No wishes yet.</p>`}</div>`));
  });
  r.post('/wishes/:xid/toggle', (req, res) => {
    run('UPDATE wishes SET approved = 1 - approved WHERE id=? AND wedding_id=?', +req.params.xid, req.w.id);
    back(req, res, '/wishes', 'Updated.');
  });
  r.post('/wishes/:xid/delete', (req, res) => {
    run('DELETE FROM wishes WHERE id=? AND wedding_id=?', +req.params.xid, req.w.id);
    back(req, res, '/wishes', 'Wish deleted.');
  });

  /* ───────── Check-in (Premium) ───────── */
  r.get('/checkin', (req, res) => {
    const w = req.w;
    if (!req.f.passes) return res.send(shell(req, '/checkin', html`<p class="warn">Check-in at the door is part of Premium.</p>`));
    const tot = one('SELECT COUNT(*) n, COALESCE(SUM(party_size), 0) p FROM guests WHERE wedding_id = ?', w.id);
    const arrived = all(`SELECT g.name, g.party_size, g.table_no, MIN(c.created_at) first_at, COUNT(c.id) scans FROM checkins c JOIN guests g ON g.id = c.guest_id WHERE c.wedding_id = ? GROUP BY g.id ORDER BY first_at DESC`, w.id);
    const people = arrived.reduce((s, x) => s + x.party_size, 0);
    const usherUrl = `${req.protocol}://${req.get('host')}/checkin/${w.slug}`;
    res.send(shell(req, '/checkin', html`
      <div class="stats">${stat('Invitations checked in', `${arrived.length} / ${tot.n}`)}${stat('People admitted', `${people} / ${tot.p}`)}${stat('Repeat scans', arrived.filter((x) => x.scans > 1).length, 'passes scanned more than once')}</div>
      <div class="card">
        <h2>For your ushers</h2>
        <p>Ushers open this link on their phone and enter the PIN. No account needed.</p>
        <div class="copyrow"><input readonly value="${usherUrl}" /><button class="btn btn--line" data-copy="${usherUrl}">Copy link</button></div>
        <p class="pinline">Usher PIN: <b>${w.usher_pin}</b></p>
      </div>
      <div class="toolbar"><span class="muted">Arrivals</span><a class="btn btn--line" href="${req.base}/attendance.csv">Download attendance</a></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Guest</th><th>Admits</th><th>Table</th><th>Arrived</th><th>Scans</th></tr></thead>
        <tbody>${arrived.length ? arrived.map((x) => html`<tr><td><b>${x.name}</b></td><td>${x.party_size}</td><td>${x.table_no || '—'}</td><td>${dateTime(x.first_at)}</td><td>${x.scans > 1 ? html`<span class="no">${x.scans}</span>` : x.scans}</td></tr>`)
          : html`<tr><td colspan="5" class="empty">Nobody has been checked in yet.</td></tr>`}</tbody></table></div>`));
  });
  r.get('/attendance.csv', (req, res) => {
    const rows = all(`SELECT g.name, g.phone, g.party_size, g.table_no, MIN(c.created_at) first_at, COUNT(c.id) scans FROM guests g LEFT JOIN checkins c ON c.guest_id = g.id WHERE g.wedding_id = ? GROUP BY g.id ORDER BY g.name`, req.w.id);
    res.type('text/csv').attachment(`${req.w.slug}-attendance.csv`).send(csv([['Name', 'Phone', 'Admits', 'Table', 'Arrived at', 'Scans'],
      ...rows.map((x) => [x.name, x.phone, x.party_size, x.table_no, x.first_at || 'Not arrived', x.scans])]));
  });

  /* ───────── Payments (admin) ───────── */
  r.get('/payments', adminOnly, (req, res) => {
    const w = req.w;
    const ps = all('SELECT * FROM payments WHERE wedding_id = ? ORDER BY paid_on DESC, id DESC', w.id);
    const paid = ps.filter((p) => p.currency === w.currency).reduce((s, p) => s + p.amount, 0);
    const bal = (w.price || 0) - paid;
    res.send(shell(req, '/payments', html`
      <div class="stats">${stat('Agreed price', money(w.price, w.currency))}${stat('Paid', money(paid, w.currency))}${stat('Balance', money(Math.max(0, bal), w.currency), bal <= 0 && w.price ? 'Fully paid' : '')}</div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Note</th><th></th></tr></thead>
        <tbody>${ps.length ? ps.map((p) => html`<tr><td>${date(p.paid_on)}</td><td><b>${money(p.amount, p.currency)}</b></td><td>${p.method || '—'}</td><td>${p.note || ''}</td>
          <td><form method="post" action="${req.base}/payments/${p.id}/delete" data-confirm="Delete this payment?"><button class="link link--danger">Delete</button></form></td></tr>`)
          : html`<tr><td colspan="5" class="empty">No payments recorded.</td></tr>`}</tbody></table></div>
      <form class="card" method="post" action="${req.base}/payments">
        <h2>Record a payment</h2>
        <div class="grid3">
          ${field('Amount', 'amount', '', { type: 'number', required: true, attrs: 'min="1" step="1"' })}
          ${select('Currency', 'currency', CURRENCIES, w.currency)}
          ${field('Date', 'paid_on', new Date().toISOString().slice(0, 10), { type: 'date' })}
          ${field('Method', 'method', '', { hint: 'Transfer, cash, card…' })}
        </div>
        ${field('Note', 'note', '')}
        <button class="btn">Add payment</button>
      </form>`));
  });
  r.post('/payments', adminOnly, (req, res) => {
    const amt = Math.round(+req.body.amount);
    if (!(amt > 0)) return back(req, res, '/payments', 'Enter an amount.');
    run('INSERT INTO payments (wedding_id, amount, currency, method, note, paid_on) VALUES (?,?,?,?,?,?)',
      req.w.id, amt, CURRENCIES[req.body.currency] ? req.body.currency : 'NGN', req.body.method || null, req.body.note || null, req.body.paid_on || new Date().toISOString().slice(0, 10));
    back(req, res, '/payments', 'Payment recorded.');
  });
  r.post('/payments/:pid/delete', adminOnly, (req, res) => {
    run('DELETE FROM payments WHERE id=? AND wedding_id=?', +req.params.pid, req.w.id);
    back(req, res, '/payments', 'Payment deleted.');
  });

  /* ───────── Access (admin) ───────── */
  r.get('/access', adminOnly, (req, res) => {
    const w = req.w;
    const couple = one("SELECT * FROM users WHERE wedding_id = ? AND role = 'couple'", w.id);
    res.send(shell(req, '/access', html`
      <form class="card" method="post" action="${req.base}/access/couple">
        <h2>Couple login</h2>
        <p class="hint">${couple ? html`The couple signs in at <b>/login</b> as <b>${couple.email}</b>. Set a new password below to reset it.` : 'Create a login so the couple can see their replies, wishes and guests.'}</p>
        <div class="grid3">
          ${field('Name', 'name', couple?.name || `${w.partner1} & ${w.partner2}`, { required: true })}
          ${field('Email', 'email', couple?.email || w.client_email, { type: 'email', required: true })}
          ${field(couple ? 'New password' : 'Password', 'password', '', { type: 'text', required: true, attrs: 'minlength="8" autocomplete="off"', hint: 'At least 8 characters. Share it privately.' })}
        </div>
        <button class="btn">${couple ? 'Update login' : 'Create login'}</button>
      </form>
      <form class="card" method="post" action="${req.base}/access/pin">
        <h2>Usher PIN</h2>
        <p>Current PIN: <b class="pin">${w.usher_pin}</b>. Making a new one signs out every usher.</p>
        <button class="btn btn--line">Make a new PIN</button>
      </form>
      <form class="card card--danger" method="post" action="${req.base}/access/delete" data-confirm="Delete this wedding, its guests, replies and photos for good? This can't be undone.">
        <h2>Delete wedding</h2>
        <p>Removes the website and everything attached to it.</p>
        <button class="btn btn--danger">Delete for good</button>
      </form>`));
  });
  r.post('/access/couple', adminOnly, (req, res) => {
    const { name, email, password } = req.body;
    if (!email || !password || password.length < 8) return back(req, res, '/access', 'Email and a password of at least 8 characters are needed.');
    const existing = one("SELECT * FROM users WHERE wedding_id = ? AND role = 'couple'", req.w.id);
    const clash = one('SELECT id FROM users WHERE email = ? AND id != ?', email.toLowerCase(), existing?.id || 0);
    if (clash) return back(req, res, '/access', 'That email already has a login.');
    if (existing) run('UPDATE users SET name=?, email=?, password_hash=? WHERE id=?', name, email.toLowerCase(), hashPassword(password), existing.id);
    else run("INSERT INTO users (email, name, password_hash, role, wedding_id) VALUES (?,?,?,'couple',?)", email.toLowerCase(), name, hashPassword(password), req.w.id);
    back(req, res, '/access', 'Couple login saved.');
  });
  r.post('/access/pin', adminOnly, (req, res) => {
    run('UPDATE weddings SET usher_pin=? WHERE id=?', pin(), req.w.id);
    run('DELETE FROM sessions WHERE usher_wedding_id=?', req.w.id);
    back(req, res, '/access', 'New usher PIN made.');
  });
  r.post('/access/delete', adminOnly, (req, res) => {
    run('DELETE FROM weddings WHERE id=?', req.w.id);
    res.redirect('/admin?msg=' + encodeURIComponent('Wedding deleted.'));
  });

  return r;
}
