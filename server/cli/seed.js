// Demo data: three sample weddings, one per template, so every screen has something to show.
//   npm run seed
// Safe to run more than once: existing demo weddings are replaced.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { db, one, run, token, pin } from '../db.js';
import { hashPassword } from '../auth.js';
import { ROOT, UPLOADS } from '../paths.js';

const IMG = join(ROOT, 'public/img');
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const DEMOS = [
  {
    slug: 'demo-bisola-and-tunde', template: 'ivory', package: 'premium', p1: 'Bisola', p2: 'Tunde', date: inDays(120), city: 'Lagos',
    cover: 'couple-blue', gallery: ['rings-card', 'stationery', 'table-three', 'shoes'], price: 110000, paid: [60000, 50000], status: 'published',
    content: {
      welcome: "We can't wait to celebrate with you. Everything you need for the weekend is on this page.",
      story: "We met in 2021 at a friend's book club, where Tunde had clearly not read the book.\n\nFour years later he proposed on a quiet Sunday at home, with her mum on video call in the background.",
      dress_code: 'Formal, in any of our colours.', asoebi_note: 'Blue lace for ladies, ivory aso-oke caps for gentlemen. Message Auntie Bola in the family group before 1 July.',
      asoebi_colours: [{ name: 'Ivory', hex: '#F3EDE1' }, { name: 'Dusty blue', hex: '#8FA5C4' }, { name: 'Navy', hex: '#2B3D63' }],
      gifts: 'Having you there is the gift. If you would like to give, our registry details will be shared by the family.', hashtag: '#BisTun27', music: true,
    },
    events: [['Traditional engagement', -1, '16:00', 'Bride\'s family home', 'Surulere, Lagos', 'Aso-ebi'], ['Church service', 0, '10:00', 'St. Mark\'s', 'Ikoyi, Lagos', 'Formal'], ['Reception', 0, '14:00', 'The Grand Hall', 'Victoria Island, Lagos', 'Formal']],
    guests: [['Mrs Funke Adeyemi', 2, '12'], ['Mr & Mrs Okafor', 2, '4'], ['Dr Kemi Bello', 1, '7'], ['The Ogunleye Family', 4, '9'], ['Chidi Nwosu', 1, '3'], ['Aunty Yemisi', 1, '1']],
  },
  {
    slug: 'demo-ada-and-kofi', template: 'midnight', package: 'standard', p1: 'Ada', p2: 'Kofi', date: inDays(75), city: 'London',
    cover: 'hero-couple', gallery: ['rings-dark', 'reception', 'dance', 'ceremony'], price: 50000, paid: [25000], status: 'draft',
    content: {
      welcome: 'An evening of music, food and the people we love most. Come as you are, dance like no one is watching.',
      story: 'Ada and Kofi met at a friend\'s rooftop birthday in Peckham, argued about jollof for an hour, and have been arguing (lovingly) ever since.',
      dress_code: 'Black tie, with a touch of gold.', gifts: 'Your presence is the present. A small honeymoon fund will be at the reception.', music: true,
      asoebi_colours: [{ name: 'Midnight', hex: '#0B1226' }, { name: 'Champagne', hex: '#E9D3B0' }],
    },
    events: [['Ceremony', 0, '15:00', 'Islington Town Hall', 'Upper Street, London', ''], ['Evening reception', 0, '18:30', 'The Glasshouse', 'Shoreditch, London', 'Black tie']],
    guests: [],
  },
  {
    slug: 'demo-temi-and-segun', template: 'adire', package: 'basic', p1: 'Temi', p2: 'Segun', date: inDays(40), city: 'Ibadan',
    cover: 'trad-yoruba', gallery: [], price: 20000, paid: [20000], status: 'published',
    content: { welcome: 'E kaabo! Join us as our two families become one.', dress_code: 'Traditional attire. Indigo and cream if you can.', music: false },
    events: [['Traditional wedding', 0, '11:00', 'Family compound', 'Bodija, Ibadan', 'Traditional']],
    guests: [],
  },
];

// Public showcase sites, one per template (linked from the landing page and /templates)
const FAQ = [
  { q: 'Can I bring a plus-one?', a: 'Your invitation shows how many seats are reserved for you. If you need to ask, message us.' },
  { q: 'Are children welcome?', a: 'We love your little ones, but the reception is adults only so everyone can relax.' },
  { q: 'Is there parking?', a: 'Yes, free parking at both venues. Ushers will guide you in.' },
];
DEMOS.push(
  {
    slug: 'sample-ivory', template: 'ivory', package: 'premium', p1: 'Ireti', p2: 'Dapo', date: inDays(150), city: 'Lagos',
    cover: 'couple-garden', gallery: ['church-exit', 'bride-bouquet', 'rings-card', 'table-three', 'stationery', 'shoes'], price: 0, paid: [], status: 'published',
    content: {
      sample: true, style: { hero: 'framed', accent: '#b08d57' },
      welcome: "Welcome! We're so glad you're here. Everything you need for our wedding day is on this page.",
      quote: 'Whatever our souls are made of, his and mine are the same.', quote_by: 'Emily Brontë',
      story: 'We met on a rainy Tuesday in Yaba, sharing an umbrella neither of us owned. Dapo returned it to the café the next day, hoping I would be there. I was.\n\nSix years, two cities and one very nervous proposal later, we are getting married, and we would love you to be there.',
      dress_code: 'Formal. Gold and ivory if you want to match us.',
      asoebi_note: 'Ivory lace with gold gele. Order through Aunty Funmi before 1 June.',
      asoebi_colours: [{ name: 'Ivory', hex: '#F3EDE1' }, { name: 'Antique gold', hex: '#B08D57' }, { name: 'Navy', hex: '#22325A' }],
      travel: 'Flying in? Lagos airport is about 45 minutes from both venues outside rush hour.\n\nWe have a room block at a hotel near the reception. Mention our names when you book. Message us for the details.',
      faq: FAQ, gifts: 'Your presence is the greatest gift. If you would like to give, a cash gift box will be at the reception.', hashtag: '#IretiAndDapo', music: true,
    },
    events: [['Church ceremony', 0, '10:00', 'Cathedral Church of Christ', 'Marina, Lagos', 'Formal'], ['Reception', 0, '14:00', 'The Civic Centre', 'Victoria Island, Lagos', 'Formal']],
    guests: [],
  },
  {
    slug: 'sample-midnight', template: 'midnight', package: 'premium', p1: 'Amara', p2: 'Kofi', date: inDays(95), city: 'London',
    cover: 'hero-couple', gallery: ['dance', 'reception', 'rings-dark', 'ceremony', 'ring-hands'], price: 0, paid: [], status: 'published',
    content: {
      sample: true, style: { hero: 'full' },
      welcome: 'An evening of music, food and the people we love most. Come as you are, and dance like nobody is watching.',
      quote: 'And in the middle of my chaos, there was you.',
      story: 'Amara and Kofi met at a rooftop birthday in Peckham, argued about jollof for an hour, and have been arguing lovingly ever since.\n\nWe can’t wait to celebrate with you under the lights.',
      dress_code: 'Black tie, with a touch of gold.', asoebi_colours: [{ name: 'Midnight', hex: '#0B1226' }, { name: 'Champagne', hex: '#E9D3B0' }],
      travel: 'The venue is a 6-minute walk from Shoreditch High Street station. Taxis can drop off at the main gate.\n\nComing from Lagos or Accra? Message us and we will connect you with family who can help with stays.',
      faq: FAQ, gifts: 'Your presence is the present. A small honeymoon fund will be at the reception.', hashtag: '#AmaraMeetsKofi', music: true,
    },
    events: [['Ceremony', 0, '15:00', 'Islington Town Hall', 'Upper Street, London', 'Black tie'], ['Evening reception', 0, '18:30', 'The Glasshouse', 'Shoreditch, London', 'Black tie'], ['Sunday brunch', 1, '11:00', 'Family home', 'Greenwich, London', 'Relaxed']],
    guests: [],
  },
  {
    slug: 'sample-adire', template: 'adire', package: 'premium', p1: 'Temi', p2: 'Segun', date: inDays(60), city: 'Ibadan',
    cover: 'trad-yoruba', gallery: ['trad-igbo', 'trad-edo', 'trad-walk', 'bride-crown', 'ring-hold'], price: 0, paid: [], status: 'published',
    content: {
      sample: true, style: { hero: 'split' },
      welcome: 'E kaabo! Join us as our two families become one.',
      quote: 'Ọkàn kan, ìfẹ́ kan. One heart, one love.',
      story: 'Our mothers sang in the same church choir for twenty years before either of us noticed the other. Now they are planning the menu together.',
      dress_code: 'Traditional attire. Indigo and cream if you can.',
      asoebi_note: 'Adire in indigo with cream aso-oke. Contact the family committee to order.',
      asoebi_colours: [{ name: 'Indigo', hex: '#1F2D5C' }, { name: 'Cream', hex: '#F3EDE1' }, { name: 'Terracotta', hex: '#B4683A' }],
      travel: 'Ibadan is about two hours from Lagos by road. Leave early on Saturday, the expressway can be busy.\n\nThere are good hotels in Bodija and on Ring Road. Ask us for recommendations.',
      faq: FAQ, gifts: 'Your prayers and presence mean the world to us.', hashtag: '#TeSeForever', music: true,
    },
    events: [['Introduction', -1, '16:00', 'Bride’s family home', 'Bodija, Ibadan', 'Traditional'], ['Traditional wedding', 0, '11:00', 'Family compound', 'Bodija, Ibadan', 'Aso-ebi']],
    guests: [],
  },
);

const NAMES = ['Tolu Ade', 'Ngozi Eze', 'Femi Bakare', 'Amaka Obi', 'Lola Martins', 'Kayode Ajayi', 'Ifeoma Okeke', 'Seun Oladipo', 'Zainab Bello', 'Emeka Nnamdi', 'Grace Akpan', 'Bayo Salami'];
const WISHES = ['So happy for you both. Can\'t wait to dance!', 'Wishing you a lifetime of laughter and jollof.', 'Congratulations! May your home be full of love.', 'Finally! See you on the day.'];

for (const d of DEMOS) {
  const old = one('SELECT id FROM weddings WHERE slug = ?', d.slug);
  if (old) run('DELETE FROM weddings WHERE id = ?', old.id);
  const r = run(`INSERT INTO weddings (slug, template, package, status, partner1, partner2, wedding_date, city, content, usher_pin, client_name, client_phone, price, currency, delivery_due, revisions_included, revisions_used, hosting_expires, published_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'NGN', ?, ?, ?, ?, ?)`,
    d.slug, d.template, d.package, d.status, d.p1, d.p2, d.date, d.city, JSON.stringify(d.content), d.package === 'premium' ? '246810' : pin(),
    `${d.p1} (demo)`, '0800 000 0000', d.price, inDays(d.status === 'published' ? -5 : 2), { basic: 2, standard: 3, premium: 4 }[d.package], 1,
    d.status === 'published' ? inDays(360) : null, d.status === 'published' ? new Date().toISOString() : null);
  const wid = Number(r.lastInsertRowid);

  d.events.forEach(([title, dayOffset, time, venue, address, dress], i) => {
    const day = new Date(`${d.date}T12:00:00`); day.setDate(day.getDate() + dayOffset);
    run('INSERT INTO events (wedding_id, title, starts_at, venue, address, dress, sort) VALUES (?,?,?,?,?,?,?)', wid, title, `${day.toISOString().slice(0, 10)}T${time}`, venue, address, dress || null, i);
  });

  const dir = join(UPLOADS, String(wid));
  mkdirSync(dir, { recursive: true });
  for (const [i, name] of [d.cover, ...d.gallery].entries()) {
    const src = join(IMG, `${name}.webp`);
    if (!existsSync(src)) continue;
    const file = `${token(8)}.webp`;
    copyFileSync(src, join(dir, file));
    const m = await sharp(src).metadata();
    run('INSERT INTO photos (wedding_id, file, kind, width, height, sort) VALUES (?,?,?,?,?,?)', wid, `${wid}/${file}`, i === 0 ? 'cover' : 'gallery', m.width, m.height, i);
  }

  const gids = d.guests.map(([name, size, table]) => Number(run('INSERT INTO guests (wedding_id, name, party_size, table_no, token) VALUES (?,?,?,?,?)', wid, name, size, table, token(9)).lastInsertRowid));
  if (d.slug.includes('bisola')) {
    // a couple of guests already through the door, one scanned twice
    run('INSERT INTO checkins (wedding_id, guest_id, created_at) VALUES (?, ?, datetime(\'now\', \'-40 minutes\'))', wid, gids[0]);
    run('INSERT INTO checkins (wedding_id, guest_id, created_at) VALUES (?, ?, datetime(\'now\', \'-38 minutes\'))', wid, gids[1]);
    run('INSERT INTO checkins (wedding_id, guest_id, created_at) VALUES (?, ?, datetime(\'now\', \'-5 minutes\'))', wid, gids[0]);
  }

  const nR = d.package === 'basic' ? 4 : 9;
  for (let i = 0; i < nR; i++) {
    run('INSERT INTO rsvps (wedding_id, guest_id, name, attending, party_size, message, created_at) VALUES (?,?,?,?,?,?, datetime(\'now\', ?))',
      wid, gids[i] ?? null, d.guests[i]?.[0] || NAMES[i], i % 5 === 3 ? 0 : 1, i % 5 === 3 ? 0 : 1 + (i % 3), i % 3 === 0 ? 'Can\'t wait!' : null, `-${(nR - i) * 9} hours`);
  }
  if (d.package !== 'basic') WISHES.forEach((m, i) => run('INSERT INTO wishes (wedding_id, name, message) VALUES (?,?,?)', wid, NAMES[i + 3], m));
  d.paid.forEach((amt, i) => run('INSERT INTO payments (wedding_id, amount, currency, method, paid_on) VALUES (?,?,\'NGN\',\'Bank transfer\',?)', wid, amt, inDays(-20 + i * 10)));

  if (d.slug.includes('bisola')) {
    const email = 'bisola.tunde@example.com';
    const u = one('SELECT id FROM users WHERE email = ?', email);
    if (u) run('UPDATE users SET wedding_id = ?, password_hash = ? WHERE id = ?', wid, hashPassword('demo-couple-2027'), u.id);
    else run("INSERT INTO users (email, name, password_hash, role, wedding_id) VALUES (?, 'Bisola & Tunde', ?, 'couple', ?)", email, hashPassword('demo-couple-2027'), wid);
  }
  console.log(`✓ /${d.slug}  (${d.template}, ${d.package}, ${d.status})`);
}
console.log('\nDemo couple login: bisola.tunde@example.com / demo-couple-2027');
console.log('Usher PIN for /checkin/demo-bisola-and-tunde: 246810\n');
db.close();
