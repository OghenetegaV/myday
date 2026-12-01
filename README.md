# Diday

The Diday landing page, the dashboards, and every couple's wedding website, served by one small Node.js server.

## What's in it

| Part | Where | Who |
|---|---|---|
| Landing page (Three.js evening reception) | `/` | Everyone |
| Wedding websites from templates | `/couple-name` | Guests |
| Personal invitation links | `/couple-name?g=…` | Each guest (Premium) |
| QR guest passes | `/couple-name/pass/…` | Each guest (Premium) |
| Team dashboard | `/admin` | Diday team |
| Couple dashboard | `/dashboard` | The couple |
| Door check-in scanner | `/checkin/couple-name` | Ushers, with a PIN (Premium) |

**Templates:** Ivory (classic, light), Midnight (evening, string lights) and Adire (indigo, heritage patterns). One structure, three looks, in `server/templates/render.js` and `server/public/t/`.

**What each package switches on** (`PACKAGE_FEATURES` in `server/db.js`):

- **Basic:** details, countdown, one event with directions, RSVP form, cover photo.
- **Standard:** everything in Basic, plus:
  - all events;
  - story, gallery, wishes, gifts and aso-ebi colours;
  - background music and the animated opening;
  - the RSVP dashboard with CSV export.
- **Premium:** everything in Standard, plus personal guest links, QR passes, door check-in with duplicate alerts, and attendance reports.

## Run it

Needs Node.js 22.13 or newer (the database is SQLite, built into Node).

```bash
npm install
npm run admin -- you@example.com "Your Name"   # creates your login and prints a password
npm run seed                                    # optional: three demo weddings
npm start                                       # builds the landing page, then serves everything
```

Open http://localhost:4321. Sign in at http://localhost:4321/login.

While editing:
- `npm run dev` runs the landing page with live reload.
- `npm run server:dev` restarts the server on changes.

**Demo logins** (after `npm run seed`):

- Couple: `bisola.tunde@example.com` / `demo-couple-2027`
- Usher PIN for `/checkin/demo-bisola-and-tunde`: `246810`

Delete the demo weddings from the dashboard (Access tab) before going live.

## The website builder

Open any wedding in `/admin` and click **Open builder**.

- **Sections:** drag to reorder (or use the arrow keys on the handle), click the eye to show or hide, and open a section to edit its heading and words. The sections are welcome, quote, events, what to wear (with aso-ebi colours), story, gallery, travel and stay, guest Q&A, RSVP, wishes and gifts. Sections a package doesn't include are marked and can be unlocked by switching package.
- **Design:** choose the template, the cover layout (full photo, arched frame or side by side), an accent colour and music.
- **Details:** names, date, city, web address, hashtag and package.
- **Preview:** updates as you type. Switch between Phone, Tablet and Desktop, and click any part of the preview to jump to its settings.
- **Saving:** **Save** (or Ctrl+S) stores the changes, and **Publish** makes the site live. You're warned before leaving with unsaved changes.

## Samples and referrals

- `/sample-ivory`, `/sample-midnight` and `/sample-adire` are full showcase sites with fictional couples, created by `npm run seed`.
- `/templates` (also `/designs`) shows all three side by side. Send this link to couples deciding on a design.
- The landing page's sample section switches between the three designs.
- Every wedding site ends with a quiet "made with love by Diday" link. When a guest follows it and messages you on WhatsApp, the message says which wedding they came from, for example "(I found you through yourdomain.com/bisola-and-tunde)".

## Everyday use

1. **New wedding.** Enter the names, date, package and template. The price and delivery deadline come from the package.
2. **Content, Events, Photos.** Photos are resized and stripped of location data automatically.
3. **Preview, then Publish.** Publishing sets hosting to expire one year later.
4. **Access.** Create the couple's login and see the usher PIN.
5. **Guests (Premium).** Paste the guest list from a spreadsheet. Every guest gets a personal link, a WhatsApp share button and a QR pass.
6. **Payments and Overview.** Track what's been paid, revisions used, delivery dates and hosting renewals.

To reset a team password, run `npm run admin -- you@example.com` again.

## Deploying

Any host that runs Node works: a VPS, Render, Railway or Fly.io.

- Set `NODE_ENV=production` (secure cookies) and `PORT` if needed.
- Put it behind HTTPS. The usher camera scanner only works over HTTPS.
- **Back up `server/data/`.** It holds the database (`diday.db`) and every uploaded photo. Use `DIDAY_DATA=/some/path` to keep it elsewhere, such as a mounted disk.
- Wedding sites are served at `yourdomain.com/couple-name`. Premium custom domains are a later step: point the domain at the server and add a host-to-wedding mapping.

## Code map

```
server/
  index.js            routes and startup
  db.js               schema, packages, templates
  auth.js             passwords (scrypt), sessions, rate limits, cross-site protection
  routes/admin.js     all weddings, new wedding
  routes/wedding.js   one wedding's workspace (shared by team and couple)
  routes/usher.js     PIN sign-in, scanner API
  routes/public.js    wedding sites, passes, calendar files, RSVP and wishes API
  templates/render.js wedding site and pass HTML
  public/             dashboard CSS/JS, template CSS, wedding and scanner scripts
  cli/                admin and seed commands
src/                  landing page (Vite + Three.js)
```

## Credits

- Photographs from Unsplash and Pexels. Video from Mixkit.
- Music: Chopin, Nocturne Op. 37 No. 2, played by Olga Gurevich (Musopen, public domain).
