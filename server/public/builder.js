// Diday website builder — drag sections, edit inline, see it live.
(() => {
  const state = JSON.parse(document.getElementById('state').textContent);
  const meta = JSON.parse(document.getElementById('meta').textContent);
  const app = document.getElementById('app');
  const SEC = Object.fromEntries(meta.sections.map((s) => [s.id, s]));
  const ORIGIN = location.origin;

  let tab = 'sections', open = null, device = 'phone', dirty = false, saving = false, savedAt = null;

  // Extra template fonts, so the design cards show each template's real type
  const lf = document.createElement('link');
  lf.rel = 'stylesheet';
  lf.href = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@1,400&family=Marcellus&family=Great+Vibes&display=swap';
  document.head.appendChild(lf);

  /* ───────── helpers ───────── */
  const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const get = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), state);
  const set = (path, v) => {
    const ks = path.split('.');
    let o = state;
    ks.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; });
    o[ks.at(-1)] = v;
  };
  const allowed = (id) => { const n = SEC[id]?.needs; return !n || meta.features[state.package][n]; };
  const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'No time set');
  const titleFor = (id) => state.content.titles?.[id] || SEC[id].title;

  const input = (label, path, { type = 'text', rows = 4, hint = '', ph = '' } = {}) => `
    <label class="b-field"><span>${E(label)}</span>
      ${type === 'textarea' ? `<textarea data-path="${path}" rows="${rows}" placeholder="${E(ph)}">${E(get(path))}</textarea>`
        : `<input type="${type}" data-path="${path}" value="${E(get(path))}" placeholder="${E(ph)}" />`}
      ${hint ? `<small>${E(hint)}</small>` : ''}</label>`;
  const titleInput = (id) => `<label class="b-field"><span>Heading</span><input data-path="content.titles.${id}" value="${E(state.content.titles?.[id] || '')}" placeholder="${E(SEC[id].title || 'No heading')}" /></label>`;

  /* ───────── section editors ───────── */
  const editors = {
    welcome: () => input('Welcome note', 'content.welcome', { type: 'textarea', hint: 'A line or two at the top. Leave a blank line between paragraphs.' }),
    quote: () => input('Quote', 'content.quote', { type: 'textarea', rows: 3, ph: 'Two souls, one heart…' }) + input('Attributed to', 'content.quote_by', { ph: 'Optional' }),
    events: () => titleInput('events') + `
      <div class="b-mini">${meta.events.length ? meta.events.map((e) => `<div><b>${E(e.title)}</b><span>${E(fmtWhen(e.starts_at))}${e.venue ? ` · ${E(e.venue)}` : ''}</span></div>`).join('') : '<p>No events yet.</p>'}</div>
      <a class="b-link" href="${meta.base}/events" target="_blank">Add or edit events ↗</a>
      ${!meta.features[state.package].multiEvents && meta.events.length > 1 ? '<p class="b-note">Basic shows the first event only.</p>' : ''}`,
    wear: () => titleInput('wear') + input('Dress code', 'content.dress_code', { type: 'textarea', rows: 3 })
      + (meta.features[state.package].asoebi ? input('Aso-ebi details', 'content.asoebi_note', { type: 'textarea', rows: 3, hint: 'Fabric, price, who to contact, deadline.' }) + colours() : '<p class="b-note">Aso-ebi colours come with Standard and Premium.</p>'),
    story: () => titleInput('story') + input('Story', 'content.story', { type: 'textarea', rows: 8, hint: 'Leave a blank line between paragraphs.' }),
    gallery: () => titleInput('gallery') + `<div class="b-thumbs">${meta.gallery.length ? meta.gallery.slice(0, 9).map((f) => `<img src="/uploads/${E(f)}" alt="" />`).join('') : '<p>No gallery photos yet.</p>'}</div>
      <a class="b-link" href="${meta.base}/photos" target="_blank">Upload or manage photos ↗</a>`,
    travel: () => titleInput('travel') + input('Travel and stay', 'content.travel', { type: 'textarea', rows: 6, hint: 'Hotels nearby, airport transfers, getting around. Helpful for guests flying in.' }),
    faq: () => titleInput('faq') + faq(),
    rsvp: () => titleInput('rsvp') + input('Reply by', 'content.rsvp_deadline', { type: 'date' }),
    wishes: () => titleInput('wishes') + '<p class="b-note">Guests leave wishes here. Moderate them in the Wishes tab.</p>',
    gifts: () => titleInput('gifts') + input('Gift details', 'content.gifts', { type: 'textarea', rows: 4, hint: 'Registry links or account details.' }),
  };
  function colours() {
    const cs = state.content.asoebi_colours;
    return `<div class="b-field"><span>Colours</span>
      ${cs.map((c, i) => `<div class="b-row"><input type="color" data-path="content.asoebi_colours.${i}.hex" value="${E(c.hex || '#cccccc')}" /><input data-path="content.asoebi_colours.${i}.name" value="${E(c.name)}" placeholder="Name, e.g. Navy" /><button class="b-x" data-action="del-colour" data-i="${i}" aria-label="Remove colour">×</button></div>`).join('')}
      ${cs.length < 6 ? '<button class="b-add" data-action="add-colour">+ Add a colour</button>' : ''}</div>`;
  }
  function faq() {
    const qs = state.content.faq;
    return `<div class="b-field"><span>Questions</span>
      ${qs.map((x, i) => `<div class="b-qa"><input data-path="content.faq.${i}.q" value="${E(x.q)}" placeholder="Question, e.g. Can I bring my children?" /><textarea data-path="content.faq.${i}.a" rows="2" placeholder="Answer">${E(x.a)}</textarea><button class="b-x" data-action="del-faq" data-i="${i}" aria-label="Remove question">×</button></div>`).join('')}
      ${qs.length < 15 ? '<button class="b-add" data-action="add-faq">+ Add a question</button>' : ''}</div>`;
  }

  /* ───────── panels ───────── */
  const tierFor = (id) => (SEC[id]?.needs ? (meta.features.standard[SEC[id].needs] ? 'Standard' : 'Premium') : '');
  function sectionsPanel() {
    return `
      <p class="b-help">Drag to reorder. Use the eye to show or hide. Click any part of the preview to jump to it.</p>
      <button class="b-item b-item--fixed ${open === 'hero' ? 'is-open' : ''}" data-action="goto-details"><span class="b-item__name">Cover</span><small>Names, date and photo</small></button>
      <ul class="b-list" id="list">${state.content.sections.map((s) => {
        const ok = allowed(s.id);
        return `<li class="b-item ${open === s.id ? 'is-open' : ''} ${s.on ? '' : 'is-off'} ${ok ? '' : 'is-locked'}" data-id="${s.id}">
          <div class="b-item__head">
            <button class="b-handle" aria-label="Drag to reorder ${E(SEC[s.id].label)}" title="Drag, or use arrow keys">⋮⋮</button>
            <button class="b-item__name" data-action="toggle-open">${E(SEC[s.id].label)}${ok ? '' : `<em>${tierFor(s.id)}+</em>`}</button>
            <button class="b-eye" data-action="toggle-on" aria-pressed="${s.on}" aria-label="${s.on ? 'Hide' : 'Show'} ${E(SEC[s.id].label)}" ${ok ? '' : 'disabled'}>${s.on ? eye : eyeOff}</button>
          </div>
          ${open === s.id ? `<div class="b-item__body">${ok ? editors[s.id]() : `<p class="b-note">This section is part of ${tierFor(s.id)}. <button class="b-linkbtn" data-action="upgrade" data-v="${tierFor(s.id).toLowerCase()}">Switch to ${tierFor(s.id)}</button></p>`}</div>` : ''}
        </li>`; }).join('')}</ul>
      <button class="b-item b-item--fixed" data-action="noop" disabled><span class="b-item__name">Footer</span><small>Monogram, names and hashtag</small></button>`;
  }
  const ACCENTS = { ivory: ['#7F96B8', '#B08D57', '#9C6B7A', '#5E7D6A'], midnight: ['#FFE2B4', '#E8B4C8', '#B9D3F0', '#F2C57C'], adire: ['#B4683A', '#C99A3D', '#7E9C8A', '#A2546B'] };
  function designPanel() {
    const t = state.template, s = state.content.style;
    return `
      <h3 class="b-h">Template</h3>
      <div class="b-templates">${Object.entries(meta.templates).map(([k, label]) => `
        <button class="b-tpl b-tpl--${k} ${t === k ? 'is-on' : ''}" data-action="template" data-v="${k}">
          <span class="b-tpl__art"><i>${E(state.partner1[0] || 'A')}&amp;${E(state.partner2[0] || 'B')}</i></span>
          <b>${E(label.split(' — ')[0])}</b><small>${E(label.split(' — ')[1] || '')}</small>
        </button>`).join('')}</div>
      <h3 class="b-h">Cover layout</h3>
      ${t === 'ivory' ? `<p class="b-note">Ivory opens as an envelope with the invitation card inside, so it has no cover layout to choose.</p>
      <h3 class="b-h">Presentation</h3>
      <div class="b-heroes b-heroes--two">
        <button class="b-heroopt ${s.layout !== 'book' ? 'is-on' : ''}" data-action="layout" data-v="cards"><span class="b-heroopt__art b-heroopt__art--cards"><i></i><i></i></span>Cards on a table</button>
        <button class="b-heroopt ${s.layout === 'book' ? 'is-on' : ''}" data-action="layout" data-v="book"><span class="b-heroopt__art b-heroopt__art--book"><i></i><i></i></span>Booklet, turn the pages</button>
      </div>` : `
      <div class="b-heroes">${Object.entries(meta.heroes).map(([k, label]) => `
        <button class="b-heroopt ${s.hero === k ? 'is-on' : ''}" data-action="hero" data-v="${k}"><span class="b-heroopt__art b-heroopt__art--${k}"><i></i><i></i></span>${E(label)}</button>`).join('')}</div>`}
      <h3 class="b-h">Accent colour</h3>
      <div class="b-accents">
        <button class="b-swatch b-swatch--auto ${!s.accent ? 'is-on' : ''}" data-action="accent" data-v="" title="Template default">Auto</button>
        ${(ACCENTS[t] || []).map((c) => `<button class="b-swatch ${s.accent === c.toLowerCase() ? 'is-on' : ''}" data-action="accent" data-v="${c}" style="--c:${c}" aria-label="Accent ${c}"></button>`).join('')}
        <label class="b-swatch b-swatch--custom" title="Custom colour"><input type="color" data-path="content.style.accent" value="${E(s.accent || '#888888')}" />+</label>
      </div>
      <h3 class="b-h">Music</h3>
      <label class="b-check"><input type="checkbox" data-path="content.music" data-type="bool" ${state.content.music !== false ? 'checked' : ''} ${meta.features[state.package].music ? '' : 'disabled'} /> Background music with a play button${meta.features[state.package].music ? '' : ' (Standard and Premium)'}</label>`;
  }
  function detailsPanel() {
    return `
      <div class="b-grid">${input('First name', 'partner1')}${input('Second name', 'partner2')}</div>
      <div class="b-grid">${input('Wedding date', 'wedding_date', { type: 'date' })}${input('City', 'city')}</div>
      ${input('Web address', 'slug', { hint: `${meta.host}/${state.slug}` })}
      ${input('Hashtag', 'content.hashtag', { ph: '#BisTun27' })}
      <label class="b-field"><span>Package</span><select data-path="package">${Object.entries(meta.packages).map(([k, l]) => `<option value="${k}" ${state.package === k ? 'selected' : ''}>${l}</option>`).join('')}</select><small>Changing the package switches sections on or off.</small></label>
      <div class="b-field"><span>Cover photo</span>
        ${meta.cover ? `<img class="b-cover" src="/uploads/${E(meta.cover)}" alt="" />` : '<p class="b-note">No cover photo yet. Templates look their best with one.</p>'}
        <a class="b-link" href="${meta.base}/photos" target="_blank">Upload or change photos ↗</a></div>`;
  }

  /* ───────── shell ───────── */
  function shell() {
    app.innerHTML = `
      <header class="b-top">
        <a class="b-back" href="${meta.base}" aria-label="Back to the wedding">←</a>
        <div class="b-title"><b>${E(state.partner1)} &amp; ${E(state.partner2)}</b><span class="pill pill--${state.status}">${state.status === 'published' ? 'Live' : 'Draft'}</span></div>
        <div class="b-devices" role="group" aria-label="Preview size">
          ${['phone', 'tablet', 'desktop'].map((d) => `<button data-action="device" data-v="${d}" class="${device === d ? 'is-on' : ''}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}
        </div>
        <span class="b-status" id="status"></span>
        <a class="btn btn--line btn--sm" id="viewLink" href="/${E(state.slug)}${state.status === 'published' ? '' : '?preview=1'}" target="_blank">${state.status === 'published' ? 'View site' : 'Preview'}</a>
        <button class="btn btn--line btn--sm" data-action="publish">${state.status === 'published' ? 'Unpublish' : 'Publish'}</button>
        <button class="btn btn--sm" data-action="save" id="saveBtn">Save</button>
      </header>
      <div class="b-body">
        <aside class="b-side">
          <nav class="b-tabs">${[['sections', 'Sections'], ['design', 'Design'], ['details', 'Details']].map(([k, l]) => `<button data-action="tab" data-v="${k}" class="${tab === k ? 'is-on' : ''}">${l}</button>`).join('')}</nav>
          <div class="b-panel" id="panel"></div>
        </aside>
        <main class="b-stage"><div class="b-frame b-frame--${device}" id="frame"><iframe id="pv" title="Live preview"></iframe><div class="b-loading" id="loading"></div></div></main>
      </div>
      <div class="b-toast" id="toast" hidden></div>`;
    panel();
    status();
  }
  // Switch tabs without rebuilding the preview iframe
  const tabs = () => { document.querySelectorAll('.b-tabs button').forEach((x) => x.classList.toggle('is-on', x.dataset.v === tab)); panel(); };
  const panel = () => {
    const p = document.getElementById('panel');
    const y = p.scrollTop;
    p.innerHTML = tab === 'sections' ? sectionsPanel() : tab === 'design' ? designPanel() : detailsPanel();
    p.scrollTop = y;
  };
  function status() {
    const s = document.getElementById('status'), b = document.getElementById('saveBtn');
    s.textContent = saving ? 'Saving…' : dirty ? 'Unsaved changes' : savedAt ? 'All changes saved' : '';
    s.classList.toggle('is-dirty', dirty);
    b.disabled = !dirty || saving;
  }
  const toast = (msg, bad) => {
    const t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false; t.classList.toggle('is-bad', !!bad);
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200);
  };
  const change = (rerender) => { dirty = true; status(); if (rerender) panel(); schedule(); };

  /* ───────── live preview ───────── */
  const pv = () => document.getElementById('pv');
  let timer, seq = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(refresh, 350); };
  async function refresh() {
    const n = ++seq;
    document.getElementById('loading').classList.add('is-on');
    try {
      const r = await fetch(`${meta.base}/builder/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) });
      const htmlText = await r.text();
      if (n !== seq) return;
      const f = pv();
      const y = f.contentWindow?.scrollY || 0;
      f.onload = () => {
        f.contentWindow.scrollTo(0, y);
        if (open) f.contentWindow.postMessage({ type: 'diday:show', section: open === 'hero' ? 'hero' : open, scroll: false }, ORIGIN);
        document.getElementById('loading').classList.remove('is-on');
      };
      f.srcdoc = htmlText;
    } catch { document.getElementById('loading').classList.remove('is-on'); toast('Preview could not load. Check your connection.', true); }
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== ORIGIN || e.data?.type !== 'diday:pick') return;
    const id = e.data.section;
    if (id === 'hero' || id === 'end') { tab = id === 'hero' ? 'details' : 'sections'; open = id === 'hero' ? 'hero' : open; }
    else if (SEC[id]) { tab = 'sections'; open = id; }
    tabs(); setTimeout(() => document.querySelector('.b-item.is-open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
    refresh();
  });
  const showInPreview = (id) => pv().contentWindow?.postMessage({ type: 'diday:show', section: id }, ORIGIN);

  /* ───────── save / publish ───────── */
  async function save() {
    if (saving) return false;
    saving = true; status();
    try {
      const r = await fetch(`${meta.base}/builder/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Could not save.');
      state.slug = j.slug; dirty = false; savedAt = j.savedAt;
      const v = document.getElementById('viewLink');
      v.href = `/${state.slug}${state.status === 'published' ? '' : '?preview=1'}`;
      toast('Saved');
      return true;
    } catch (x) { toast(x.message, true); return false; }
    finally { saving = false; status(); }
  }

  /* ───────── events ───────── */
  app.addEventListener('input', (e) => {
    const el = e.target.closest('[data-path]');
    if (!el) return;
    const v = el.dataset.type === 'bool' ? el.checked : el.value;
    set(el.dataset.path, v);
    change(false);
    if (['partner1', 'partner2'].includes(el.dataset.path)) document.querySelector('.b-title b').textContent = `${state.partner1} & ${state.partner2}`;
  });
  app.addEventListener('change', (e) => { if (e.target.matches('select[data-path="package"]')) { change(true); } });

  app.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action, v = b.dataset.v;
    const li = b.closest('li[data-id]');
    if (a === 'tab') { tab = v; tabs(); }
    else if (a === 'device') { device = v; const f = document.getElementById('frame'); f.className = `b-frame b-frame--${v}`; document.querySelectorAll('.b-devices button').forEach((x) => x.classList.toggle('is-on', x.dataset.v === v)); }
    else if (a === 'toggle-open') { open = open === li.dataset.id ? null : li.dataset.id; panel(); if (open) showInPreview(open); }
    else if (a === 'toggle-on') { const s = state.content.sections.find((x) => x.id === li.dataset.id); s.on = !s.on; change(true); }
    else if (a === 'goto-details') { tab = 'details'; open = 'hero'; tabs(); showInPreview('hero'); }
    else if (a === 'upgrade') { state.package = v; change(true); }
    else if (a === 'template') { state.template = v; state.content.style.accent = ''; change(true); }
    else if (a === 'hero') { state.content.style.hero = v; change(true); }
    else if (a === 'layout') { state.content.style.layout = v; change(true); }
    else if (a === 'accent') { state.content.style.accent = v; change(true); }
    else if (a === 'add-colour') { state.content.asoebi_colours.push({ name: '', hex: '#cccccc' }); change(true); }
    else if (a === 'del-colour') { state.content.asoebi_colours.splice(+b.dataset.i, 1); change(true); }
    else if (a === 'add-faq') { state.content.faq.push({ q: '', a: '' }); change(true); }
    else if (a === 'del-faq') { state.content.faq.splice(+b.dataset.i, 1); change(true); }
    else if (a === 'save') { await save(); }
    else if (a === 'publish') {
      if (dirty && !(await save())) return;
      const label = state.status === 'published' ? 'Unpublish this site? Guests will no longer see it.' : 'Publish this site so guests can see it?';
      if (!confirm(label)) return;
      await fetch(`${meta.base}/publish`, { method: 'POST' });
      location.reload();
    }
  });

  /* Drag to reorder (mouse, touch and pen), plus arrow keys on the handle */
  let drag = null;
  const commitOrder = () => {
    const list = document.getElementById('list');
    const on = Object.fromEntries(state.content.sections.map((s) => [s.id, s.on]));
    state.content.sections = [...list.children].map((li) => ({ id: li.dataset.id, on: on[li.dataset.id] }));
    change(false);
  };
  app.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.b-handle');
    if (!h) return;
    e.preventDefault();
    const li = h.closest('li');
    drag = { li, h, moved: false };
    li.classList.add('is-drag');
    h.setPointerCapture(e.pointerId);
  });
  app.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const list = document.getElementById('list');
    const others = [...list.children].filter((x) => x !== drag.li);
    let before = null;
    for (const it of others) { const r = it.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = it; break; } }
    if (drag.li.nextElementSibling !== before) { list.insertBefore(drag.li, before); drag.moved = true; }
  });
  const endDrag = () => { if (!drag) return; drag.li.classList.remove('is-drag'); const moved = drag.moved; drag = null; if (moved) commitOrder(); };
  app.addEventListener('pointerup', endDrag);
  app.addEventListener('pointercancel', endDrag);
  app.addEventListener('keydown', (e) => {
    const h = e.target.closest('.b-handle');
    if (h && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const li = h.closest('li'), list = li.parentElement;
      if (e.key === 'ArrowUp' && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
      if (e.key === 'ArrowDown' && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
      commitOrder(); h.focus();
    }
  });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (dirty) save(); } });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  const eye = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const eyeOff = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.8 8.5 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3"/></svg>';

  shell();
  refresh();
})();
