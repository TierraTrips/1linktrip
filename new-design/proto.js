// 1LinkTrip new design: clickable prototype. Fake data, no network calls.
const P = {
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  event: '<path d="M6 21V4"/><path d="M6 4h12l-2.5 4.5L18 13H6"/>',
  travel: '<path d="M2 16l20-6-3-3-6 2-6-5-2 1 4 6-4 1-2-2-1 1z"/>',
  bed: '<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.6"/>',
  nearby: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  todo: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  mytrip: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M8 12l2.5 2.5L16 9"/>',
  pack: '<rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 7V4h6v3M9 12h6"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.6-1.3-.6-2.1 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  doc: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h5"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  chev: '<path d="M6 9l6 6 6-6"/>', chevr: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  plane: '<path d="M2 16l20-6-3-3-6 2-6-5-2 1 4 6-4 1-2-2-1 1z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>',
  hotel: '<path d="M4 21V5l8-2v18M12 8h8v13M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01"/>',
  dress: '<path d="M9 3h6l-1 4 4 14H6l4-14z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8C10 4 6.5 4.5 7 6.5S12 8 12 8zM12 8c2-4 5.5-3.5 5-1.5S12 8 12 8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.5h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  access: '<circle cx="12" cy="4.5" r="1.7"/><path d="M6 8.5l6 1 6-1M12 9.5v5l-3 6M12 14.5l3 6"/>',
  bag: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  square: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/>',
  globe2: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3M16 4.8a3 3 0 0 1 0 6M18 14.8c1.7.6 2.8 2.4 3 5.2"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
  qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2M18 14h2M14 18h2v2h4v-2"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  weather: '<path d="M7 18a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 18z"/>',
};
const I = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || n}</svg>`;
const BRAND = (wm = true) => `<span class="brand"><svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-45 20 20)"><path d="M13 27.2 H27 A7.2 7.2 0 0 0 27 12.8 H13" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/><path d="M13 12.8 A7.2 7.2 0 0 0 13 27.2" fill="none" stroke="#E35B47" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="0.1 4.4"/><circle cx="13" cy="27.2" r="3.6" fill="currentColor"/></g></svg>${wm ? '<span class="wm"><span class="one">1</span>LinkTrip</span>' : ''}</span>`;

// ================= 1LinkTrip prototype: fake data, no network =================
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const WIDE = () => innerWidth > 720;
P.up = '<path d="M6 15l6-6 6 6"/>'; P.down = '<path d="M6 9l6 6 6-6"/>'; P.trash = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
P.ring = '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M10 5l2-2 2 2-2 2z"/>';
P.home = '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>';

const TYPES = [['Wedding', 'wedding', '#0B7A75'], ['Race', 'race', '#2E7D32'], ['Conference', 'conference', '#0F4A50'], ['Concert', 'concert', '#C2410C'], ['Festival', 'festival', '#A16207'],
  ['Game day', 'gameday', '#BE185D'], ['Performance', 'performance', '#6D28D9'], ['Hyrox', 'hyrox', '#374151'], ['Something else', 'party', '#1F2937'], ['Vacation / Trip', 'trip', '#1E7FA8']];
const TYPE = (t) => TYPES.find(x => x[0] === t) || TYPES[8];
const PHOTOS = ['wedding', 'trip', 'race', 'festival', 'concert', 'conference', 'party', 'gameday'];
const STYLES = [['Classic', '#0F4A50', 'classic'], ['Natural', '#5E7B52', 'classic'], ['Romantic', '#B5677A', 'formal'], ['Bright', '#E35B47', 'modern'], ['Elegant', '#0B7A75', 'elegant'], ['Night', '#1A2230', 'elegant'], ['Bold', '#C2410C', 'bold'], ['Outdoors', '#2E7D32', 'wide']];
const COLORS = ['#0F4A50', '#0B7A75', '#E36B35', '#B5677A', '#6D4AA8', '#B8860B', '#3A4448', '#2E7D32'];
const FONTS = { classic: ["Georgia,serif", 500, 'Classic'], modern: ["'Public Sans',sans-serif", 750, 'Modern'], elegant: ["'Newsreader',serif", 600, 'Elegant'], formal: ["'Newsreader',serif", '400; font-style: italic', 'Formal'], bold: ["'Public Sans',sans-serif", 850, 'Bold'], wide: ["'Public Sans',sans-serif", '700; letter-spacing: .06em', 'Wide'] };
const VENUES = [
  { name: 'Villa Oleandro', addr: 'Via Pasitea, 84017 Positano SA, Italy', place: 'Positano, Italy', air: [['NAP', 'Naples', 33], ['QSR', 'Salerno', 36]] },
  { name: 'Positano', addr: '84017 Positano SA, Italy', place: 'Positano, Italy', air: [['NAP', 'Naples', 33], ['QSR', 'Salerno', 36]] },
  { name: 'Praça do Comércio', addr: '1100-148 Lisboa, Portugal', place: 'Lisbon, Portugal', air: [['LIS', 'Lisbon', 8]] },
  { name: 'Red Rocks Amphitheatre', addr: '18300 W Alameda Pkwy, Morrison, CO', place: 'Morrison, Colorado', air: [['DEN', 'Denver', 54]] },
  { name: 'Grant Park', addr: '337 E Randolph St, Chicago, IL', place: 'Chicago, Illinois', air: [['MDW', 'Chicago Midway', 15], ['ORD', "Chicago O'Hare", 27]] },
  { name: 'Javits Center', addr: '429 11th Ave, New York, NY', place: 'New York', air: [['LGA', 'LaGuardia', 13], ['EWR', 'Newark', 21], ['JFK', 'JFK', 24]] },
];
// what each part of the page holds; fields = the inline editor
const KINDS = {
  rsvp: { label: 'RSVP', icon: 'mail', fields: [['via', 'Replies', 'opts', ['Collect here', 'My own link', 'No RSVP']], ['by', 'Reply by', 'date'], ['qs', 'Questions', 'multi', ['Meal choice', 'Dietary needs', 'Names in their party', 'Which events']]] },
  schedule: { label: 'Schedule', icon: 'clock', fields: 'schedule' },
  block: { label: 'Room block', icon: 'hotel', fields: [['hotel', 'Hotel'], ['link', 'Booking link'], ['code', 'Code'], ['by', 'Book by', 'date'], ['room', 'Room', 'opts', ['Standard', 'Deluxe', 'Superior', 'Suite']], ['bed', 'Bed', 'opts', ['King', 'Queen', '2 Queens', 'Twin']], ['cancel', 'Free cancellation until', 'date'], ['notes', 'Notes', 'area']] },
  dress: { label: 'Dress code', icon: 'dress', fields: [['text', 'Dress code', 'area']] },
  registry: { label: 'Registry', icon: 'gift', fields: [['links', 'Links, one per line', 'area']] },
  stays: { label: 'Stay options', icon: 'bed', fields: [['text', 'Hotels and dates', 'area']] },
  notes: { label: 'Notes for guests', icon: 'note', fields: [['text', 'Notes', 'area']] },
  about: { label: 'About', icon: 'info', fields: [['host', 'Hosted by'], ['text', 'About', 'area']] },
  access: { label: 'Access and arrival', icon: 'access', fields: [['drop', 'Drop-off point'], ['step', 'Step-free entrance'], ['text', 'Other access notes', 'area']] },
  bring: { label: 'Must-bring items', icon: 'bag', fields: [['text', 'Guests must bring', 'area']] },
  custom: { label: 'Custom section', icon: 'square', fields: [['head', 'Heading'], ['text', 'Text', 'area']] },
  langs: { label: 'Guest languages', icon: 'globe2', fields: [['langs', 'Languages', 'multi', ['Italiano', 'Español', 'Français', 'Deutsch', '日本語']]] },
  vendors: { label: 'Vendors', icon: 'wallet', fields: [['text', 'Vendors and payments (only you see this)', 'area']] },
  weather: { label: 'Weather', icon: 'weather', auto: true },
  mine: { label: 'Make it mine', icon: 'mytrip', auto: true },
  // type-specific parts for the other types
  start: { label: 'Start and finish', icon: 'pin', fields: [['start', 'Start'], ['finish', 'Finish']] },
  packet: { label: 'Packet pickup', icon: 'bag', fields: [['where', 'Where'], ['when', 'When']] },
  course: { label: 'Course map', icon: 'route', fields: [['link', 'Link']] },
  badge: { label: 'Badge pickup', icon: 'info', fields: [['where', 'Where'], ['when', 'When']] },
  speakers: { label: 'Speakers', icon: 'users', fields: [['text', 'One per line', 'area']] },
  settimes: { label: 'Set times', icon: 'clock', fields: [['doors', 'Doors'], ['opener', 'Opener'], ['head', 'Headliner']] },
  bags: { label: 'Bag policy', icon: 'bag', fields: [['text', 'What’s allowed', 'area']] },
  parking: { label: 'Parking', icon: 'pin', fields: [['text', 'Where to park', 'area']] },
  route: { label: 'Route', icon: 'route', fields: [['text', 'Cities and dates, one per line', 'area']] },
};
const TYPE_ADDS = { Wedding: ['block', 'dress', 'registry'], Race: ['start', 'packet', 'course'], Hyrox: ['start', 'packet'], Conference: ['badge', 'speakers'], Concert: ['settimes', 'bags', 'parking'],
  Festival: ['bags', 'parking'], 'Game day': ['bags', 'parking'], Performance: ['parking'], 'Vacation / Trip': ['route'], 'Something else': [] };
const COMMON_ADDS = ['rsvp', 'schedule', 'stays', 'notes', 'about', 'access', 'bring', 'custom', 'langs', 'vendors'];
const TABS = [['event', 'Event', 'event'], ['travel', 'Travel', 'travel'], ['stay', 'Stay', 'bed'], ['nearby', 'Nearby', 'nearby'], ['todo', 'Things to do', 'todo'], ['mytrip', 'My trip', 'mytrip'], ['pack', 'Packing list', 'pack'], ['shop', 'Shopping list', 'cart']];

let sid = 0; const SEC = (kind, data = {}, on = true) => ({ id: 's' + (++sid), kind, on, data });
const MAYA = () => ({ type: 'Wedding', title: 'Maya & Theo', tagline: 'Three days on the Amalfi Coast', start: '2027-06-11', end: '2027-06-13', venue: VENUES[0], fly: 'NAP', cover: 'wedding',
  accent: '#0B7A75', style: 'Elegant', font: 'elegant', mode: 'light', tabs: { event: 1, travel: 1, stay: 1, nearby: 1, todo: 0, mytrip: 1, pack: 0, shop: 0 },
  secs: [SEC('mine'), SEC('rsvp', { via: 'Collect here', by: '2027-05-01', qs: ['Meal choice', 'Dietary needs'] }),
    SEC('schedule', { items: [['2027-06-11', '19:00', 'Welcome drinks', 'Terrace bar, Villa Oleandro'], ['2027-06-12', '16:30', 'Ceremony', 'Lemon garden, Villa Oleandro'], ['2027-06-12', '18:30', 'Dinner and dancing', 'Sea terrace'], ['2027-06-13', '11:00', 'Beach brunch', 'Spiaggia Grande']] }),
    SEC('block', { hotel: 'Hotel Punta Ovest', link: 'puntaovest.it/maya-theo', code: 'MAYATHEO27', by: '2027-04-01', room: 'Deluxe', bed: 'King', cancel: '2027-05-10', notes: 'Sea-view rooms go first.' }),
    SEC('dress', { text: 'Garden formal. Flat shoes for the village steps.' }), SEC('weather')] });
const FRESH = (type) => ({ type, title: '', tagline: '', start: '', end: '', venue: null, fly: '', cover: TYPE(type)[1], accent: TYPE(type)[2], style: 'Classic', font: 'elegant', mode: 'light',
  tabs: { event: 1, travel: 1, stay: 1, nearby: 1, todo: type === 'Vacation / Trip' ? 1 : 0, mytrip: 1, pack: type === 'Vacation / Trip' ? 1 : 0, shop: 0 },
  secs: [SEC('mine'), ...(type === 'Wedding' ? [SEC('rsvp', { via: 'Collect here', qs: [] })] : []), SEC('schedule', { items: [] }), SEC('weather')] });
const LISBON = () => Object.assign(FRESH('Race'), { title: 'Lisbon 10K weekend', start: '2027-10-03', end: '2027-10-03', venue: VENUES[2], fly: 'LIS', cover: 'race' });

const S = { view: 'home', pick: '', signedIn: false, colors: true, travelOnly: false, reading: null, ev: null, tab: 'event', guest: false, banner: '', lang: 'en',
  pages: [{ id: 'p1', ev: MAYA(), shared: true }, { id: 'p2', ev: LISBON(), shared: false }], pid: null, undo: null };

// ---------- dates ----------
const D = (s) => s ? new Date(s + 'T12:00:00') : null;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmtD = (s) => { const d = D(s); return d ? `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : ''; };
const fmtRange = (a, b) => { const x = D(a), y = D(b); if (!x) return ''; if (!y || a === b) return fmtD(a);
  return x.getMonth() === y.getMonth() ? `${MON[x.getMonth()]} ${x.getDate()}–${y.getDate()}, ${y.getFullYear()}` : `${MON[x.getMonth()]} ${x.getDate()} – ${MON[y.getMonth()]} ${y.getDate()}, ${y.getFullYear()}`; };
const inDays = (s) => { const d = D(s); if (!d) return ''; const n = Math.round((d - new Date(new Date().toDateString())) / 864e5); return n > 1 ? `In ${n} days` : n === 1 ? 'Tomorrow' : n === 0 ? 'Today' : ''; };
const fmtT = (t) => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const dayLbl = (s) => { const d = D(s); return d ? `${DOW[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}` : ''; };

// ---------- little helpers ----------
let toastT; function toast(msg, action) { const t = $('#toast'); t.innerHTML = esc(msg) + (action ? ` <u style="margin-left:10px;cursor:pointer;pointer-events:auto" id="toast-a">${esc(action[0])}</u>` : ''); t.classList.add('on'); t.style.pointerEvents = action ? 'auto' : 'none';
  if (action) $('#toast-a').onclick = () => { action[1](); t.classList.remove('on'); }; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), action ? 5000 : 2200); }
function go(view) { S.view = view; closePop(); render(); scrollTo(0, 0); }
function render() { const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = S.view === 'home' ? '#16323B' : '#EDF4F1'; document.documentElement.style.background = S.view === 'home' ? '#16323B' : ''; document.body.classList.toggle('on-home', S.view === 'home'); $('#app').innerHTML = S.view === 'home' ? homeHTML() : editHTML(); if (S.view === 'edit') paintTheme(); }

// ================= HOME =================
const GET = [['weather', 'Weather'], ['pin', 'Map'], ['plane', 'Flights'], ['route', 'Getting around'], ['hotel', 'Hotels'], ['nearby', 'Food'], ['todo', 'Things to do'], ['note', 'Event details'], ['mytrip', 'Itinerary']];
function homeHTML() {
  const pick = S.pick ? TYPE(S.pick)[1] : 'trip';
  return `<main class="home"><div class="hero"><img src="img/${pick}.webp" alt="">
    <div class="nav"><a data-a="home">${BRAND(true)}</a><div class="r"><a class="hide-s" data-a="examples">Examples</a><a data-a="signin">${S.signedIn ? 'My pages' : 'Sign in'}</a>${navigator.share ? `<button class="ib" data-a="share-app" aria-label="Share 1LinkTrip">${I('share')}</button>` : ''}</div></div>
    <h1>What are you planning?</h1></div>
  <div class="main">
    <div class="start">
      <div class="paste"><form class="in" data-a="paste-form">${I('web')}<input id="url" type="url" inputmode="url" placeholder="Paste a website link" aria-label="Event website" autocomplete="off"><button class="b pri" type="submit">Fill in</button></form>
        <div class="sws"><button data-a="tg-colors"><span class="sw ${S.colors ? 'on' : ''}"></span>Use its colors and logo</button><button data-a="tg-travel"><span class="sw ${S.travelOnly ? 'on' : ''}"></span>Just for travel</button></div>
        ${S.reading ? `<div class="reading"><span class="mk">Reading</span>${S.reading.map(x => `<span class="f">${I('check')}${esc(x)}</span>`).join('')}</div>` : ''}</div>
      <div class="docbox"><button data-a="doc">${I('doc')}Upload a document<small>PDF or photo</small></button><input type="file" id="docfile" accept="application/pdf,image/*" hidden></div>
    </div>
    <div class="or">or pick a type</div>
    <div class="types">${TYPES.map(([l, k]) => `<button class="chip ${S.pick === l ? 'on' : ''}" data-a="pick" data-v="${l}" aria-pressed="${S.pick === l}"><img src="img/${k}-t.webp" alt="">${l}</button>`).join('')}</div>
    <div class="nextrow"><button class="b pri" data-a="next" ${S.pick ? '' : 'disabled'}>Next</button></div>
    ${S.pages.length ? `<div class="h2" id="my-pages">My pages <small>${S.signedIn ? 'on your account' : 'on this device'}</small></div>
    <div class="mp">${S.pages.map(p => `<div><img src="img/${p.ev.cover}.webp" alt=""><span class="t"><b>${esc(p.ev.title || 'Untitled')}</b>${esc([p.ev.type, fmtRange(p.ev.start, p.ev.end), p.shared ? 'shared' : ''].filter(Boolean).join(' · '))}</span><button class="b sm" data-a="open-page" data-v="${p.id}">Open</button><button class="ibtn" data-a="page-more" data-v="${p.id}" aria-label="More">${I('more')}</button></div>`).join('')}</div>` : ''}
    <div class="h2">What your guests get</div>
    <div class="get">${GET.map(([i, l]) => `<div>${I(i)}${l}</div>`).join('')}</div>
    <div class="foot"><span class="m">Free, no account needed.</span><a data-a="examples">Examples</a><a data-a="planners">For planners</a></div>
  </div></main>`;
}
function startImport(src) {
  const finds = ['Wedding', 'Jun 11–13, 2027', 'Villa Oleandro', '4 schedule items', 'Room block', 'Dress code'].concat(S.colors ? ['Colors'] : []);
  S.reading = []; render(); let i = 0;
  const step = () => { if (S.view !== 'home') return; if (i < finds.length) { S.reading.push(finds[i++]); render(); setTimeout(step, 230); return; }
    setTimeout(() => { const ev = MAYA(); if (!S.colors) { ev.accent = '#0F4A50'; ev.style = 'Classic'; } if (S.travelOnly) { ev.site = src; ev.secs = ev.secs.filter(s => ['mine', 'block', 'weather'].includes(s.kind)); }
      openEvent(ev, `Filled in from ${src}`); S.reading = null; }, 450); };
  setTimeout(step, 250);
}
function openEvent(ev, banner = '', pid = null) {
  S.ev = ev; S.banner = banner; S.tab = 'event'; S.guest = false;
  if (!pid) { pid = 'p' + Date.now(); S.pages.unshift({ id: pid, ev, shared: false }); } S.pid = pid;
  go('edit');
}

// ================= EDITOR: the page itself =================
const IT = { 'Event': 'Evento', 'Travel': 'Viaggio', 'Stay': 'Alloggio', 'Nearby': 'Nei dintorni', 'Things to do': 'Cosa fare', 'My trip': 'Il mio viaggio', 'Packing list': 'Valigia', 'Shopping list': 'Spesa',
  'Date': 'Data', 'Venue': 'Luogo', 'Fly into': 'Aeroporto', 'Add to calendar': 'Aggiungi al calendario', 'Directions': 'Indicazioni', 'Share': 'Condividi', 'Schedule': 'Programma', 'Room block': 'Camere riservate', 'Dress code': 'Abbigliamento',
  'Weather': 'Meteo', 'Make it mine': 'Il mio viaggio', 'Three days on the Amalfi Coast': 'Tre giorni in Costiera Amalfitana', 'Garden formal. Flat shoes for the village steps.': 'Elegante da giardino. Scarpe basse per le scalinate del paese.' };
const tr = (s) => S.lang === 'it' && IT[s] ? IT[s] : s;
function secHTML(s) {
  const k = KINDS[s.kind], d = s.data, h = (t) => `<h2>${esc(tr(t))}</h2>`;
  let inner = '';
  if (s.kind === 'mine') return `<div class="sec" data-ed="sec:${s.id}" style="padding:12px"><div style="height:52px;border-radius:26px;border:1.5px solid #D5DFDD;display:flex;align-items:center;justify-content:center;gap:9px;font:600 17px/1 var(--sans);color:var(--ink)">${I('mytrip')}${tr('Make it mine')}</div></div>`;
  if (s.kind === 'weather') inner = `<p class="para">${S.ev.start ? 'Forecast for ' + esc(fmtRange(S.ev.start, S.ev.end)) + ', from 10 days before.' : 'Shows once you add dates.'}</p>`;
  else if (s.kind === 'schedule') { const it = d.items || []; let last = '';
    inner = it.length ? it.map(([dd, t, w, p]) => { const head = dd !== last ? `<div class="day">${esc(dayLbl(dd))}</div>` : ''; last = dd; return `${head}<div class="it"><b>${esc(fmtT(t))}</b><span>${esc(w)}<small>${esc(p)}</small></span></div>`; }).join('') : `<p class="empty">Add times and places.</p>`; }
  else if (s.kind === 'rsvp') inner = d.via === 'No RSVP' ? `<p class="empty">Off</p>` : `<div class="kv">${d.by ? `<div><div class="k">Reply by</div><div class="vv">${esc(fmtD(d.by))}</div></div>` : ''}<div><div class="k">Asks</div><div class="vv">${esc((d.qs || []).length ? d.qs.join(', ') : 'Coming or not')}</div></div></div>`;
  else if (s.kind === 'block') inner = d.hotel ? `<div class="kv">${[['Hotel', d.hotel], ['Code', d.code], ['Book by', fmtD(d.by)], ['Room', [d.room, d.bed].filter(Boolean).join(' · ')], ['Free cancellation until', fmtD(d.cancel)]].filter(x => x[1]).map(([a, b]) => `<div><div class="k">${a}</div><div class="vv">${esc(b)}</div></div>`).join('')}</div>${d.notes ? `<p class="para">${esc(d.notes)}</p>` : ''}` : `<p class="empty">Hotel, code, deadline</p>`;
  else if (s.kind === 'registry') inner = d.links ? `<div class="links">${d.links.split('\n').filter(Boolean).map(l => `<span>${esc(l)}</span>`).join('')}</div>` : `<p class="empty">Links</p>`;
  else if (s.kind === 'custom') return `<div class="sec" data-ed="sec:${s.id}"><h2>${esc(d.head || 'Your heading')}</h2>${d.text ? `<p class="para">${esc(d.text)}</p>` : '<p class="empty">Your own heading and info</p>'}</div>`;
  else { const fs = k.fields; const vals = fs.map(([key, lab]) => [lab, Array.isArray(d[key]) ? d[key].join(', ') : d[key]]).filter(x => x[1]);
    inner = !vals.length ? `<p class="empty">${esc(fs.map(f => f[1]).join(', '))}</p>` : fs.length === 1 || (fs.find(f => f[0] === 'text') && vals.length === 1) ? `<p class="para">${esc(tr(vals[0][1]))}</p>` : `<div class="kv">${vals.map(([a, b]) => `<div><div class="k">${esc(a)}</div><div class="vv">${esc(b)}</div></div>`).join('')}</div>`; }
  return `<div class="sec" data-ed="sec:${s.id}">${h(k.label)}${inner}</div>`;
}
function editHTML() {
  const e = S.ev, v = e.venue, air = v && (v.air.find(a => a[0] === e.fly) || v.air[0]);
  const tabs = TABS.filter(([k]) => e.tabs[k]);
  const g = (val, ph) => val ? esc(val) : `<span class="ghost">${ph}</span>`;
  const page = S.tab === 'event' ? `
    <header class="cover ${e.cover ? '' : 'nophoto'}">${e.cover ? `<img src="img/${e.cover}.webp" alt="">` : ''}<button class="photo-b" data-ed="photo">${I('image')}Photo</button>
      <div data-ed="title" style="align-self:flex-start"><div class="eb">${esc(e.type)}${v ? ' · ' + esc(v.place) : ''}</div><h1>${g(e.title, 'Name your event')}</h1>${e.tagline || !e.title ? `<div class="tag">${g(tr(e.tagline), 'Add a tagline')}</div>` : ''}</div></header>
    <div class="body">
      <div class="ticket"><div class="l">
        <div data-ed="date"><div class="k">${tr('Date')}</div><div class="v">${g(fmtRange(e.start, e.end), 'Add dates')}</div><div class="s">${esc(inDays(e.start))}</div></div>
        <div data-ed="venue"><div class="k">${tr('Venue')}</div><div class="v">${g(v && v.name, 'Add a place')}</div><div class="a">${esc(v ? v.addr : '')}</div></div>
        <div class="btns">${e.secs.find(s => s.kind === 'rsvp' && s.on && s.data.via !== 'No RSVP') ? '<span class="p">RSVP</span>' : ''}<span>${tr('Add to calendar')}</span>${v ? `<span>${tr('Directions')}</span>` : ''}${e.site ? '<span>Event website</span>' : ''}<span>${tr('Share')}</span></div></div>
        <div class="r" data-ed="fly"><div class="k">${tr('Fly into')}</div><div class="iata" style="${air ? '' : 'color:#B9C9C6'}">${air ? air[0] : '···'}</div><div class="a">${air ? air[2] + ' km away' : '&nbsp;'}</div></div></div>
      ${e.secs.filter(s => s.on).map(secHTML).join('')}
      <div class="addrow">${suggestions().map(k => `<button data-a="add" data-v="${k}">${I('plus')}${KINDS[k].label}</button>`).join('')}<button class="more" data-a="dock-add">More…</button></div>
    </div>` : `<div class="body"><div class="tabpane">${tabPane(S.tab)}</div></div>`;
  return `<div class="ed ${S.guest ? 'guest' : ''} ${e.mode === 'dark' ? 'dark' : ''}" id="ed">
    <div class="topb"><a data-a="home" aria-label="Home">${BRAND(true)}</a><span class="saved">${I('check')}Saved</span><span class="sp"></span>
      <button class="ibtn ${S.guest ? 'on' : ''}" data-a="guest" aria-label="Guest view" title="Guest view">${I('eye')}</button><button class="ibtn" data-a="more" aria-label="More" title="More">${I('more')}</button>
      <button class="b sm pri" data-a="share" style="margin-left:4px">${I('share')}${tr('Share')}</button></div>
    ${S.banner && !S.guest ? `<div class="banner">${I('spark')}<span>${esc(S.banner)}</span><button class="b" data-a="undo-import">Undo</button><button class="x" data-a="banner-x" aria-label="Close">${I('x')}</button></div>` : ''}
    <nav class="tabs" ${S.banner && !S.guest ? 'style="margin-top:12px"' : ''}>${tabs.map(([k, l, i]) => `<button class="${S.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${I(i)}${esc(tr(l))}</button>`).join('')}</nav>
    ${page}
    <div class="dock" role="toolbar" aria-label="Edit"><button data-a="design" title="Design" aria-label="Design">${I('palette')}</button><button data-a="sections" title="Sections and tabs" aria-label="Sections and tabs">${I('layers')}</button>
      <button class="add" data-a="dock-add">${I('plus')}Add</button><button data-a="upload" title="Upload a document" aria-label="Upload a document">${I('doc')}</button><button data-a="ai" title="Ask AI" aria-label="Ask AI">${I('spark')}</button><input type="file" id="edfile" accept="application/pdf,image/*" hidden></div>
    <div class="guestbar"><button class="b pri" data-a="guest">${I('edit')}Back to editing</button></div>
  </div>`;
}
function suggestions() { const have = new Set(S.ev.secs.map(s => s.kind)); return [...(TYPE_ADDS[S.ev.type] || []), 'schedule', 'notes', 'about'].filter(k => !have.has(k)).slice(0, 3); }
function tabPane(k) {
  const e = S.ev, v = e.venue, row = (i, a, b, c = '') => `<div class="row">${I(i)}<span>${a}<small>${b}</small></span>${c ? `<span class="px">${c}</span>` : ''}</div>`;
  if (!v && ['travel', 'stay', 'nearby', 'todo'].includes(k)) return `<div class="sec"><h2>${tr(TABS.find(t => t[0] === k)[1])}</h2><p class="empty">Fills in once the page has a place.</p></div>`;
  const air = v && (v.air.find(a => a[0] === e.fly) || v.air[0]);
  const P2 = {
    travel: `<div class="sec"><h2>Getting there</h2>${row('plane', 'Fly into ' + air[1], air[0] + ' · ' + air[2] + ' km to the venue', air[0])}${row('route', 'Car or transfer', 'About 1 h 15 min')}${row('route', 'Ferry', 'Seasonal, from Salerno and Amalfi')}</div>`,
    stay: `<div class="sec"><h2>Places to stay</h2>${row('hotel', 'Hotel Punta Ovest', 'Room block · code MAYATHEO27', '€310')}${row('hotel', 'Casa Fornillo', '6 min walk', '€240')}${row('hotel', 'Palazzo Murat area', '9 min walk', '€380')}</div>`,
    nearby: `<div class="sec"><h2>Nearby</h2>${row('nearby', 'Spiaggia Grande', 'Beach · 7 min walk')}${row('nearby', 'Chiesa di Santa Maria Assunta', 'Sight · 6 min walk')}${row('nearby', 'Lemon bar on Via Pasitea', 'Café · 3 min walk')}</div>`,
    todo: `<div class="sec"><h2>Things to do</h2>${row('todo', 'Path of the Gods', 'Hike · half day')}${row('todo', 'Boat to Capri', 'Day trip')}</div>`,
    mytrip: `<div class="sec"><h2>My trip</h2><p class="empty">Each guest adds their own flights and hotel here.</p></div>`,
    pack: `<div class="sec"><h2>Packing list</h2>${row('pack', 'Flat shoes', 'For the steps')}${row('pack', 'Light jacket', 'Evenings by the sea')}</div>`,
    shop: `<div class="sec"><h2>Shopping list</h2><p class="empty">Nothing yet.</p></div>`,
  };
  return P2[k] || '';
}
function paintTheme() {
  const e = S.ev, el = $('#ed'); if (!el) return; const f = FONTS[e.font] || FONTS.elegant;
  el.style.setProperty('--acc', e.accent); el.style.setProperty('--tfont', f[0]);
  const h1 = $('.cover h1', el); if (h1) h1.setAttribute('style', `font-family:${f[0]};font-weight:${f[1]}`);
}

// ================= the inline editor (popover / sheet) =================
let POP = null;
function closePop() { document.body.classList.remove('editing'); if (POP) { POP.el.remove(); POP = null; } $('#scrim').classList.remove('on'); $$('.sel').forEach(x => x.classList.remove('sel')); }
function openPop(key, anchor) {
  closePop(); const ed = EDITORS[key.split(':')[0]]; if (!ed) return; const sec = key.startsWith('sec:') ? S.ev.secs.find(s => s.id === key.slice(4)) : null;
  const o = ed(sec); const el = document.createElement('div'); el.className = 'pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.title);
  el.innerHTML = `<div class="ph"><b>${esc(o.title)}</b><button class="ibtn x" data-p="close" aria-label="Close">${I('x')}</button></div><form autocomplete="off">${o.html}</form>${o.foot === false ? '' : `<div class="pf">${o.foot || ''}<button class="b sm pri" data-p="done">${o.doneLabel || 'Done'}</button></div>`}`;
  document.body.appendChild(el); POP = { el, key, o, anchor, sel: selOf(anchor) };
  if (anchor && anchor.matches('[data-ed]')) { anchor.classList.add('sel'); document.body.classList.add('editing'); }
  if (!WIDE()) $('#scrim').classList.add('on');
  place(); o.wire && o.wire(el); const f = el.querySelector('input:not([type=checkbox]):not([type=color]), textarea'); if (f && WIDE()) f.focus({ preventScroll: true });
}
const selOf = (a) => !a ? '' : a.dataset.ed ? `[data-ed="${a.dataset.ed}"]` : a.closest('.dock') ? `.dock [data-a="${a.dataset.a}"]` : a.closest('.topb') ? `.topb [data-a="${a.dataset.a}"]` : a.dataset.a ? `[data-a="${a.dataset.a}"]${a.dataset.v ? `[data-v="${a.dataset.v}"]` : ''}` : '';
function place() {
  if (!POP || !WIDE()) return; if (POP.anchor && !POP.anchor.isConnected) POP.anchor = $(POP.sel) || POP.anchor; const { el, anchor } = POP; const r = anchor.getBoundingClientRect(); const w = el.offsetWidth, h = el.offsetHeight;
  let left = Math.min(Math.max(12, r.left), innerWidth - w - 12), top = r.bottom + 10;
  if (anchor.closest('.dock')) { left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12); top = r.top - h - 14; }
  else if (anchor.closest('.topb')) { left = Math.min(r.right - w, innerWidth - w - 12); }
  else if (top + h > innerHeight - 90 && r.top - h - 10 > 60) top = r.top - h - 10;
  el.style.left = left + scrollX + 'px'; el.style.top = Math.max(8, top) + scrollY + 'px';
  const b = el.getBoundingClientRect(); if (b.bottom > innerHeight - 12 && !anchor.closest('.dock, .topb')) scrollBy({ top: Math.min(b.bottom - innerHeight + 24, b.top - 70) });
}
const fl = (k, lab, val, type = 'text', extra = '') => `<div class="fl ${extra}"><label for="f-${k}">${esc(lab)}</label>${type === 'area' ? `<textarea id="f-${k}" name="${k}">${esc(val)}</textarea>` : `<input id="f-${k}" name="${k}" type="${type}" value="${esc(val)}">`}</div>`;
const optsH = (k, lab, list, val, multi) => `<div class="fl w"><label>${esc(lab)}</label><div class="opts" data-opts="${k}" data-multi="${multi ? 1 : ''}">${list.map(x => `<button type="button" class="${(multi ? (val || []).includes(x) : val === x) ? 'on' : ''}" data-o="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
function readForm(el) { const out = {}; $$('form [name]', el).forEach(i => { out[i.name] = i.value; });
  $$('[data-opts]', el).forEach(g => { const on = $$('button.on', g).map(b => b.dataset.o); out[g.dataset.opts] = g.dataset.multi ? on : (on[0] || ''); }); return out; }
function changed() { const keep = POP; render(); if (keep) { POP = keep; document.body.appendChild(keep.el); const a = keep.key && keep.key.includes(':') || ['title', 'date', 'venue', 'fly', 'photo'].includes(keep.key) ? $(`[data-ed="${keep.key}"]`) : null; if (a) { a.classList.add('sel'); keep.anchor = a; } else if (keep.anchorSel) keep.anchor = $(keep.anchorSel) || keep.anchor; place(); } }
const EDITORS = {
  title: () => ({ title: 'Title', html: `<div class="grid">${fl('title', 'Title', S.ev.title, 'text', 'w')}${fl('tagline', 'Tagline', S.ev.tagline, 'text', 'w')}
      <div class="fl w"><label for="f-type">Event type</label><select id="f-type" name="type">${['Wedding', 'Race', 'Conference', 'Concert', 'Festival', 'Game day', 'Performance', 'Hyrox', 'Birthday', 'Reunion', 'Retreat', 'Party', 'Something else', 'Vacation / Trip'].map(t => `<option ${t === S.ev.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      ${fl('site', 'Event website', S.ev.site || '', 'url', 'w')}</div>`,
    apply: (v) => Object.assign(S.ev, { title: v.title.trim(), tagline: v.tagline.trim(), type: v.type, site: v.site.trim() }) }),
  date: () => ({ title: 'When', html: `<div class="grid">${fl('start', 'Starts', S.ev.start, 'date')}${fl('end', 'Ends', S.ev.end, 'date')}</div>`, foot: `<button type="button" class="lnk" data-p="time">${I('plus')}Add time</button>`,
    apply: (v) => { S.ev.start = v.start; S.ev.end = v.end && v.end >= v.start ? v.end : v.start; },
    wire: (el) => el.querySelector('[data-p="time"]').onclick = (ev) => { ev.currentTarget.outerHTML = `<div class="fl" style="flex:1">${'<input type="time" name="time" value="16:30" aria-label="Start time">'}</div>`; } }),
  venue: () => ({ title: 'Where', html: `<div class="fl"><label for="f-q">Venue or city</label><input id="f-q" name="q" value="${esc(S.ev.venue ? S.ev.venue.name : '')}" placeholder="Venue name or address"></div><div class="res" id="vres"></div>
      ${S.ev.venue ? `<div class="fl" style="margin-top:12px"><label for="f-vn">Venue name on the page</label><input id="f-vn" name="vname" value="${esc(S.ev.venue.name)}"></div>` : ''}`,
    apply: (v) => { if (POP.pickV) { S.ev.venue = clone(POP.pickV); S.ev.fly = S.ev.venue.air[0][0]; } if (S.ev.venue && v.vname && !POP.pickV) S.ev.venue.name = v.vname; },
    wire: (el) => { const q = el.querySelector('#f-q'), box = el.querySelector('#vres'); const draw = () => { const s = q.value.trim().toLowerCase(); const hits = VENUES.filter(x => !s || (x.name + ' ' + x.addr).toLowerCase().includes(s)).slice(0, 4);
      box.innerHTML = hits.map(x => `<button type="button" data-v="${VENUES.indexOf(x)}" class="${POP.pickV && POP.pickV.name === x.name ? 'on' : (!POP.pickV && S.ev.venue && S.ev.venue.name === x.name ? 'on' : '')}"><b>${esc(x.name)}</b><span>${esc(x.addr)}</span></button>`).join('') || '<p class="mk" style="padding:8px 2px">No match</p>'; };
      q.oninput = draw; box.onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (!b) return; POP.pickV = VENUES[+b.dataset.v]; draw(); }; draw(); } }),
  fly: () => { const v = S.ev.venue; return { title: 'Fly into', html: v ? `<div class="fl"><label for="f-fly">Airport guests see</label><select id="f-fly" name="fly">${v.air.map(a => `<option value="${a[0]}" ${a[0] === S.ev.fly ? 'selected' : ''}>${a[0]} · ${esc(a[1])} · ${a[2]} km</option>`).join('')}<option value="none">No airport</option></select></div>` : `<p class="empty" style="color:var(--muted)">Add a place first.</p>`,
    apply: (x) => { if (v) S.ev.fly = x.fly; } }; },
  photo: () => ({ title: 'Cover photo', html: `<div class="thumbs">${PHOTOS.map(p => `<button type="button" data-ph="${p}" class="${S.ev.cover === p ? 'on' : ''}"><img src="img/${p}-t.webp" alt="${p}"></button>`).join('')}</div>
      <div class="pf" style="margin-top:12px"><button type="button" class="lnk" data-p="nophoto">${I('x')}No photo</button><button type="button" class="lnk" data-p="upl">${I('upload')}Upload photo</button></div>`,
    wire: (el) => { el.onclick = (ev) => { const b = ev.target.closest('[data-ph]'); if (b) { S.ev.cover = b.dataset.ph; changed(); $$('[data-ph]', el).forEach(x => x.classList.toggle('on', x === b)); }
      if (ev.target.closest('[data-p="nophoto"]')) { S.ev.cover = ''; changed(); } if (ev.target.closest('[data-p="upl"]')) toast('Photo upload opens your files'); }; } }),
  sec: (s) => { const k = KINDS[s.kind];
    if (k.auto) return { title: k.label, html: `<p style="color:var(--muted)">${s.kind === 'weather' ? 'Filled in from your dates and place.' : 'Guests save the page and add their own flights and hotel.'}</p>`, foot: `<button type="button" class="del" data-p="hide">Hide from page</button>`, wire: hideWire(s) };
    if (k.fields === 'schedule') { const it = s.data.items || [];
      return { title: 'Schedule', html: `<div id="srows">${it.map((x, i) => srow(x, i)).join('')}</div><button type="button" class="lnk" data-p="additem" style="font:700 14.5px/1 var(--sans);color:var(--forest);display:inline-flex;gap:6px;margin-top:4px">${I('plus')}Add item</button>`,
        foot: `<button type="button" class="del" data-p="hide">Hide</button>`,
        apply: () => { s.data.items = $$('#srows .srow', POP.el).map(r => ['date', 'time', 'what', 'place'].map(n => r.querySelector(`[data-n="${n}"]`).value)).filter(x => x[2]).sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1])); },
        wire: (el) => { hideWire(s)(el); el.querySelector('[data-p="additem"]').onclick = () => { $('#srows', el).insertAdjacentHTML('beforeend', srow([S.ev.start || '', '', '', ''], it.length + Math.random())); place(); };
          el.addEventListener('click', (ev) => { const d = ev.target.closest('[data-p="rm"]'); if (d) d.closest('.srow').remove(); }); } }; }
    return { title: k.label, html: `<div class="grid">${k.fields.map(([key, lab, type, list]) => type === 'opts' ? optsH(key, lab, list, s.data[key]) : type === 'multi' ? optsH(key, lab, list, s.data[key], true) : fl(key, lab, s.data[key] || '', type === 'date' ? 'date' : type === 'area' ? 'area' : 'text', type === 'area' || k.fields.length === 1 ? 'w' : '')).join('')}</div>
        ${['dress', 'block', 'rsvp', 'notes', 'about', 'access', 'bring', 'custom'].includes(s.kind) ? `<div class="pf" style="margin-top:12px"><button type="button" class="lnk" data-p="fill">${I('doc')}Fill from a document</button><button type="button" class="lnk" data-p="attach">${I('upload')}Attach for guests</button></div>` : ''}`,
      foot: `<button type="button" class="del" data-p="hide">Hide</button>`,
      apply: (v) => { Object.assign(s.data, v); },
      wire: (el) => { hideWire(s)(el); el.addEventListener('click', (ev) => { if (ev.target.closest('[data-p="fill"]')) toast('Read the document · 2 fields filled'); if (ev.target.closest('[data-p="attach"]')) toast('Attached for guests'); }); } }; },
  design: () => ({ title: 'Design', foot: false, html: designHTML(), wire: designWire }),
  sections: () => ({ title: 'Sections and tabs', foot: false, html: sectionsHTML(), wire: sectionsWire }),
  add: () => ({ title: 'Add to page', foot: false, html: addHTML(), wire: (el) => el.onclick = (ev) => { const b = ev.target.closest('[data-k]'); if (b) addSec(b.dataset.k); } }),
  ai: () => ({ title: 'Ask AI', html: `<div class="fl"><label for="f-ai">What should change?</label><textarea id="f-ai" name="ai" placeholder="e.g. move the ceremony to 5pm"></textarea></div><div id="aiprev"></div>`,
    foot: `<button type="button" class="b sm" data-p="aiprev">Preview</button>`,
    apply: () => { if (POP.aiPlan) POP.aiPlan(); },
    wire: (el) => el.querySelector('[data-p="aiprev"]').onclick = () => { const sc = S.ev.secs.find(s => s.kind === 'schedule'); const c = sc && sc.data.items.find(x => /ceremony/i.test(x[2]));
      if (!c) { $('#aiprev', el).innerHTML = '<p class="mk" style="margin-top:10px">Nothing to change.</p>'; return; }
      $('#aiprev', el).innerHTML = `<p style="margin-top:12px;font:600 15px/1.4 var(--sans)">Ceremony: <s style="color:var(--muted)">${fmtT(c[1])}</s> → 5:00 pm</p>`; POP.aiPlan = () => { c[1] = '17:00'; toast('Ceremony moved to 5:00 pm', ['Undo', () => { c[1] = '16:30'; render(); }]); }; } }),
  more: () => ({ title: 'More', foot: false, html: `<div class="menu">
      <a data-m="guest">${I('eye')}Guest view</a>
      <div class="lrow" style="border-top:1px solid #EDF1F0;padding:10px 6px">${I('globe2')}<span style="flex:1">Preview in</span><div class="seg"><button type="button" class="${S.lang === 'en' ? 'on' : ''}" data-m="en">English</button><button type="button" class="${S.lang === 'it' ? 'on' : ''}" data-m="it">Italiano</button></div></div>
      <a data-m="pages">${I('home')}My pages</a><a data-m="guests">${I('users')}Guest list</a><a data-m="msgs">${I('chat')}Messages</a><a data-m="team">${I('users')}Co-planners</a><a data-m="over" style="color:var(--route-ink)">${I('undo')}Start over</a></div>`,
    wire: (el) => el.onclick = (ev) => { const m = ev.target.closest('[data-m]'); if (!m) return; const k = m.dataset.m;
      if (k === 'guest') { closePop(); S.guest = true; render(); } else if (k === 'en' || k === 'it') { S.lang = k; changed(); $$('[data-m="en"],[data-m="it"]', el).forEach(b => b.classList.toggle('on', b.dataset.m === k)); }
      else if (k === 'pages') { go('home'); setTimeout(() => $('#my-pages')?.scrollIntoView({ behavior: 'smooth' }), 50); } else if (k === 'over') { S.pick = ''; go('home'); }
      else { closePop(); toast(S.signedIn ? 'Opens ' + m.textContent.trim() : 'Sign in to use ' + m.textContent.trim().toLowerCase()); } } }),
  share: () => { const slug = (S.ev.title || 'your-page').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { title: 'Your page is ready to share', foot: false, html: `<div class="linkbox">1linktrip.com/${esc(slug)}</div><div id="qrbox"></div>
      <div class="pf"><button type="button" class="b sm pri" data-s="copy">Copy link</button><button type="button" class="b sm" data-s="qr">${I('qr')}QR code</button><button type="button" class="b sm" data-s="open">Open page</button></div>`,
      wire: (el) => el.onclick = (ev) => { const b = ev.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'copy') { toast('Link copied'); const p = S.pages.find(p => p.id === S.pid); if (p) p.shared = true; }
        if (b.dataset.s === 'qr') { $('#qrbox', el).innerHTML = qrHTML(slug); place(); } if (b.dataset.s === 'open') { closePop(); S.guest = true; render(); } } }; },
  // home sheets
  signin: () => ({ title: 'Sign in', html: `${fl('email', 'Email', '', 'email', 'w')}`, foot: '', doneLabel: 'Email me a link', apply: () => { S.signedIn = true; toast('Signed in (prototype)'); } }),
  examples: (x) => ({ title: x === 'planners' ? 'For planners' : 'Examples', foot: false, html: `<div class="menu">${(x === 'planners' ? [['wedding', 'Tulum wedding', 'Organizer view'], ['conference', 'NYC conference', 'Organizer view'], ['race', 'Chicago 10K', 'Organizer view']]
      : [['wedding', 'Maya & Theo', 'Wedding · Positano'], ['race', 'Lisbon 10K weekend', 'Race · Lisbon'], ['trip', 'Two weeks in Japan', 'Trip']]).map(([p, t, s], i) => `<a data-x="${i}" style="gap:14px"><img src="img/${p}-t.webp" alt="" style="width:44px;height:44px;border-radius:10px"><span style="flex:1">${esc(t)}<br><small style="font-weight:400;color:var(--muted)">${esc(s)}</small></span><span class="b sm">${x === 'planners' ? 'Open' : 'Make a copy'}</span></a>`).join('')}</div>`,
    wire: (el) => el.onclick = (ev) => { const a = ev.target.closest('[data-x]'); if (!a) return; closePop(); const i = +a.dataset.x; const ev2 = i === 1 ? LISBON() : MAYA(); if (i === 2) Object.assign(ev2, { type: 'Vacation / Trip', title: 'Two weeks in Japan', tagline: '', venue: null, fly: '', cover: 'trip', secs: [SEC('mine'), SEC('route', { text: 'Tokyo · Apr 2–6\nKyoto · Apr 6–10\nOsaka · Apr 10–14' })] });
      openEvent(ev2, x === 'planners' ? 'Organizer demo · sample data' : ''); } }),
  pagemore: (pid) => ({ title: 'Page', foot: false, html: `<div class="menu"><a data-pm="dup">${I('square')}Duplicate</a><a data-pm="del" style="color:var(--route-ink)">${I('trash')}Delete</a></div>`,
    wire: (el) => el.onclick = (ev) => { const a = ev.target.closest('[data-pm]'); if (!a) return; const i = S.pages.findIndex(p => p.id === pid); const p = S.pages[i]; closePop();
      if (a.dataset.pm === 'dup') { const c = clone(p); c.id = 'p' + Date.now(); c.ev.title += ' (copy)'; c.shared = false; S.pages.splice(i + 1, 0, c); render(); toast('Duplicated'); }
      else { S.pages.splice(i, 1); render(); toast('Page deleted.', ['Undo', () => { S.pages.splice(i, 0, p); render(); }]); } } }),
};
const srow = (x, i) => `<div class="srow"><input data-n="date" type="date" value="${esc(x[0])}" aria-label="Day" class="pl"><input data-n="time" type="time" value="${esc(x[1])}" aria-label="Time"><input data-n="what" value="${esc(x[2])}" placeholder="What" aria-label="What"><input data-n="place" value="${esc(x[3])}" placeholder="Where" aria-label="Where" class="pl"><button type="button" class="ibtn" data-p="rm" aria-label="Remove" style="width:30px;height:30px">${I('x')}</button></div>`;
const hideWire = (s) => (el) => { const h = el.querySelector('[data-p="hide"]'); if (h) h.onclick = () => { s.on = false; closePop(); render(); toast(KINDS[s.kind].label + ' hidden', ['Undo', () => { s.on = true; render(); }]); }; };
function qrHTML(seed) { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; let o = ''; for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { const fin = (a, b) => x >= a && x < a + 7 && y >= b && y < b + 7; const f = fin(0, 0) || fin(14, 0) || fin(0, 14);
  let k; if (f) { const lx = x % 14 % 7, ly = y % 14 % 7; k = lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx > 1 && lx < 5 && ly > 1 && ly < 5); } else { h = (h * 1103515245 + 12345) >>> 0; k = (h >> 16) & 1; } o += `<i class="${k ? 'k' : ''}"></i>`; } return `<div class="qr" aria-label="QR code">${o}</div>`; }
function designHTML() { const e = S.ev;
  return `<div class="stack"><div class="fl"><label>Style</label><div class="styles">${STYLES.map(([n, c]) => `<button type="button" data-st="${n}" class="${e.style === n ? 'on' : ''}" style="background:${c}">${n}</button>`).join('')}</div></div>
    <div class="fl"><label>Color</label><div class="dots">${COLORS.map(c => `<button type="button" data-c="${c}" aria-label="${c}" class="${e.accent === c ? 'on' : ''}" style="background:${c}"></button>`).join('')}<input type="color" data-cc value="${e.accent}" aria-label="Custom color"></div></div>
    <div class="fl"><label>Title font</label><div class="fonts">${Object.entries(FONTS).map(([k, [f, w, n]]) => `<button type="button" data-f="${k}" class="${e.font === k ? 'on' : ''}" title="${n}" style="font-family:${f};font-weight:${w}">Aa</button>`).join('')}</div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="seg"><button type="button" data-md="light" class="${e.mode !== 'dark' ? 'on' : ''}">${I('sun')}Light</button><button type="button" data-md="dark" class="${e.mode === 'dark' ? 'on' : ''}">${I('moon')}Dark</button></div>
      <button type="button" class="b sm" data-p="photo">${I('image')}Cover photo</button><button type="button" class="b sm" data-p="brand">${I('web')}Match my brand</button></div></div>`; }
function designWire(el) {
  el.onclick = (ev) => { const t = ev.target.closest('button'); if (!t) return; const e = S.ev; const d = t.dataset;
    if (d.st) { const s = STYLES.find(x => x[0] === d.st); Object.assign(e, { style: s[0], accent: s[1], font: s[2], mode: s[0] === 'Night' ? 'dark' : e.mode }); }
    else if (d.c) e.accent = d.c; else if (d.f) e.font = d.f; else if (d.md) e.mode = d.md;
    else if (d.p === 'photo') { openPop('photo', $('[data-ed="photo"]')); return; }
    else if (d.p === 'brand') { e.accent = '#8C5A3C'; e.font = 'formal'; toast('Colors and font from mayaandtheo.com', ['Undo', () => { e.accent = '#0B7A75'; e.font = 'elegant'; render(); }]); }
    else return;
    changed(); POP.el.querySelector('form').innerHTML = designHTML(); };
  el.addEventListener('input', (ev) => { if (ev.target.matches('[data-cc]')) { S.ev.accent = ev.target.value; paintTheme(); } });
}
function sectionsHTML() { const e = S.ev; const on = e.secs;
  return `<div class="mk" style="margin-bottom:6px">On the Event tab</div><div>${on.map((s, i) => `<div class="lrow ${s.on ? '' : 'off'}"><button type="button" data-tg="${s.id}" aria-label="Show or hide"><span class="sw ${s.on ? 'on' : ''}"></span></button><span class="n">${esc(KINDS[s.kind].label)}</span><span class="mv"><button type="button" data-up="${i}" aria-label="Move up">${I('up')}</button><button type="button" data-dn="${i}" aria-label="Move down">${I('down')}</button></span></div>`).join('')}</div>
    <div class="mk" style="margin:16px 0 6px">Tabs</div><div class="opts">${TABS.slice(1).map(([k, l]) => `<button type="button" data-tab="${k}" class="${e.tabs[k] ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="pf" style="margin-top:14px"><button type="button" class="lnk" data-p="reset">${I('undo')}Reset to ${esc(e.type)} defaults</button></div>`; }
function sectionsWire(el) {
  el.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; const e = S.ev, d = b.dataset, a = e.secs;
    if (d.tg) { const s = a.find(x => x.id === d.tg); s.on = !s.on; } else if (d.up && +d.up > 0) { const i = +d.up; [a[i - 1], a[i]] = [a[i], a[i - 1]]; } else if (d.dn && +d.dn < a.length - 1) { const i = +d.dn; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }
    else if (d.tab) { e.tabs[d.tab] = e.tabs[d.tab] ? 0 : 1; if (!e.tabs[S.tab]) S.tab = 'event'; } else if (d.p === 'reset') { a.forEach(s => s.on = true); } else return;
    changed(); POP.el.querySelector('form').innerHTML = sectionsHTML(); };
}
function addHTML() { const have = new Set(S.ev.secs.filter(s => s.on).map(s => s.kind)); const g = (ks) => `<div class="addg">${ks.map(k => `<button type="button" data-k="${k}" class="${have.has(k) ? 'done' : ''}"><span class="mi">${I(have.has(k) ? 'check' : KINDS[k].icon)}</span>${esc(KINDS[k].label)}</button>`).join('')}</div>`;
  const t = TYPE_ADDS[S.ev.type] || [];
  return `${t.length ? `<div class="mk" style="margin-bottom:6px">For ${esc(S.ev.type.toLowerCase())}s</div>${g(t)}<div class="mk" style="margin:14px 0 6px">For any event</div>` : ''}${g(COMMON_ADDS)}`; }
function addSec(k) { let s = S.ev.secs.find(x => x.kind === k && k !== 'custom'); if (s) s.on = true; else { s = SEC(k, k === 'schedule' ? { items: [] } : {}); const w = S.ev.secs.findIndex(x => x.kind === 'weather'); S.ev.secs.splice(w < 0 ? S.ev.secs.length : w, 0, s); }
  closePop(); render(); const el = $(`[data-ed="sec:${s.id}"]`); el.scrollIntoView({ block: 'center' }); setTimeout(() => openPop('sec:' + s.id, el), 60); }

// ================= clicks =================
document.addEventListener('click', (ev) => {
  const t = ev.target; if (!t.isConnected) return; // a control inside an editor that just re-drew itself
  if (POP && POP.el.contains(t)) { const p = t.closest('[data-p]');
    if (p && p.dataset.p === 'close') closePop();
    else if (p && p.dataset.p === 'done') { const o = POP.o; if (o.apply) o.apply(readForm(POP.el)); closePop(); render(); }
    const ob = t.closest('[data-opts] button'); if (ob) { const g = ob.parentElement; if (!g.dataset.multi) $$('button', g).forEach(x => x.classList.remove('on')); ob.classList.toggle('on', g.dataset.multi ? undefined : true); if (g.dataset.multi) {} }
    return; }
  if (t.closest('#scrim')) { closePop(); return; }
  const edEl = S.view === 'edit' && !S.guest && t.closest('[data-ed]');
  if (edEl) { ev.preventDefault(); openPop(edEl.dataset.ed, edEl); return; }
  const a = t.closest('[data-a]'); if (!a) { if (POP && !t.closest('.pop')) closePop(); return; }
  const k = a.dataset.a, v = a.dataset.v;
  if (POP && !['tg-colors', 'tg-travel'].includes(k)) closePop();
  switch (k) {
    case 'home': go('home'); break;
    case 'pick': S.pick = S.pick === v ? '' : v; render(); break;
    case 'next': if (S.pick) { const ev2 = FRESH(S.pick); openEvent(ev2); setTimeout(() => openPop('title', $('[data-ed="title"]')), 80); } break;
    case 'tg-colors': S.colors = !S.colors; render(); break;
    case 'tg-travel': S.travelOnly = !S.travelOnly; render(); break;
    case 'doc': $('#docfile').click(); break;
    case 'share-app': { const d = { title: '1LinkTrip', text: 'One link for your guests\' whole trip', url: 'https://1linktrip.com/' }; if (navigator.share) navigator.share(d).catch(() => {}); else (navigator.clipboard ? navigator.clipboard.writeText(d.url) : Promise.resolve()).then(() => toast('Link to 1LinkTrip copied'), () => toast('Link to 1LinkTrip copied')); } break;
    case 'signin': if (S.signedIn) $('#my-pages')?.scrollIntoView({ behavior: 'smooth' }); else openPop('signin', a); break;
    case 'examples': case 'planners': { closePop(); const o = EDITORS.examples(k); POP = null; openCustom(o, a); break; }
    case 'open-page': { const p = S.pages.find(p => p.id === v); openEvent(p.ev, '', p.id); break; }
    case 'page-more': openCustom(EDITORS.pagemore(v), a); break;
    case 'tab': S.tab = v; render(); break;
    case 'guest': S.guest = !S.guest; render(); break;
    case 'more': openPop('more', a); break;
    case 'share': if (!S.ev.title || !S.ev.start) { toast(`Add ${!S.ev.title ? 'a title' : ''}${!S.ev.title && !S.ev.start ? ' and ' : ''}${!S.ev.start ? 'a date' : ''} first`); break; } openPop('share', a); break;
    case 'design': openPop('design', a); break;
    case 'sections': openPop('sections', a); break;
    case 'dock-add': openPop('add', $('.dock .add')); break;
    case 'add': addSec(v); break;
    case 'ai': openPop('ai', a); break;
    case 'upload': $('#edfile').click(); break;
    case 'undo-import': { const i = S.pages.findIndex(p => p.id === S.pid); if (i >= 0) S.pages.splice(i, 1); S.banner = ''; go('home'); toast('Import undone'); break; }
    case 'banner-x': S.banner = ''; render(); break;
  }
});
function openCustom(o, anchor) { closePop(); const el = document.createElement('div'); el.className = 'pop'; el.innerHTML = `<div class="ph"><b>${esc(o.title)}</b><button class="ibtn x" data-p="close" aria-label="Close">${I('x')}</button></div><form autocomplete="off">${o.html}</form>${o.foot === false ? '' : `<div class="pf"><button class="b sm pri" data-p="done">${o.doneLabel || 'Done'}</button></div>`}`;
  document.body.appendChild(el); POP = { el, key: '', o, anchor, sel: selOf(anchor) }; if (!WIDE()) $('#scrim').classList.add('on'); place(); o.wire && o.wire(el); }
document.addEventListener('submit', (ev) => { if (ev.target.matches('[data-a="paste-form"]')) { ev.preventDefault(); const i = $('#url'); const raw = (i.value || '').trim() || 'mayaandtheo.com'; startImport(raw.replace(/^https?:\/\//, '').replace(/\/$/, '')); } else ev.preventDefault(); });
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'docfile' && ev.target.files[0]) startImport(ev.target.files[0].name);
  if (ev.target.id === 'edfile' && ev.target.files[0]) { const n = ev.target.files[0].name; toast('Reading ' + n + '…'); setTimeout(() => { const s = SEC('notes', { text: 'Shuttle from Naples airport at 2 pm on Friday.' }); const w = S.ev.secs.findIndex(x => x.kind === 'weather'); S.ev.secs.splice(w, 0, s); render(); toast('Added from ' + n + ': Notes for guests', ['Undo', () => { S.ev.secs = S.ev.secs.filter(x => x !== s); render(); }]); }, 900); }
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closePop(); if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-ed]') && S.view === 'edit' && !S.guest) { ev.preventDefault(); openPop(ev.target.dataset.ed, ev.target); } });
// drag a document onto the upload box
document.addEventListener('dragover', (ev) => { const b = ev.target.closest && ev.target.closest('.docbox button'); if (b) { ev.preventDefault(); b.classList.add('over'); } });
document.addEventListener('drop', (ev) => { const b = ev.target.closest && ev.target.closest('.docbox button'); if (b) { ev.preventDefault(); const f = ev.dataTransfer.files[0]; if (f) startImport(f.name); } });
addEventListener('resize', place);
// make each editable part reachable by keyboard
new MutationObserver(() => $$('[data-ed]').forEach(x => { if (!x.matches('button') && !x.hasAttribute('tabindex')) { x.tabIndex = 0; x.setAttribute('role', 'button'); } })).observe(document.getElementById('app'), { childList: true, subtree: true });
// deep links for screenshots: #edit, #edit-date, #fresh
(function boot() { const h = location.hash.slice(1).split('?')[0];
  if (h.startsWith('edit') || h === 'fresh') { if (h === 'fresh') { S.pick = 'Wedding'; openEvent(FRESH('Wedding')); } else openEvent(MAYA(), h === 'edit-import' ? 'Filled in from mayaandtheo.com' : '', 'p1');
    const sub = h.split('-')[1]; if (sub && sub !== 'import') setTimeout(() => { const m = { date: '[data-ed="date"]', title: '[data-ed="title"]', design: '[data-a="design"]', add: '.dock .add', venue: '[data-ed="venue"]', block: `[data-ed="sec:${(S.ev.secs.find(x => x.kind === 'block') || {}).id}"]` }; const el = $(m[sub]); if (el) el.click(); }, 120);
    if (h === 'fresh') setTimeout(() => openPop('title', $('[data-ed="title"]')), 120); }
  else render(); })();
