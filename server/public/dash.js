// Small conveniences for the dashboards.
document.addEventListener('click', (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    e.preventDefault();
    navigator.clipboard?.writeText(copy.dataset.copy).then(() => {
      const t = copy.textContent;
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = t; }, 1400);
    });
    return;
  }
  const row = e.target.closest('tr[data-href]');
  if (row && !e.target.closest('a, button, form')) location.href = row.dataset.href;
});

document.addEventListener('submit', (e) => {
  const msg = e.target.dataset.confirm;
  if (msg && !confirm(msg)) e.preventDefault();
});

// Clear the ?msg= flash from the address bar so a refresh doesn't repeat it.
if (location.search.includes('msg=')) {
  const u = new URL(location.href);
  u.searchParams.delete('msg');
  history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
}
