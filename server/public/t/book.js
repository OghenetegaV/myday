// Ivory booklet: 3D page turns. Swipe, tap the page edge, use the arrows, or jump via links.
(() => {
  const book = document.getElementById('book');
  if (!book) return;
  const pages = [...book.querySelectorAll('.page')];
  const n = pages.length;
  const prevBtn = document.getElementById('pagePrev');
  const nextBtn = document.getElementById('pageNext');
  const no = document.getElementById('pageNo');
  const hint = document.getElementById('bookHint');
  const ORIGIN = window.origin && window.origin !== 'null' ? window.origin : location.origin;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TURN = reduced ? 0 : 1000;
  let i = 0;

  // Unturned pages stack with the first on top; turned pages sit underneath, out of sight.
  pages.forEach((p, k) => { p.style.zIndex = String(n - k); });

  const ui = () => {
    pages.forEach((p, k) => {
      const cur = k === i;
      p.classList.toggle('is-current', cur);
      p.setAttribute('aria-hidden', String(!cur));
      p.inert = !cur;
    });
    no.textContent = `${i + 1} / ${n}`;
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === n - 1;
  };

  function go(k, { quiet = false } = {}) {
    k = Math.max(0, Math.min(n - 1, k));
    if (k === i) return;
    const forward = k > i;
    const from = i;
    i = k;
    if (forward) {
      for (let j = from; j < k; j++) {
        const p = pages[j];
        p.style.transitionDelay = `${(j - from) * 90}ms`;
        p.style.zIndex = String(n + 20 + j);           // stay on top while it turns
        p.classList.add('is-turned');
        setTimeout(() => { if (p.classList.contains('is-turned')) p.style.zIndex = String(j); }, TURN + (j - from) * 90);
      }
    } else {
      for (let j = from - 1; j >= k; j--) {
        const p = pages[j];
        p.style.transitionDelay = `${(from - 1 - j) * 90}ms`;
        p.style.zIndex = String(n + 20 + (n - j));      // come back over the current page
        p.classList.remove('is-turned');
        setTimeout(() => { if (!p.classList.contains('is-turned')) p.style.zIndex = String(n - j); }, TURN + (from - 1 - j) * 90);
      }
    }
    pages[i].querySelector('.card__in, .invite__in')?.scrollTo?.(0, 0);
    ui();
    if (!quiet && hint) hint.classList.add('is-gone');
  }
  const next = () => go(i + 1);
  const prev = () => go(i - 1);

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
  });

  // Swipe, or tap near the page edge
  const interactive = 'a, button, input, textarea, select, label, summary, details, .print';
  let start = null;
  book.addEventListener('dragstart', (e) => e.preventDefault()); // photos must not hijack a swipe
  book.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY, t: Date.now(), target: e.target }; });
  book.addEventListener('pointerup', (e) => {
    if (!start || document.body.classList.contains('is-edit')) { start = null; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    const onControl = start.target.closest(interactive);
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { dx < 0 ? next() : prev(); }
    else if (!onControl && Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - start.t < 450) {
      const r = book.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (x > 0.78) next(); else if (x < 0.22) prev();
    }
    start = null;
  });

  // Links like #rsvp or #events open that page
  const indexOf = (id) => pages.findIndex((p) => p.id === id || p.dataset.section === id);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const k = indexOf(a.getAttribute('href').slice(1));
    if (k < 0) return;
    e.preventDefault();
    go(k);
  });

  // Builder preview: show the page for the section being edited
  window.addEventListener('message', (e) => {
    if (e.origin !== ORIGIN || e.data?.type !== 'diday:show') return;
    const k = indexOf(e.data.section === 'hero' ? 'invitation' : e.data.section);
    if (k >= 0) go(k, { quiet: true });
  });

  ui();
})();
