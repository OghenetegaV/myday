// Door check-in: camera QR scanning with jsQR, plus manual lookup.
(() => {
  const root = document.querySelector('.scanner');
  const slug = root.dataset.slug;
  const api = (p, opts) => fetch(`/api/checkin/${slug}${p}`, { headers: { 'Content-Type': 'application/json' }, ...opts }).then((r) => r.json());
  const $ = (s) => document.querySelector(s);
  const result = $('#result');
  const time = (d) => (d ? new Date(d.replace(' ', 'T') + 'Z').toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

  const showCounts = (c) => { if (c) $('#counts').textContent = `${c.arrived}/${c.invitations} invitations · ${c.arrivedPeople}/${c.people} people`; };
  api('/counts').then(showCounts);
  setInterval(() => api('/counts').then(showCounts), 15000);

  const show = (r) => {
    result.hidden = false;
    result.className = 'result';
    if (r.status === 'ok') {
      result.classList.add('result--ok');
      result.innerHTML = '<b></b><span></span>';
      result.querySelector('b').textContent = `Welcome, ${r.guest.name}`;
      result.querySelector('span').textContent = `Admits ${r.guest.party_size}${r.guest.table_no ? ` · Table ${r.guest.table_no}` : ''}`;
      navigator.vibrate?.(60);
    } else if (r.status === 'duplicate') {
      result.classList.add('result--dup');
      result.innerHTML = '<b></b><span></span>';
      result.querySelector('b').textContent = `Already checked in: ${r.guest.name}`;
      result.querySelector('span').textContent = `First scanned at ${time(r.firstAt)}. Please check the name before letting them in.`;
      navigator.vibrate?.([80, 60, 80]);
    } else {
      result.classList.add('result--bad');
      result.innerHTML = '<b>Not on the guest list</b><span>This code is not a pass for this wedding. Try searching by name.</span>';
      navigator.vibrate?.([150]);
    }
    showCounts(r.counts);
  };

  const checkIn = (code, method = 'scan') => api('/scan', { method: 'POST', body: JSON.stringify({ code, method }) }).then(show);

  /* Camera */
  const video = $('#cam');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let last = '', lastAt = 0;
  const loop = () => {
    if (video.readyState === video.HAVE_ENOUGH_DATA && window.jsQR) {
      const w = (canvas.width = Math.min(640, video.videoWidth));
      const h = (canvas.height = Math.round((video.videoHeight / video.videoWidth) * w));
      ctx.drawImage(video, 0, 0, w, h);
      const code = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      const now = Date.now();
      if (code && code.data && (code.data !== last || now - lastAt > 4000)) {
        last = code.data; lastAt = now;
        checkIn(code.data);
      }
    }
    requestAnimationFrame(loop);
  };
  $('#startCam').addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = stream;
      await video.play();
      document.querySelector('.scanner__view').classList.add('is-live');
      loop();
    } catch {
      show({ status: 'unknown' });
      result.innerHTML = '<b>Camera unavailable</b><span>Allow camera access in your browser settings, or search guests by name below.</span>';
    }
  });

  /* Manual lookup */
  const list = $('#matches');
  let t;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const rows = await api(`/search?q=${encodeURIComponent(e.target.value)}`);
      list.innerHTML = '';
      for (const g of rows) {
        const li = document.createElement('li');
        li.innerHTML = '<div><b></b><span></span></div><button class="btn btn--sm"></button>';
        li.querySelector('b').textContent = g.name;
        li.querySelector('span').textContent = `Admits ${g.party_size}${g.table_no ? ` · Table ${g.table_no}` : ''}${g.checked_at ? ` · arrived ${time(g.checked_at)}` : ''}`;
        const b = li.querySelector('button');
        b.textContent = g.checked_at ? 'Check in again' : 'Check in';
        if (g.checked_at) b.classList.add('btn--line');
        b.addEventListener('click', () => { checkIn(g.token, 'manual'); e.target.value = ''; list.innerHTML = ''; });
        list.appendChild(li);
      }
    }, 200);
  });
  $('#lookup').addEventListener('submit', (e) => e.preventDefault());
})();
