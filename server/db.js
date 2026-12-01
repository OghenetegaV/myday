// SQLite database (built into Node 22+). One file: server/data/diday.db
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DIDAY_DATA || join(here, 'data');
mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, 'diday.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'couple')),
  wedding_id INTEGER REFERENCES weddings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  usher_wedding_id INTEGER REFERENCES weddings(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS weddings (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  template TEXT NOT NULL DEFAULT 'ivory',
  package TEXT NOT NULL DEFAULT 'basic' CHECK (package IN ('basic', 'standard', 'premium')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  partner1 TEXT NOT NULL,
  partner2 TEXT NOT NULL,
  wedding_date TEXT,
  city TEXT,
  content TEXT NOT NULL DEFAULT '{}',
  usher_pin TEXT NOT NULL,
  -- client & delivery log
  client_name TEXT, client_phone TEXT, client_email TEXT,
  price INTEGER, currency TEXT NOT NULL DEFAULT 'NGN',
  delivery_due TEXT,
  revisions_included INTEGER NOT NULL DEFAULT 2,
  revisions_used INTEGER NOT NULL DEFAULT 0,
  hosting_expires TEXT,
  notes TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  starts_at TEXT,
  venue TEXT,
  address TEXT,
  dress TEXT,
  notes TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'gallery' CHECK (kind IN ('cover', 'gallery')),
  width INTEGER, height INTEGER,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS guests (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT, email TEXT,
  party_size INTEGER NOT NULL DEFAULT 1,
  table_no TEXT,
  token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rsvps (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  guest_id INTEGER REFERENCES guests(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  attending INTEGER NOT NULL,
  party_size INTEGER NOT NULL DEFAULT 1,
  phone TEXT,
  message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS checkins (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'scan',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  wedding_id INTEGER NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  method TEXT,
  note TEXT,
  paid_on TEXT NOT NULL DEFAULT (date('now'))
);

CREATE INDEX IF NOT EXISTS idx_rsvps_w ON rsvps(wedding_id);
CREATE INDEX IF NOT EXISTS idx_guests_w ON guests(wedding_id);
CREATE INDEX IF NOT EXISTS idx_checkins_g ON checkins(guest_id);
`);

export const token = (n = 12) => randomBytes(n).toString('base64url');
export const pin = () => String(Math.floor(100000 + Math.random() * 900000));

export const one = (sql, ...a) => db.prepare(sql).get(...a);
export const all = (sql, ...a) => db.prepare(sql).all(...a);
export const run = (sql, ...a) => db.prepare(sql).run(...a);

export function getWedding(where, value) {
  const w = one(`SELECT * FROM weddings WHERE ${where} = ?`, value);
  if (w) w.content = JSON.parse(w.content || '{}');
  return w;
}

export function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

export const RESERVED = new Set(['admin', 'dashboard', 'checkin', 'login', 'logout', 'api', 'uploads', 'static', 'sample', 'assets', 'media', 'img', 'src', 'favicon.png', 'og.jpg', 'pass', 'templates', 'designs']);

export const PACKAGE_FEATURES = {
  basic: { story: false, gallery: false, wishes: false, gifts: false, asoebi: false, music: false, opening: false, multiEvents: false, dashboard: false, guestLinks: false, passes: false },
  standard: { story: true, gallery: true, wishes: true, gifts: true, asoebi: true, music: true, opening: true, multiEvents: true, dashboard: true, guestLinks: false, passes: false },
  premium: { story: true, gallery: true, wishes: true, gifts: true, asoebi: true, music: true, opening: true, multiEvents: true, dashboard: true, guestLinks: true, passes: true },
};
export const REVISIONS = { basic: 2, standard: 3, premium: 4 };
/* Website sections the builder can order, hide and retitle. `needs` = package feature required. */
export const SECTIONS = [
  { id: 'welcome', label: 'Welcome note', title: '' },
  { id: 'quote', label: 'Quote', title: '', needs: 'story' },
  { id: 'events', label: 'Events', title: 'The celebrations' },
  { id: 'wear', label: 'What to wear', title: 'What to wear' },
  { id: 'story', label: 'Our story', title: 'Our story', needs: 'story' },
  { id: 'gallery', label: 'Gallery', title: 'Moments', needs: 'gallery' },
  { id: 'travel', label: 'Travel & stay', title: 'Travel & stay', needs: 'story' },
  { id: 'faq', label: 'Guest Q&A', title: 'Good to know', needs: 'story' },
  { id: 'rsvp', label: 'RSVP', title: 'RSVP' },
  { id: 'wishes', label: 'Wishes', title: 'Wishes', needs: 'wishes' },
  { id: 'gifts', label: 'Gifts', title: 'Gifts', needs: 'gifts' },
];
export const SECTION_IDS = SECTIONS.map((s) => s.id);
export const HERO_LAYOUTS = { full: 'Full photo', framed: 'Arched frame', split: 'Side by side' };

/** The saved section order, with any new section types appended so nothing is lost. */
export function sectionOrder(content) {
  const saved = Array.isArray(content?.sections) ? content.sections.filter((s) => SECTION_IDS.includes(s?.id)) : [];
  const seen = new Set(saved.map((s) => s.id));
  return [...saved.map((s) => ({ id: s.id, on: s.on !== false })), ...SECTIONS.filter((s) => !seen.has(s.id)).map((s) => ({ id: s.id, on: true }))];
}

export const TEMPLATES = {
  ivory: 'Ivory — classic and light',
  midnight: 'Midnight — evening, string lights',
  adire: 'Adire — indigo, heritage patterns',
};
