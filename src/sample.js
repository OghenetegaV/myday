import { connectMusic } from './music.js';

const $ = (s) => document.querySelector(s);
if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('is-embed');

// Countdown to 10:00 am, Saturday 14 August 2027 (Lagos time)
const wedding = new Date('2027-08-14T10:00:00+01:00');
const tick = () => {
  let s = Math.max(0, Math.floor((wedding - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  $('#cdDays').textContent = d;
  $('#cdHours').textContent = h;
  $('#cdMins').textContent = Math.floor(s / 60);
};
tick();
setInterval(tick, 30000);

// RSVP (sample: nothing is sent)
const form = $('#rsvpForm');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.elements.name.value.trim();
  $('#rsvpError').hidden = !!name;
  if (!name) { form.elements.name.focus(); return; }
  $('#rsvpName').textContent = name.split(' ')[0];
  form.hidden = true;
  const thanks = $('#rsvpThanks');
  thanks.hidden = false;
  thanks.focus();
});

connectMusic({ button: $('#music'), audio: $('#song'), labels: ['Play our song', 'Pause our song'] });
