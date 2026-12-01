// IVORY — a classic letterpress invitation suite.
// Guests arrive at a sealed envelope; the card slides out; the rest of the suite is dealt onto the table.
import { html, raw, esc, V } from '../views/ui.js';
import { PACKAGE_FEATURES, SECTIONS, sectionOrder } from '../db.js';
import { when, longDate, mapUrl, paras, initial, safeHex, daysUntil, dateInWords, timeInWords } from './shared.js';

const FONTS = 'family=Newsreader:ital,opsz,wght@0,6..72,300..500;1,6..72,300..500&family=Pinyon+Script&family=Figtree:wght@400;500;600';

// Hand-drawn style botanical sprig in gold line
const SPRIG = raw(`<svg class="sprig" viewBox="0 0 160 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round">
  <path d="M8 26 C40 18 70 16 80 20 C90 16 120 18 152 26"/>
  <path d="M30 21c-4-7-1-13 4-15-1 6 0 11-4 15zM30 21c-7-1-12 3-13 8 6-1 10-3 13-8zM55 18c-3-7 0-13 5-14-1 6-1 10-5 14zM55 18c-7 0-11 4-12 9 6-1 10-4 12-9z"/>
  <path d="M130 21c4-7 1-13-4-15 1 6 0 11 4 15zM130 21c7-1 12 3 13 8-6-1-10-3-13-8zM105 18c3-7 0-13-5-14 1 6 1 10 5 14zM105 18c7 0 11 4 12 9-6-1-10-4-12-9z"/>
  <circle cx="80" cy="20" r="2.2" fill="currentColor"/></g></svg>`);
const RULE = raw('<span class="rule" aria-hidden="true"><i></i><b></b><i></i></span>');

export function renderIvory({ w, events, photos, wishes, guest, preview, origin, edit = false, embed = false, forceLayout = null }) {
  const f = PACKAGE_FEATURES[w.package];
  const c = w.content || {};
  const style = c.style || {};
  const titles = c.titles || {};
  const head = (id, fallback) => titles[id] || fallback || SECTIONS.find((s) => s.id === id)?.title || '';
  const accent = safeHex(style.accent);
  const cover = photos.find((p) => p.kind === 'cover');
  const gallery = photos.filter((p) => p.kind === 'gallery');
  const evs = f.multiEvents ? events : events.slice(0, 1);
  const main = events[0];
  const later = events.slice(1);
  const dw = dateInWords(main?.starts_at || w.wedding_date);
  const daysLeft = daysUntil(main?.starts_at || (w.wedding_date ? `${w.wedding_date}T12:00` : null));
  const colours = (c.asoebi_colours || []).filter((x) => x && x.hex);
  const faq = (c.faq || []).filter((x) => x && x.q && x.a);
  const music = f.music && c.music !== false;
  const isBook = (forceLayout || style.layout) === 'book';
  const title = `${w.partner1} & ${w.partner2}`;
  const mono = html`<span class="mono" aria-hidden="true"><b>${initial(w.partner1)}</b><i>&amp;</i><b>${initial(w.partner2)}</b></span>`;
  const names = html`<span class="n1">${w.partner1}</span><span class="amp">&amp;</span><span class="n2">${w.partner2}</span>`;
  const card = (id, body, cls = '') => (isBook
    ? html`<article class="page ${cls}" id="${id}" data-section="${id}"><div class="card__in">${body}</div></article>`
    : html`<section class="card rv ${cls}" id="${id}" data-section="${id}"><div class="card__in">${body}</div></section>`);
  const cardTitle = (id, fallback) => html`<p class="card__kicker">${head(id, fallback)}</p>`;

  const blocks = {
    welcome: () => (c.welcome ? card('welcome', html`
      <div class="note">${paras(c.welcome)}</div>
      <p class="sign">${w.partner1} &amp; ${w.partner2}</p>`, 'card--note') : ''),

    quote: () => (f.story && c.quote ? card('quote', html`
      ${SPRIG}<blockquote class="quote"><p>${c.quote}</p>${c.quote_by ? html`<cite>${c.quote_by}</cite>` : ''}</blockquote>`, 'card--small') : ''),

    events: () => (evs.length ? card('events', html`
      ${cardTitle('events', evs.length > 1 ? 'Order of the day' : 'The day')}
      <ol class="order">${evs.map((e) => { const t = when(e.starts_at); return html`
        <li>
          <div class="order__time"><b>${t.time || ''}</b><span>${t.short || ''}</span></div>
          <div class="order__what">
            <h3>${e.title}</h3>
            ${e.venue ? html`<p class="order__venue">${e.venue}</p>` : ''}
            ${e.address ? html`<p class="order__addr">${e.address}</p>` : ''}
            ${e.dress ? html`<p class="order__dress">${e.dress}</p>` : ''}
            ${e.notes ? html`<p class="order__addr">${e.notes}</p>` : ''}
            <p class="order__links">
              ${e.venue || e.address ? html`<a href="${mapUrl(e)}" target="_blank" rel="noopener">Directions</a>` : ''}
              ${e.starts_at ? html`<a href="/${w.slug}/event/${e.id}.ics">Add to calendar</a>` : ''}
            </p>
          </div>
        </li>`; })}</ol>`) : ''),

    wear: () => (c.dress_code || (f.asoebi && (colours.length || c.asoebi_note)) ? card('wear', html`
      ${cardTitle('wear', 'Attire')}
      ${c.dress_code ? html`<div class="center-text">${paras(c.dress_code)}</div>` : ''}
      ${colours.length && f.asoebi ? html`<div class="swatches">${colours.map((x) => html`<figure><span style="--c:${safeHex(x.hex) || '#ccc'}"></span><figcaption>${x.name}</figcaption></figure>`)}</div>` : ''}
      ${f.asoebi && c.asoebi_note ? html`<div class="small-print"><b>Aso-ebi</b>${paras(c.asoebi_note)}</div>` : ''}`) : ''),

    story: () => (f.story && c.story ? card('story', html`
      ${cardTitle('story', 'Our story')}
      <div class="letter">${paras(c.story)}</div>
      <p class="sign">${w.partner1} &amp; ${w.partner2}</p>`, 'card--letter') : ''),

    gallery: () => (f.gallery && gallery.length ? (isBook ? card('gallery', html`<p class="card__kicker">${head('gallery', 'Moments')}</p><div class="prints__grid">${gallery.map((p, i) => html`<button class="print" type="button" data-full="/uploads/${p.file}" style="--r:${[-2.5, 1.8, -1.2, 2.6, -1.8, 1.1][i % 6]}deg"><img src="/uploads/${p.file}" alt="" loading="lazy" /><i class="tape" aria-hidden="true"></i></button>`)}</div>`, 'page--prints') : html`
      <section class="prints rv" id="gallery" data-section="gallery">
        <p class="prints__kicker">${head('gallery', 'Moments')}</p>
        <div class="prints__grid">${gallery.map((p, i) => html`
          <button class="print" type="button" data-full="/uploads/${p.file}" style="--r:${[-2.5, 1.8, -1.2, 2.6, -1.8, 1.1][i % 6]}deg">
            <img class="gallery__item-img" src="/uploads/${p.file}" alt="" loading="lazy" />
            <i class="tape" aria-hidden="true"></i>
          </button>`)}</div>
      </section>`) : ''),

    travel: () => (f.story && c.travel ? card('travel', html`${cardTitle('travel', 'Travel & stay')}<div class="center-text">${paras(c.travel)}</div>`) : ''),

    faq: () => (f.story && faq.length ? card('faq', html`
      ${cardTitle('faq', 'Good to know')}
      <div class="qa">${faq.map((x) => html`<details><summary>${x.q}</summary><p>${x.a}</p></details>`)}</div>`) : ''),

    rsvp: () => card('rsvp', html`
      ${cardTitle('rsvp', 'Répondez s’il vous plaît')}
      <p class="reply__by">${c.rsvp_deadline ? html`The favour of a reply is requested by<br /><em>${dateInWords(c.rsvp_deadline)?.day}</em>` : 'The favour of a reply is requested'}</p>
      <form class="reply" id="rsvpForm" data-slug="${w.slug}">
        ${guest ? html`<input type="hidden" name="token" value="${guest.token}" />` : ''}
        <label class="reply__line"><span>M</span><input name="name" required autocomplete="name" value="${guest?.name || ''}" placeholder="your name" aria-label="Your name" /></label>
        <fieldset class="reply__choice"><legend class="sr">Will you attend?</legend>
          <label><input type="radio" name="attending" value="1" checked /><i></i>joyfully accepts</label>
          <label><input type="radio" name="attending" value="0" /><i></i>regretfully declines</label>
        </fieldset>
        <label class="reply__line reply__line--short"><span>Number attending</span>
          <select name="party_size">${Array.from({ length: guest ? guest.party_size : 4 }, (_, i) => html`<option ${i + 1 === (guest?.party_size || 1) ? raw('selected') : ''}>${i + 1}</option>`)}</select></label>
        <label class="reply__line"><span>Phone</span><input name="phone" type="tel" autocomplete="tel" placeholder="optional" /></label>
        <label class="reply__line reply__line--note"><span>A note</span><textarea name="message" rows="2" placeholder="optional"></textarea></label>
        <p class="form__error" hidden></p>
        <button class="seal-btn" type="submit"><span>Send reply</span></button>
      </form>
      <div class="thanks" id="rsvpThanks" hidden tabindex="-1">${mono}<p class="thanks__t">Thank you<span></span>.</p><p>Your reply is on its way to ${w.partner1} and ${w.partner2}.</p></div>`, 'card--reply'),

    wishes: () => (f.wishes ? card('wishes', html`
      ${cardTitle('wishes', 'Guestbook')}
      <form class="guestbook" id="wishForm" data-slug="${w.slug}">
        <input name="name" required placeholder="Your name" aria-label="Your name" value="${guest?.name || ''}" />
        <textarea name="message" rows="2" required maxlength="600" placeholder="Write a wish for the couple" aria-label="Your wish"></textarea>
        <button class="ink-btn" type="submit">Sign the guestbook</button>
      </form>
      <ul class="wishes" id="wishList">${wishes.map((x) => html`<li><p>${x.message}</p><span>${x.name}</span></li>`)}</ul>`, 'card--book') : ''),

    gifts: () => (f.gifts && c.gifts ? card('gifts', html`${cardTitle('gifts', 'Gifts')}<div class="center-text">${paras(c.gifts)}</div>`, 'card--small') : ''),
  };

  const order = sectionOrder(c).filter((s) => s.on && blocks[s.id]);
  const firstAfterMain = later.length ? later[0] : null;
  const inviteInner = html`
        ${guest ? html`<p class="invite__dear">Dear ${guest.name},</p>` : ''}
        ${SPRIG}
        <p class="invite__small">${c.invite_line || 'Together with their families'}</p>
        <h1 class="invite__names">${names}</h1>
        <p class="invite__ask">${c.invite_text || 'request the pleasure of your company at the celebration of their marriage'}</p>
        ${RULE}
        ${dw ? html`<p class="invite__date">${dw.day}</p><p class="invite__year">${dw.year}</p>` : ''}
        ${main?.starts_at ? html`<p class="invite__time">at ${timeInWords(main.starts_at)}</p>` : ''}
        ${main?.venue ? html`<p class="invite__venue">${main.venue}</p>` : ''}
        ${main?.address || w.city ? html`<p class="invite__place">${main?.address || w.city}</p>` : ''}
        ${firstAfterMain ? html`<p class="invite__after">${firstAfterMain.title} to follow${firstAfterMain.venue && firstAfterMain.venue !== main?.venue ? html` at ${firstAfterMain.venue}` : ''}</p>` : ''}
        ${mono}
        ${daysLeft != null && daysLeft > 0 ? html`<p class="invite__count"><b>${daysLeft}</b> days to go</p>` : ''}`;
  const endInner = html`
      ${mono}
      <p class="end__names">${w.partner1} &amp; ${w.partner2}</p>
      ${c.hashtag ? html`<p class="end__tag">${c.hashtag}</p>` : ''}
      <p class="end__made">This invitation was made with love by <a href="/?ref=${w.slug}" target="_top">Diday</a>.<br /><a class="end__cta" href="/?ref=${w.slug}" target="_top">Planning a wedding? Get yours</a></p>`;

  return html`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${title}${w.wedding_date ? ` · ${longDate(w.wedding_date)}` : ''}</title>
  <meta name="description" content="${`You are invited to the wedding of ${title}${w.wedding_date ? ' on ' + longDate(w.wedding_date) : ''}${w.city ? ' in ' + w.city : ''}.`}" />
  <meta property="og:title" content="${`${title} · You're invited`}" />
  <meta property="og:description" content="${`${longDate(w.wedding_date)}${w.city ? ' · ' + w.city : ''}`}" />
  ${cover ? html`<meta property="og:image" content="${origin}/uploads/${cover.file}" />` : ''}
  ${preview || w.status !== 'published' || c.sample ? raw('<meta name="robots" content="noindex" />') : ''}
  <link rel="icon" href="/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${raw(FONTS)}&display=swap" />
  <link rel="stylesheet" href="/static/t/base.css?v=${V}" />
  <link rel="stylesheet" href="/static/t/ivory.css?v=${V}" />
  ${accent ? raw(`<style>body{--foil-1:${accent};--accent:${accent}}</style>`) : ''}
</head>
<body class="t-ivory suite${isBook ? ' is-book' : ''}${edit ? ' is-edit' : ''}${embed ? ' is-embed' : ''}">
  ${c.sample && !edit ? html`<p class="samplebar">A sample by <a href="/?ref=${w.slug}" target="_top">Diday</a> · fictional couple · <a href="/?ref=${w.slug}#prices" target="_top">Make yours</a></p>` : ''}
  ${preview && !edit && !c.sample ? html`<p class="preview">Preview. ${w.status === 'published' ? 'This site is live.' : 'Not published yet, only you can see this.'}</p>` : ''}

  ${!edit && f.opening ? html`
  <div class="opening envelope-scene" id="opening">
    <div class="env" id="env">
      <div class="env__back"></div>
      <div class="env__card"><span class="env__card-small">Together with their families</span><span class="env__card-names">${names}</span></div>
      <div class="env__front">
        <p class="env__to"><small>${guest ? 'For' : 'To our'}</small>${guest ? guest.name : 'dearest guests'}</p>
      </div>
      <div class="env__flap"></div>
      <button class="env__seal" id="openBtn" aria-label="Break the seal and open the invitation"><span>${initial(w.partner1)}<i>&amp;</i>${initial(w.partner2)}</span></button>
    </div>
    <p class="env__hint">Tap the seal to open</p>
  </div>` : ''}

  ${isBook ? html`
  <main class="bookstage">
    <div class="book" id="book">
      <article class="page page--cover" id="invitation" data-section="hero"><div class="invite__in">${inviteInner}</div></article>
      ${cover ? html`<article class="page page--photo" data-section="hero"><figure class="photo-card"><img src="/uploads/${cover.file}" alt="${title}" /><figcaption>${w.partner1} &amp; ${w.partner2}${c.hashtag ? html` · ${c.hashtag}` : ''}</figcaption></figure></article>` : ''}
      ${order.map((x) => blocks[x.id]())}
      <article class="page page--end" data-section="end"><footer class="end">${endInner}</footer></article>
    </div>
    <div class="book__controls">
      <button type="button" id="pagePrev" aria-label="Previous page">‹</button>
      <span id="pageNo" aria-live="polite">1</span>
      <button type="button" id="pageNext" aria-label="Next page">›</button>
    </div>
    <p class="book__hint" id="bookHint">Swipe, or tap the edge of the page to turn it</p>
  </main>` : html`
  <main class="table">
    <section class="invite rv is-in" id="invitation" data-section="hero">
      <div class="invite__in">${inviteInner}</div>
    </section>

    ${cover ? html`<figure class="photo-card rv" data-section="hero"><img src="/uploads/${cover.file}" alt="${title}" /><figcaption>${w.partner1} &amp; ${w.partner2}${c.hashtag ? html` · ${c.hashtag}` : ''}</figcaption></figure>` : ''}

    ${order.map((x) => blocks[x.id]())}

    <footer class="end" data-section="end">${endInner}</footer>
  </main>`}

  <nav class="suite-nav" aria-label="Jump to">
    <a href="#invitation">Invitation</a>
    ${evs.length ? html`<a href="#events">Details</a>` : ''}
    <a href="#rsvp" class="is-key">Reply</a>
  </nav>

  ${f.gallery && gallery.length ? raw('<div class="lightbox" id="lightbox" hidden><img alt="" /><button type="button" aria-label="Close">×</button></div>') : ''}
  ${music && !edit ? html`
  <button class="music" id="music" type="button" aria-pressed="false" aria-label="Play music"><i></i><i></i><i></i></button>
  <audio id="song" src="${c.music_file ? `/uploads/${esc(c.music_file)}` : '/media/nocturne-op37-2.mp3'}" preload="none" loop></audio>` : ''}
  <script src="/static/t/wedding.js?v=${V}" defer></script>
  ${isBook ? html`<script src="/static/t/book.js?v=${V}" defer></script>` : ''}
</body>
</html>`.toString();
}
