// Diday server: landing site, dashboards, wedding sites and APIs.
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { one } from './db.js';
import { loadSession, requireAdmin, requireCouple, sameOrigin, startSession, endSession, checkPassword, cleanupSessions, limit } from './auth.js';
import { page, html } from './views/ui.js';
import { adminRouter } from './routes/admin.js';
import { weddingRouter } from './routes/wedding.js';
import { builderRouter } from './routes/builder.js';
import { usherRouter, usherApi } from './routes/usher.js';
import { publicApi, siteRouter } from './routes/public.js';
import { ROOT, UPLOADS, PUBLIC, SITE } from './paths.js';

const app = express();
const PORT = +process.env.PORT || 4321;
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  next();
});

/* Static files */
app.get('/static/vendor/jsQR.js', (req, res) => res.set('Cache-Control', 'public, max-age=86400').sendFile(join(ROOT, 'node_modules/jsqr/dist/jsQR.js')));
app.use('/static', express.static(PUBLIC, { maxAge: '365d', immutable: false, setHeaders: (res, _f) => { if (!res.req.query.v) res.setHeader('Cache-Control', 'no-cache'); } }));
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d', fallthrough: false }));
if (existsSync(SITE)) app.use(express.static(SITE, { index: 'index.html', maxAge: '1h', setHeaders: (res, file) => { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
else app.use('/media', express.static(join(ROOT, 'public/media')), express.static(join(ROOT, 'public')));

app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(express.json({ limit: '50kb' }));
app.use(loadSession);
app.use(sameOrigin);

/* Sign in / out */
app.get('/login', (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'admin' ? '/admin' : '/dashboard');
  res.send(page({
    title: 'Sign in', bodyClass: 'auth',
    body: html`<div class="center">
      <a class="brand-script" href="/">Diday</a>
      <form class="card authcard" method="post" action="/login">
        <h1>Sign in</h1>
        <p class="muted">For the Diday team and couples.</p>
        <input type="hidden" name="next" value="${req.query.next || ''}" />
        <label class="field"><span>Email</span><input type="email" name="email" autocomplete="username" required autofocus /></label>
        <label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required /></label>
        ${req.query.msg ? html`<p class="no">${req.query.msg}</p>` : ''}
        <button class="btn btn--block">Sign in</button>
      </form></div>`,
  }));
});
app.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!limit(`login:${req.ip}`, 10, 15 * 60e3)) return res.redirect('/login?msg=' + encodeURIComponent('Too many attempts. Try again in a few minutes.'));
  const u = one('SELECT * FROM users WHERE email = ?', email);
  if (!u || !checkPassword(String(req.body.password || ''), u.password_hash)) return res.redirect('/login?msg=' + encodeURIComponent('Email or password is not right.'));
  startSession(res, { userId: u.id });
  const next = String(req.body.next || '');
  res.redirect(next.startsWith('/') && !next.startsWith('//') ? next : u.role === 'admin' ? '/admin' : '/dashboard');
});
app.post('/logout', (req, res) => { endSession(req, res); res.redirect('/login'); });

/* Dashboards */
app.use('/admin/w/:id/builder', requireAdmin, builderRouter);
app.use('/admin/w/:id', requireAdmin, weddingRouter({ role: 'admin' }));
app.use('/admin', requireAdmin, adminRouter);
app.use('/dashboard', requireCouple, weddingRouter({ role: 'couple' }));

/* Door check-in */
app.use('/api/checkin', usherApi);
app.use('/checkin', usherRouter);

/* Guests */
app.use('/api', publicApi);
app.use('/', siteRouter);

app.use((req, res) => res.status(404).send(page({ title: 'Not found', body: html`<div class="center"><p class="brand-script">Diday</p><h1>Page not found</h1><p><a href="/">Go to Diday</a></p></div>` })));
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).send(page({ title: 'Something went wrong', body: html`<div class="center"><h1>Something went wrong</h1><p class="muted">Please go back and try again.</p></div>` }));
});

cleanupSessions();
setInterval(cleanupSessions, 6 * 3600e3).unref();

app.listen(PORT, () => {
  console.log(`Diday running on http://localhost:${PORT}`);
  if (!existsSync(SITE)) console.log('Landing site not built yet: run "npm run build" to serve it from this server.');
  if (!one("SELECT id FROM users WHERE role = 'admin'")) console.log('No admin yet: run "npm run admin -- you@email.com" to create one.');
});
