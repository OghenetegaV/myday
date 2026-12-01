// Guest-facing behaviour for Diday wedding sites.
(() => {
  const $ = (s) => document.querySelector(s);

  // Builder preview: clicking a part of the page selects it in the editor
  const ORIGIN = window.origin && window.origin !== 'null' ? window.origin : location.origin;
  if (document.body.classList.contains('is-edit')) {
    document.addEventListener('click', (e) => {
      const s = e.target.closest('[data-section]');
      if (e.target.closest('a, button, input, select, textarea, label, summary')) e.preventDefault();
      if (!s) return;
      document.querySelectorAll('.is-picked').forEach((x) => x.classList.remove('is-picked'));
      s.classList.add('is-picked');
      parent.postMessage({ type: 'diday:pick', section: s.dataset.section }, ORIGIN);
    }, true);
    window.addEventListener('message', (e) => {
      if (e.origin !== ORIGIN || e.data?.type !== 'diday:show') return;
      const s = document.querySelector(`[data-section="${e.data.section}"]`);
      document.querySelectorAll('.is-picked').forEach((x) => x.classList.remove('is-picked'));
      if (s) { s.classList.add('is-picked'); if (e.data.scroll !== false) s.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  }

  // Gentle reveal as sections come into view
  const rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !document.body.classList.contains('is-edit')) {
    const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -10% 0px' });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add('is-in'));

  // Gallery viewer
  const lb = $('#lightbox');
  if (lb) {
    const img = lb.querySelector('img');
    document.addEventListener('click', (e) => {
      const it = e.target.closest('.gallery__item, .print');
      if (!it || document.body.classList.contains('is-edit')) return;
      img.src = it.dataset.full; lb.hidden = false;
    });
    const close = () => { lb.hidden = true; img.removeAttribute('src'); };
    lb.addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lb.hidden) close(); });
  }

  // Countdown
  const cd = $('.count');
  if (cd) {
    const to = new Date(cd.dataset.to);
    const tick = () => {
      let s = Math.max(0, Math.floor((to - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      cd.querySelector('[data-d]').textContent = d;
      cd.querySelector('[data-h]').textContent = h;
      cd.querySelector('[data-m]').textContent = Math.floor(s / 60);
    };
    tick(); setInterval(tick, 30000);
  }

  // Music
  const btn = $('#music'), audio = $('#song');
  let fade;
  const ramp = (to, ms, done) => {
    clearInterval(fade);
    const from = audio.volume, t0 = performance.now();
    fade = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = from + (to - from) * t;
      if (t === 1) { clearInterval(fade); done && done(); }
    }, 30);
  };
  const play = () => {
    if (!audio) return;
    audio.volume = 0;
    audio.play().then(() => { btn.setAttribute('aria-pressed', 'true'); ramp(0.5, 1800); if (parent !== window) parent.postMessage('diday:sample-music-on', ORIGIN); }).catch(() => {});
  };
  const pause = () => { btn.setAttribute('aria-pressed', 'false'); ramp(0, 500, () => audio.pause()); };
  if (btn) btn.addEventListener('click', () => (audio.paused ? play() : pause()));
  window.addEventListener('message', (e) => { if (audio && e.data === 'diday:site-music-on' && !audio.paused) pause(); });
  document.addEventListener('visibilitychange', () => { if (audio && document.hidden && !audio.paused) pause(); });

  // Opening card
  const opening = $('#opening');
  if (opening) {
    document.body.classList.add('is-locked');
    $('#openBtn').addEventListener('click', () => {
      opening.classList.add('is-open');
      document.body.classList.remove('is-locked');
      play();
    });
  }

  const post = async (url, form) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
    return j;
  };

  // RSVP
  const rf = $('#rsvpForm');
  if (rf) rf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = rf.querySelector('.form__error'), b = rf.querySelector('button');
    err.hidden = true; b.disabled = true;
    try {
      await post(`/api/w/${rf.dataset.slug}/rsvp`, rf);
      const first = (rf.elements.name.value || '').trim().split(' ')[0];
      const th = $('#rsvpThanks');
      th.querySelector('.thanks__t span').textContent = first ? `, ${first}` : '';
      rf.hidden = true; th.hidden = false; th.focus();
    } catch (x) { err.textContent = x.message; err.hidden = false; }
    b.disabled = false;
  });

  // Wishes
  const wf = $('#wishForm');
  if (wf) wf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = wf.querySelector('button');
    b.disabled = true;
    try {
      const j = await post(`/api/w/${wf.dataset.slug}/wish`, wf);
      const li = document.createElement('li');
      li.className = 'is-new';
      li.innerHTML = '<p></p><span></span>';
      li.querySelector('p').textContent = j.wish.message;
      li.querySelector('span').textContent = j.wish.name;
      $('#wishList').prepend(li);
      wf.elements.message.value = '';
    } catch (x) { alert(x.message); }
    b.disabled = false;
  });
})();
