// Diday business settings. Prices, contact details and WhatsApp messages live here.

export const CONTACT = {
  whatsapp: '2347059044266',       // international format, digits only
  whatsappDisplay: '0705 904 4266',
  email: '',                       // shown in the footer once filled in
  instagram: '',                   // handle without @, shown once filled in
};

export const OFFER_NOTE = 'A year of hosting included. Launch prices for a limited time.';

// Prices are set in Naira below and converted automatically for visitors abroad.
// To charge a fixed amount in a currency instead, add it here, e.g.
//   USD: { basic: { launch: 49, price: 79 }, standard: { launch: 99, price: 149 }, premium: { launch: 199, price: 299 } },
export const PRICES_BY_CURRENCY = {};

export const PACKAGES = [
  {
    id: 'basic',
    name: 'Basic',
    price: 29900,
    launch: 20000,
    summary: 'The essentials, done properly.',
    lead: 'Includes',
    features: [
      'A personalised wedding website',
      'A choice of Basic designs',
      'Your names and photographs',
      'Wedding date and countdown',
      'Event details and venue information',
      'Google Maps directions',
      'A simple RSVP form',
      'Easy sharing on WhatsApp',
      'One year of hosting',
      'Two rounds of revisions',
    ],
    delivery: '2 to 3 working days',
  },
  {
    id: 'standard',
    name: 'Standard',
    price: 59900,
    launch: 50000,
    summary: 'Your story, your photos, every event.',
    lead: 'Everything in Basic, and',
    features: [
      'All Standard designs',
      'An animated opening',
      'Your love story',
      'A photo gallery',
      'An RSVP dashboard',
      'Guest wishes and messages',
      'More than one event schedule',
      'Gift registry details',
      'Aso-ebi information',
      'Background music, if you want it',
      'Three rounds of revisions',
    ],
    delivery: '3 to 5 working days',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 129900,
    launch: 110000,
    summary: 'Custom design and guest check-in.',
    lead: 'Everything in Standard, and',
    features: [
      'A custom website design',
      'Your own domain name, if available',
      'A personal invitation link for each guest',
      'Personal QR access passes',
      'A QR check-in dashboard for the day',
      'Alerts when a pass is scanned twice',
      'Manual guest lookup',
      'Access for your ushers',
      'Attendance reports you can download',
      'Priority support',
      'Four rounds of revisions',
    ],
    delivery: '5 to 10 working days',
  },
];

// true = included, false = not included, string = shown as written
export const COMPARISON = [
  ['Personalised website', true, true, true],
  ['Wedding details and maps', true, true, true],
  ['RSVP', 'Form', 'Form and dashboard', 'Form and dashboard'],
  ['Photo gallery', false, true, true],
  ['Love story', false, true, true],
  ['Guest wishes', false, true, true],
  ['More than one event', false, true, true],
  ['Aso-ebi information', false, true, true],
  ['Custom design', false, false, true],
  ['Personal guest links', false, false, true],
  ['QR guest passes', false, false, true],
  ['QR check-in on the day', false, false, true],
  ['Attendance reports', false, false, true],
];

export const naira = (n) => '₦' + n.toLocaleString('en-NG');

export function whatsappLink(message) {
  return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}

export const MESSAGES = {
  general: "Hi Diday, I'm planning a wedding and I'd like a website for it. Our date is ",
  package: (p, price) => `Hi Diday, I'd like the ${p.name} package (${price || naira(p.launch)}). Our wedding date is `,
  sample: "Hi Diday, I just looked at the sample site. I'd like something like it for our wedding on ",
  passes: "Hi Diday, I'd like to know more about the QR guest passes in Premium.",
};
