import gsap from 'gsap';
import Lenis from 'lenis';
import qrcode from 'qrcode-generator';
import { CONTACT, PACKAGES, COMPARISON, OFFER_NOTE, MESSAGES, PRICES_BY_CURRENCY, naira, whatsappLink } from './config.js';
import { CURRENCIES, FALLBACK_RATES, detectCurrency, rememberCurrency, getRates, priceIn, money } from './currency.js';
import { connectMusic } from './music.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOBILE = matchMedia('(max-width: 820px)').matches || !FINE;
if (REDUCED) document.documentElement.classList.add('reduced');

/* ───────── Referrals: visitors who arrive from a couple's wedding site ───────── */
const REF = (() => {
  const fromUrl = new URLSearchParams(location.search).get('ref');
  try {
    if (fromUrl && /^[a-z0-9-]{2,60}$/.test(fromUrl)) localStorage.setItem('diday-ref', fromUrl);
    return localStorage.getItem('diday-ref') || '';
  } catch { return fromUrl || ''; }
})();
const refNote = REF && !REF.startsWith('sample-') ? ` (I found you through ${location.host}/${REF})` : '';
const wa = (msg) => whatsappLink(msg + refNote);

/* ───────── Design switcher (live samples of each template) ───────── */
{
  const NOTES = {
    'sample-ivory': 'Classic and light, with an arched portrait.',
    'sample-midnight': 'An evening under string lights.',
    'sample-adire': 'Indigo and cream, inspired by adire cloth.',
  };
  const frame = document.getElementById('designFrame');
  document.querySelectorAll('[data-design]').forEach((b) => b.addEventListener('click', () => {
    const slug = b.dataset.design;
    document.querySelectorAll('[data-design]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    frame.src = `/${slug}?embed=1`;
    document.getElementById('designOpen').href = `/${slug}`;
    document.getElementById('designNote').textContent = NOTES[slug];
  }));
}

/* ───────── Content ───────── */
$$('.js-wa').forEach((a) => {
  a.href = wa(MESSAGES[a.dataset.msg] || MESSAGES.general);
  a.target = '_blank';
  a.rel = 'noopener';
});
$('#waNumber').textContent = CONTACT.whatsappDisplay;
$('#year').textContent = new Date().getFullYear();
$('#offerNote').textContent = OFFER_NOTE;
{
  const c = [`<li>WhatsApp: <a href="${wa(MESSAGES.general)}" target="_blank" rel="noopener">${CONTACT.whatsappDisplay}</a></li>`];
  if (CONTACT.email) c.push(`<li>Email: <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></li>`);
  if (CONTACT.instagram) c.push(`<li>Instagram: <a href="https://instagram.com/${CONTACT.instagram}" target="_blank" rel="noopener">@${CONTACT.instagram}</a></li>`);
  $('#footContact').innerHTML = c.join('');
}

$('#plans').innerHTML = PACKAGES.map((p, i) => `
  <article class="plan" data-pkg="${p.id}" data-rise style="transition-delay:${i * 0.12}s">
    <h3>${p.name}</h3>
    <p class="plan__summary">${p.summary}</p>
    <div class="plan__price"><b class="js-launch">${naira(p.launch)}</b><span>usually <s class="js-usual">${naira(p.price)}</s></span></div>
    <p class="plan__time">Ready in ${p.delivery}</p>
    <p class="plan__lead">${p.lead}</p>
    <ul>${p.features.slice(0, 5).map((f) => `<li>${f}</li>`).join('')}</ul>
    <details class="plan__more"><summary>See everything</summary><ul>${p.features.slice(5).map((f) => `<li>${f}</li>`).join('')}</ul></details>
    <a class="button ${p.id === 'standard' ? '' : 'button--line'} js-pkg" href="${wa(MESSAGES.package(p))}" target="_blank" rel="noopener">Start with ${p.name}</a>
  </article>`).join('');

const cell = (v) => (v === true ? '<span class="yes" aria-label="Included">●</span>'
  : v === false ? '<span class="no" aria-label="Not included">–</span>' : v);
$('#compare').innerHTML = `
  <thead><tr><th scope="col"><span class="sr-only">Feature</span></th>${PACKAGES.map((p) => `<th scope="col">${p.name}<small class="js-th" data-pkg="${p.id}">${naira(p.launch)}</small></th>`).join('')}</tr></thead>
  <tbody>${COMPARISON.map(([f, ...v]) => `<tr><th scope="row">${f}</th>${v.map((x) => `<td>${cell(x)}</td>`).join('')}</tr>`).join('')}</tbody>`;

/* ───────── Prices in the visitor's currency ───────── */
{
  let code = detectCurrency();
  let rates = FALLBACK_RATES;
  const select = $('#currency');
  select.innerHTML = Object.entries(CURRENCIES).map(([c, name]) => `<option value="${c}" title="${name}">${c}</option>`).join('');

  const update = () => {
    select.value = code;
    for (const p of PACKAGES) {
      const launch = priceIn(p, 'launch', code, rates);
      const usual = priceIn(p, 'price', code, rates);
      const card = $(`.plan[data-pkg="${p.id}"]`);
      card.querySelector('.js-launch').textContent = money(launch.value, code);
      card.querySelector('.js-usual').textContent = money(usual.value, code);
      card.querySelector('.js-pkg').href = wa(MESSAGES.package(p, money(launch.value, code)));
      $(`.js-th[data-pkg="${p.id}"]`).textContent = money(launch.value, code);
    }
    const from = priceIn(PACKAGES[0], 'launch', code, rates);
    $$('.js-from').forEach((el) => { el.textContent = money(from.value, code); });
  };

  select.addEventListener('change', () => { code = select.value; rememberCurrency(code); update(); });
  update();
  if (code !== 'NGN' || Object.keys(PRICES_BY_CURRENCY).length) getRates().then((r) => { rates = r; update(); });
  else getRates().then((r) => { rates = r; });
}

{
  const qr = qrcode(0, 'M');
  qr.addData(wa(MESSAGES.passes));
  qr.make();
  $('#passQr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  $('#passQr svg').setAttribute('aria-label', 'QR code that opens a WhatsApp chat with Diday');
}

/* Soft light following the pointer on price cards and the pass */
if (FINE) {
  $$('.plan').forEach((el) => el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));
  const card = $('#passCard');
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
    card.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -14}deg`);
  });
  card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
}

/* ───────── Music ───────── */
const music = connectMusic({ button: $('#music'), audio: $('#song') });

/* ───────── Smooth scroll ───────── */
const lenis = REDUCED ? null : new Lenis({ lerp: 0.085 });
if (lenis) gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis?.stop();
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const t = document.querySelector(a.getAttribute('href'));
  if (!t) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(t, { duration: 1.8 }) : t.scrollIntoView({ behavior: 'smooth' });
});

/* ───────── Header ───────── */
const top = $('#top');

/* ───────── Reveals ───────── */
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });

/* ───────── Scroll → walk through the hall ───────── */
let anchors = [];
const measure = () => {
  anchors = $$('[data-z]').map((el) => ({
    y: el.getBoundingClientRect().top + window.scrollY,
    h: el.offsetHeight,
    z: +el.dataset.z,
    veil: el.dataset.veil != null ? +el.dataset.veil : null,
  })).sort((a, b) => a.y - b.y);
};
const zFor = (y) => {
  if (!anchors.length) return 11;
  if (y <= anchors[0].y) return anchors[0].z;
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1];
    if (y < b.y) return a.z + (b.z - a.z) * ((y - a.y) / (b.y - a.y));
  }
  return anchors[anchors.length - 1].z;
};
const veil = $('#veil');
let veilNow = -1;
const veilFor = (y) => {
  const mid = y + innerHeight * 0.5;
  let v = 0;
  for (const a of anchors) if (a.veil != null && mid >= a.y && mid < a.y + a.h) v = a.veil;
  return v;
};

let stage = null;
const onScroll = () => {
  const y = window.scrollY;
  top.classList.toggle('is-scrolled', y > 30);
  if (stage) {
    stage.state.targetZ = zFor(y);
    stage.state.hero = Math.min(1, Math.max(0, y / (innerHeight * 0.85)));
    stage.state.mouseOn = y < innerHeight * 0.5 && FINE ? 1 : 0;
  }
  const v = veilFor(y);
  if (v !== veilNow) { veilNow = v; gsap.to(veil, { opacity: v, duration: 0.8, ease: 'power2.out', overwrite: true }); }
};
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { measure(); stage?.resize(); onScroll(); });
$$('details').forEach((d) => d.addEventListener('toggle', () => { measure(); onScroll(); }));

/* ───────── Pointer ───────── */
window.addEventListener('pointermove', (e) => {
  if (!stage) return;
  if (e.pointerType === 'mouse') stage.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  stage.updateMouseWorld(e.clientX, e.clientY);
}, { passive: true });
if (!FINE) {
  // On phones, touching the name nudges the bulbs
  window.addEventListener('touchmove', (e) => {
    if (!stage || window.scrollY > innerHeight * 0.4) return;
    const t = e.touches[0];
    stage.updateMouseWorld(t.clientX, t.clientY);
    stage.state.mouseOn = 1;
  }, { passive: true });
  window.addEventListener('touchend', () => { if (stage) stage.state.mouseOn = 0; });
  if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    window.addEventListener('deviceorientation', (e) => {
      if (stage && e.gamma != null) stage.setPointer(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 40)));
    }, { passive: true });
  }
}

/* ───────── Arrival ───────── */
async function boot() {
  const started = performance.now();
  let gl = false;
  try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch {}
  if (gl) {
    const { Night } = await import('./scene/Night.js');
    stage = new Night($('#night'), { mobile: MOBILE, reduced: REDUCED });
    gsap.ticker.add(() => stage.update());
    if (import.meta.env.DEV) window.__stage = stage;
    await stage.buildSign();
  } else {
    document.documentElement.classList.add('no-webgl');
    $('#night').remove();
  }
  await document.fonts.ready;
  const wait = Math.max(0, (REDUCED ? 300 : 2900) - (performance.now() - started));
  await new Promise((r) => setTimeout(r, wait));

  measure();
  onScroll();
  $('#arrive').classList.add('is-done');
  document.body.classList.remove('is-loading');
  lenis?.start();
  music?.autoplay();
  if (stage) {
    stage.state.targetZ = zFor(window.scrollY);
    gsap.to(stage.state, { intro: 1, duration: REDUCED ? 0.01 : 3.4, ease: 'power2.inOut', delay: 0.3 });
  }
  setTimeout(() => $$('[data-rise]').forEach((el) => io.observe(el)), REDUCED ? 0 : 1600);
  io.observe($('#steps'));
}
boot();
