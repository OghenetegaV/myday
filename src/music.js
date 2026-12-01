// Background music: starts on its own (as soon as the browser allows), fades gently in and out,
// remembers if the visitor turns it off, pauses when the tab is hidden,
// and steps aside if the sample site starts its own.

export function connectMusic({ button, audio, volume = 0.45, labels = ['Play music', 'Pause music'] }) {
  if (!button || !audio) return;
  const label = button.querySelector('.music__label');
  let fade;
  let wasPlaying = false;

  const set = (on) => {
    button.setAttribute('aria-pressed', String(on));
    if (label) label.textContent = on ? labels[1] : labels[0];
    button.setAttribute('aria-label', on ? labels[1] : labels[0]);
  };

  const ramp = (to, ms, done) => {
    clearInterval(fade);
    const from = audio.volume;
    const start = performance.now();
    fade = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / ms);
      audio.volume = from + (to - from) * t;
      if (t === 1) { clearInterval(fade); done?.(); }
    }, 30);
  };

  const play = async () => {
    audio.volume = 0;
    try { await audio.play(); } catch { set(false); return; }
    set(true);
    ramp(volume, 1800);
    document.querySelectorAll('iframe').forEach((f) => f.contentWindow?.postMessage('diday:site-music-on', location.origin));
    if (window.parent !== window) window.parent.postMessage('diday:sample-music-on', location.origin);
  };
  const pause = () => {
    set(false);
    ramp(0, 600, () => audio.pause());
  };

  const PREF = 'diday-music';
  const remember = (v) => { try { localStorage.setItem(PREF, v); } catch {} };
  const optedOut = () => { try { return localStorage.getItem(PREF) === 'off'; } catch { return false; } };

  button.addEventListener('click', () => {
    if (audio.paused || button.getAttribute('aria-pressed') === 'false') { remember('on'); play(); }
    else { remember('off'); pause(); }
  });

  /* Start on its own. Browsers only allow sound after the visitor interacts with the page,
     so we try straight away, and otherwise begin on their first tap, click or key press. */
  const autoplay = async () => {
    if (optedOut()) return;
    await play();
    if (!audio.paused) return;
    const gestures = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
    const onGesture = (e) => {
      gestures.forEach((g) => window.removeEventListener(g, onGesture, true));
      if (button.contains(e.target) || optedOut() || !audio.paused) return; // the button handles its own click
      play();
    };
    gestures.forEach((g) => window.addEventListener(g, onGesture, true));
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasPlaying = !audio.paused; if (wasPlaying) audio.pause(); }
    else if (wasPlaying) audio.play().catch(() => {});
  });

  // The embedded sample site tells us when it starts its own music.
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || audio.paused) return;
    if (e.data === 'diday:sample-music-on' || e.data === 'diday:site-music-on') pause();
  });

  set(false);
  return { play, pause, autoplay };
}
