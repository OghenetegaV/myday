// Renders a couple's wedding website from the database.
// Three templates (ivory, midnight, adire) × three hero layouts, sections in the couple's order,
// switched on by package. `edit` mode is used by the builder's live preview.
import qrcode from 'qrcode-generator';
import { html, raw, esc, V } from '../views/ui.js';
import { PACKAGE_FEATURES, SECTIONS, sectionOrder } from '../db.js';
import { renderIvory } from './ivory.js';

const FONTS = {
  ivory: 'family=Newsreader:ital,opsz,wght@0,6..72,300..500;1,6..72,300..500&family=Pinyon+Script&family=Figtree:wght@400;500;600',
  midnight: 'family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..500,100;1,9..144,300..500,100&family=Pinyon+Script&family=Figtree:wght@400;500;600',
  adire: 'family=Marcellus&family=Great+Vibes&family=Figtree:wght@400;500;600',
};

const when = (iso) => {
  if (!iso) return { day: '', time: '' };
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    time: d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '').toLowerCase(),
  };
};
export const longDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');
const mapUrl = (e) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue, e.address].filter(Boolean).join(', '))}`;
const paras = (text) => String(text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => html`<p>${p.trim()}</p>`);
const initial = (s) => (String(s || '').trim()[0] || '').toUpperCase();
const safeHex = (h) => (/^#[0-9a-f]{6}$/i.test(h || '') ? h : null);

export function qrSvg(text, color = '#22325A') {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }).replace(/fill="black"/g, `fill="${color}"`).replace('<svg ', '<svg role="img" aria-label="Guest pass QR code" ');
}

const monogram = (w, cls = '') => html`<span class="mono ${cls}" aria-hidden="true"><b>${initial(w.partner1)}</b><i>&amp;</i><b>${initial(w.partner2)}</b></span>`;

export function renderWedding(args) {
  if (args.w.template === 'ivory') return renderIvory(args);
  return renderClassic(args);
}

function renderClassic({ w, events, photos, wishes, guest, preview, origin, edit = false, embed = false }) {
  const f = PACKAGE_FEATURES[w.package];
  const c = w.content || {};
  const style = c.style || {};
  const titles = c.titles || {};
  const names = html`${w.partner1} <span class="amp">&amp;</span> ${w.partner2}`;
  const cover = photos.find((p) => p.kind === 'cover');
  const gallery = photos.filter((p) => p.kind === 'gallery');
  const evs = f.multiEvents ? events : events.slice(0, 1);
  const firstEvent = events.find((e) => e.starts_at);
  const countTo = firstEvent?.starts_at || (w.wedding_date ? `${w.wedding_date}T12:00` : '');
  const colours = (c.asoebi_colours || []).filter((x) => x && x.hex);
  const faq = (c.faq || []).filter((x) => x && x.q && x.a);
  const music = f.music && c.music !== false;
  const title = `${w.partner1} & ${w.partner2}`;
  const hero = ['full', 'framed', 'split'].includes(style.hero) ? style.hero : 'full';
  const accent = safeHex(style.accent);
  const head = (id) => titles[id] || SECTIONS.find((s) => s.id === id)?.title || '';
  const sec = (id, body, cls = '') => html`<section class="part rv ${cls}" id="${id}" data-section="${id}">${body}</section>`;

  const blocks = {
    welcome: () => (c.welcome ? sec('welcome', html`${monogram(w, 'mono--small')}<div class="lead">${paras(c.welcome)}</div>`, 'part--welcome') : ''),
    quote: () => (f.story && c.quote ? sec('quote', html`<blockquote class="quote"><p>${c.quote}</p>${c.quote_by ? html`<cite>${c.quote_by}</cite>` : ''}</blockquote>`, 'part--quote') : ''),
    events: () => (evs.length ? sec('events', html`
      <h2>${evs.length > 1 ? head('events') : (titles.events || 'The day')}</h2>
      <div class="events">${evs.map((e) => { const t = when(e.starts_at); return html`
        <article class="event">
          <p class="event__when">${t.day}${t.time ? html` · ${t.time}` : ''}</p>
          <h3>${e.title}</h3>
          ${e.venue ? html`<p class="event__venue">${e.venue}</p>` : ''}
          ${e.address ? html`<p class="event__addr">${e.address}</p>` : ''}
          ${e.dress ? html`<p class="event__dress">Dress: ${e.dress}</p>` : ''}
          ${e.notes ? html`<p class="event__notes">${e.notes}</p>` : ''}
          <p class="event__links">
            ${e.venue || e.address ? html`<a href="${mapUrl(e)}" target="_blank" rel="noopener">Directions</a>` : ''}
            ${e.starts_at ? html`<a href="/${w.slug}/event/${e.id}.ics">Add to calendar</a>` : ''}
          </p>
        </article>`; })}</div>`) : ''),
    wear: () => (c.dress_code || (f.asoebi && (colours.length || c.asoebi_note)) ? sec('wear', html`
      <h2>${head('wear')}</h2>
      ${colours.length && f.asoebi ? html`<div class="colours">${colours.map((x) => html`<span style="--c:${safeHex(x.hex) || '#ccc'}">${x.name}</span>`)}</div>` : ''}
      ${c.dress_code ? html`<div>${paras(c.dress_code)}</div>` : ''}
      ${f.asoebi && c.asoebi_note ? html`<div class="note"><b>Aso-ebi</b>${paras(c.asoebi_note)}</div>` : ''}`) : ''),
    story: () => (f.story && c.story ? sec('story', html`<h2>${head('story')}</h2><div class="story">${paras(c.story)}</div>`) : ''),
    gallery: () => (f.gallery && gallery.length ? sec('gallery', html`
      <h2>${head('gallery')}</h2>
      <div class="gallery">${gallery.map((p) => html`<button class="gallery__item" type="button" data-full="/uploads/${p.file}"><img src="/uploads/${p.file}" alt="" loading="lazy" width="${p.width || ''}" height="${p.height || ''}" /></button>`)}</div>`, 'part--wide') : ''),
    travel: () => (f.story && c.travel ? sec('travel', html`<h2>${head('travel')}</h2>${paras(c.travel)}`) : ''),
    faq: () => (f.story && faq.length ? sec('faq', html`<h2>${head('faq')}</h2>
      <div class="qa">${faq.map((x) => html`<details><summary>${x.q}</summary><p>${x.a}</p></details>`)}</div>`) : ''),
    rsvp: () => sec('rsvp', html`
      <h2>${head('rsvp')}</h2>
      ${c.rsvp_deadline ? html`<p class="sub">Kindly reply by ${longDate(c.rsvp_deadline)}.</p>` : ''}
      <form class="form" id="rsvpForm" data-slug="${w.slug}">
        ${guest ? html`<input type="hidden" name="token" value="${guest.token}" />` : ''}
        <label>Your name<input name="name" required autocomplete="name" value="${guest?.name || ''}" /></label>
        <fieldset><legend>Will you be there?</legend>
          <label class="choice"><input type="radio" name="attending" value="1" checked /> <span>Joyfully, yes</span></label>
          <label class="choice"><input type="radio" name="attending" value="0" /> <span>Sadly, no</span></label>
        </fieldset>
        <label>Number of guests, including you
          <select name="party_size">${Array.from({ length: guest ? guest.party_size : 4 }, (_, i) => html`<option ${i + 1 === (guest?.party_size || 1) ? raw('selected') : ''}>${i + 1}</option>`)}</select>
        </label>
        <label>Phone (optional)<input name="phone" type="tel" autocomplete="tel" /></label>
        <label>A note for us (optional)<textarea name="message" rows="3"></textarea></label>
        <p class="form__error" hidden></p>
        <button class="btn" type="submit">Send reply</button>
      </form>
      <div class="thanks" id="rsvpThanks" hidden tabindex="-1">${monogram(w, 'mono--small')}<p class="thanks__t">Thank you<span></span>.</p><p>Your reply has reached ${w.partner1} and ${w.partner2}.</p></div>`),
    wishes: () => (f.wishes ? sec('wishes', html`
      <h2>${head('wishes')}</h2>
      <form class="form form--inline" id="wishForm" data-slug="${w.slug}">
        <label>Your name<input name="name" required value="${guest?.name || ''}" /></label>
        <label>Your wish<textarea name="message" rows="2" required maxlength="600"></textarea></label>
        <button class="btn btn--line" type="submit">Leave a wish</button>
      </form>
      <ul class="wishes" id="wishList">${wishes.map((x) => html`<li><p>${x.message}</p><span>${x.name}</span></li>`)}</ul>`) : ''),
    gifts: () => (f.gifts && c.gifts ? sec('gifts', html`<h2>${head('gifts')}</h2>${paras(c.gifts)}`) : ''),
  };

  const order = sectionOrder(c).filter((s) => s.on && blocks[s.id]);
  const heroImg = cover ? html`<img class="hero__img" src="/uploads/${cover.file}" alt="${title}" />` : '';

  return html`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${title}${w.wedding_date ? ` · ${longDate(w.wedding_date)}` : ''}</title>
  <meta name="description" content="${`Join ${title}${w.wedding_date ? ' on ' + longDate(w.wedding_date) : ''}${w.city ? ' in ' + w.city : ''}.`}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${`${longDate(w.wedding_date)}${w.city ? ' · ' + w.city : ''}`}" />
  ${cover ? html`<meta property="og:image" content="${origin}/uploads/${cover.file}" />` : ''}
  ${preview || w.status !== 'published' || c.sample ? raw('<meta name="robots" content="noindex" />') : ''}
  <link rel="icon" href="/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${raw(FONTS[w.template] || FONTS.ivory)}&display=swap" />
  <link rel="stylesheet" href="/static/t/base.css?v=${V}" />
  <link rel="stylesheet" href="/static/t/${w.template}.css?v=${V}" />
  ${accent ? raw(`<style>body{--accent:${accent}}</style>`) : ''}
</head>
<body class="t-${w.template} hero-${hero}${edit ? ' is-edit' : ''}${embed ? ' is-embed' : ''}">
  ${c.sample && !edit ? html`<p class="samplebar">A sample by <a href="/?ref=${w.slug}" target="_top">Diday</a> · fictional couple · <a href="/?ref=${w.slug}#prices" target="_top">Make yours</a></p>` : ''}
  ${preview && !edit && !c.sample ? html`<p class="preview">Preview. ${w.status === 'published' ? 'This site is live.' : 'Not published yet, only you can see this.'}</p>` : ''}

  ${f.opening && !edit ? html`
  <div class="opening" id="opening">
    <div class="opening__card">
      ${monogram(w)}
      <p class="opening__pre">${guest ? `Dear ${guest.name},` : 'You are invited to the wedding of'}</p>
      <p class="opening__names">${names}</p>
      <p class="opening__date">${longDate(w.wedding_date)}</p>
      <button class="btn" id="openBtn">Open invitation</button>
    </div>
  </div>` : ''}

  <header class="hero ${cover ? 'hero--photo' : ''}" data-section="hero">
    ${hero === 'full' ? heroImg : ''}
    ${w.template === 'midnight' ? raw('<div class="lights" aria-hidden="true">' + '<i></i>'.repeat(18) + '</div>') : ''}
    ${hero === 'split' ? html`<div class="hero__media">${heroImg || monogram(w, 'mono--big')}</div>` : ''}
    <div class="hero__text">
      ${hero === 'framed' ? html`${monogram(w)}<div class="hero__frame">${heroImg || monogram(w, 'mono--big')}</div>` : ''}
      ${guest ? html`<p class="hero__guest">Dear ${guest.name}, you're invited to</p>` : html`<p class="hero__pre">The wedding of</p>`}
      <h1 class="hero__names">${names}</h1>
      <p class="hero__date">${longDate(w.wedding_date)}${w.city ? html` · ${w.city}` : ''}</p>
    </div>
  </header>

  ${countTo ? html`
  <section class="count" data-to="${countTo}" aria-label="Countdown">
    <div><b data-d>0</b><span>days</span></div><div><b data-h>0</b><span>hours</span></div><div><b data-m>0</b><span>minutes</span></div>
  </section>` : ''}

  <nav class="quick">
    <a class="btn" href="#rsvp">RSVP</a>
    ${evs.length ? html`<a class="btn btn--line" href="#events">${evs.length > 1 ? 'Events' : 'Details'}</a>` : ''}
    ${f.passes && guest ? html`<a class="btn btn--line" href="/${w.slug}/pass/${guest.token}">My pass</a>` : ''}
  </nav>

  ${order.map((s) => blocks[s.id]())}

  <footer class="end" data-section="end">
    ${monogram(w)}
    <p class="end__names">${names}</p>
    ${c.hashtag ? html`<p class="end__tag">${c.hashtag}</p>` : ''}
    <p class="end__made">This website was made with love by <a href="/?ref=${w.slug}" target="_top">Diday</a>.<br /><a class="end__cta" href="/?ref=${w.slug}" target="_top">Planning a wedding? Get yours</a></p>
  </footer>

  ${f.gallery && gallery.length ? raw('<div class="lightbox" id="lightbox" hidden><img alt="" /><button type="button" aria-label="Close">×</button></div>') : ''}

  ${music && !edit ? html`
  <button class="music" id="music" type="button" aria-pressed="false" aria-label="Play music"><i></i><i></i><i></i></button>
  <audio id="song" src="${c.music_file ? `/uploads/${esc(c.music_file)}` : '/media/nocturne-op37-2.mp3'}" preload="none" loop></audio>` : ''}

  <script src="/static/t/wedding.js?v=${V}" defer></script>
</body>
</html>`.toString();
}

export function renderPass({ w, guest, origin, checkedIn }) {
  const passUrl = `${origin}/${w.slug}/pass/${guest.token}`;
  return html`<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>Guest pass · ${w.partner1} & ${w.partner2}</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${raw(FONTS[w.template] || FONTS.ivory)}&display=swap" />
  <link rel="stylesheet" href="/static/t/base.css?v=${V}" /><link rel="stylesheet" href="/static/t/${w.template}.css?v=${V}" />
</head>
<body class="t-${w.template} passpage">
  <main class="pass">
    ${monogram(w, 'mono--small')}
    <p class="pass__for">Guest pass</p>
    <p class="pass__names">${w.partner1} <span class="amp">&amp;</span> ${w.partner2}</p>
    <p class="pass__date">${longDate(w.wedding_date)}${w.city ? ` · ${w.city}` : ''}</p>
    <div class="pass__qr">${raw(qrSvg(passUrl))}</div>
    <dl class="pass__meta">
      <div><dt>Guest</dt><dd>${guest.name}</dd></div>
      <div><dt>Admits</dt><dd>${guest.party_size}</dd></div>
      ${guest.table_no ? html`<div><dt>Table</dt><dd>${guest.table_no}</dd></div>` : ''}
    </dl>
    <p class="pass__note">${checkedIn ? 'Welcome! You have been checked in.' : 'Show this at the entrance. Screenshot it in case the signal is poor.'}</p>
    <p><a href="/${w.slug}?g=${guest.token}">Back to the wedding website</a></p>
  </main>
</body></html>`.toString();
}

export function eventIcs(w, e, origin) {
  // Floating local times: 10:00 at the venue shows as 10:00 in every guest's calendar.
  const start = new Date(e.starts_at);
  const end = new Date(start.getTime() + 4 * 3600e3);
  const p = (n) => String(n).padStart(2, '0');
  const f = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const clean = (s) => String(s || '').replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Diday//Wedding//EN', 'BEGIN:VEVENT',
    `UID:diday-${w.id}-${e.id}@diday`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:${clean(`${e.title} · ${w.partner1} & ${w.partner2}`)}`,
    `LOCATION:${clean([e.venue, e.address].filter(Boolean).join(', '))}`,
    `URL:${origin}/${w.slug}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}
