'use strict';

const fs = require('node:fs');
const path = require('node:path');

let DatabaseSync;
let dbInitError = null;

// On Vercel (serverless, read-only filesystem) keep the SQLite file in the
// writable /tmp scratch space. This is TEMPORARY scaffolding so the site can
// boot and be viewed; the permanent database will be Firebase Firestore.
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp/artguru-data' : path.join(__dirname, '..', 'data');
let DB_PATH = path.join(DATA_DIR, 'artguru.db');
let db;

try {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (_) {}
  ({ DatabaseSync } = require('node:sqlite'));
  db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'mandala',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT 'mandala',
  palette TEXT NOT NULL DEFAULT 'sunset',
  art_variant INTEGER NOT NULL DEFAULT 0,
  mrp INTEGER NOT NULL,
  price INTEGER NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  pages INTEGER NOT NULL DEFAULT 64,
  age_group TEXT DEFAULT '8+ years',
  description TEXT DEFAULT '',
  badge TEXT DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  bestseller INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 4.7,
  reviews INTEGER NOT NULL DEFAULT 0,
  image_url TEXT DEFAULT '',
  product_type TEXT NOT NULL DEFAULT 'digital',
  gallery_json TEXT DEFAULT '',
  details_json TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  notes TEXT DEFAULT '',
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  shipping INTEGER NOT NULL DEFAULT 0,
  cod_fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  coupon_code TEXT DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'payu',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  status TEXT NOT NULL DEFAULT 'placed',
  restocked INTEGER NOT NULL DEFAULT 0,
  payu_txnid TEXT DEFAULT '',
  payu_mihpayid TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  title TEXT NOT NULL,
  slug TEXT DEFAULT '',
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  line_total INTEGER NOT NULL,
  FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'percent',
  value INTEGER NOT NULL,
  min_order INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admin_logins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT DEFAULT '',
  success INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`);
} catch (err) {
  dbInitError = err;
  // Fallback stub so the module can still be required (routes will error but /diag can report).
  db = {
    prepare() { throw err; },
    exec() { throw err; },
  };
}

const CATEGORY_SEED = [
  { name: 'Mandala Magic', slug: 'mandala-magic', theme: 'mandala', description: 'Intricate mandalas that turn colouring into meditation.' },
  { name: 'Animal Kingdom', slug: 'animal-kingdom', theme: 'animals', description: 'Wild, wonderful and waiting for your colours.' },
  { name: 'Little Artists', slug: 'little-artists', theme: 'kids', description: 'Playful pages made for tiny hands and big imaginations.' },
  { name: 'Floral Dreams', slug: 'floral-dreams', theme: 'floral', description: 'Blooming botanicals, petals and garden escapes.' },
  { name: 'Fantasy Worlds', slug: 'fantasy-worlds', theme: 'fantasy', description: 'Castles, moons and magical worlds to get lost in.' },
  { name: 'Stress Relief', slug: 'stress-relief', theme: 'stress', description: 'Slow, soothing patterns for a calmer mind.' },
  { name: 'Travel Diaries', slug: 'travel-diaries', theme: 'travel', description: 'Wanderlust on paper, one page at a time.' },
  { name: 'Festive Colours', slug: 'festive-colours', theme: 'festive', description: 'Celebrate Diwali, rangoli and every joyful moment.' },
  { name: 'Toon Town', slug: 'toon-town', theme: 'cartoons', description: 'Superheroes, robots, mermaids and cartoon friends with big, bold lines.' },
  { name: 'India Pride', slug: 'india-pride', theme: 'india', description: 'Tiranga, chakra, peacocks and iconic Indian symbols to colour with pride.' },
  { name: 'Digital Pad', slug: 'digital-pad', theme: 'digital', description: 'Flagship tablets and compact AI smart devices for digital reading, sketching, gaming and everyday productivity.' },
];

const PRODUCT_SEED = [
  // Mandala Magic (1-8)
  { title: 'Mandala Bliss', theme: 'mandala', art: 0, mrp: 499, pages: 25, age: '12+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 412 },
  { title: 'Sacred Circles', theme: 'mandala', art: 0, mrp: 349, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 188 },
  { title: 'Zen Mandala Garden', theme: 'mandala', art: 0, mrp: 599, pages: 25, age: '12+ years', badge: 'Top Rated', feat: 1, best: 1, rating: 4.8, reviews: 264 },
  { title: 'Mandala Magic', theme: 'mandala', art: 0, mrp: 299, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 154 },
  { title: 'Infinite Mandalas', theme: 'mandala', art: 0, mrp: 699, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 302 },
  { title: 'Mandala Meditations', theme: 'mandala', art: 0, mrp: 449, pages: 25, age: '12+ years', badge: 'Gift Pick', feat: 0, best: 1, rating: 4.7, reviews: 221 },
  { title: 'Mandala Harmony', theme: 'mandala', art: 0, mrp: 549, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.5, reviews: 96 },
  { title: 'Cosmic Mandalas', theme: 'mandala', art: 0, mrp: 799, pages: 25, age: '12+ years', badge: 'Limited', feat: 0, best: 0, rating: 4.9, reviews: 178 },

  // Animal Kingdom (9-16)
  { title: 'Wild & Wonderful', theme: 'animals', art: 1, mrp: 499, pages: 25, age: '8+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.8, reviews: 341 },
  { title: 'Jungle Friends', theme: 'animals', art: 2, mrp: 349, pages: 25, age: '5-8 years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 209 },
  { title: 'Majestic Birds', theme: 'animals', art: 2, mrp: 599, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 147 },
  { title: 'Ocean Wonders', theme: 'animals', art: 3, mrp: 399, pages: 25, age: '8+ years', badge: 'New', feat: 0, best: 0, rating: 4.8, reviews: 118 },
  { title: 'Cute Pet Parade', theme: 'animals', art: 1, mrp: 299, pages: 25, age: '4-8 years', badge: '', feat: 0, best: 0, rating: 4.5, reviews: 167 },
  { title: 'Forest Creatures', theme: 'animals', art: 2, mrp: 549, pages: 25, age: '8+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 133 },
  { title: 'Butterfly Garden', theme: 'animals', art: 0, mrp: 449, pages: 25, age: '8+ years', badge: 'Top Rated', feat: 1, best: 0, rating: 4.9, reviews: 256 },
  { title: 'Animal Kingdom', theme: 'animals', art: 1, mrp: 699, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 188 },

  // Little Artists (17-24)
  { title: 'Little Artist Adventure', theme: 'kids', art: 1, mrp: 299, pages: 25, age: '3-6 years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 389 },
  { title: 'Dino Doodles', theme: 'kids', art: 0, mrp: 249, pages: 25, age: '3-6 years', badge: '', feat: 0, best: 1, rating: 4.8, reviews: 276 },
  { title: 'Unicorn Dreams', theme: 'kids', art: 1, mrp: 349, pages: 25, age: '4-8 years', badge: 'Top Rated', feat: 1, best: 1, rating: 4.9, reviews: 421 },
  { title: 'Space Explorers', theme: 'kids', art: 2, mrp: 399, pages: 25, age: '5-9 years', badge: 'New', feat: 0, best: 0, rating: 4.7, reviews: 132 },
  { title: 'Magical Mermaids', theme: 'kids', art: 1, mrp: 349, pages: 25, age: '5-9 years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 198 },
  { title: 'Farmyard Fun', theme: 'kids', art: 0, mrp: 249, pages: 25, age: '3-6 years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 144 },
  { title: 'Fairy Tale Castle', theme: 'kids', art: 1, mrp: 449, pages: 25, age: '5-9 years', badge: 'Gift Pick', feat: 0, best: 0, rating: 4.8, reviews: 165 },
  { title: 'Superhero Squad', theme: 'kids', art: 2, mrp: 299, pages: 25, age: '5-9 years', badge: '', feat: 0, best: 0, rating: 4.5, reviews: 103 },

  // Floral Dreams (25-32)
  { title: 'Blooming Beauty', theme: 'floral', art: 0, mrp: 499, pages: 25, age: '10+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 328 },
  { title: 'Flower Mandalas', theme: 'floral', art: 0, mrp: 449, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 192 },
  { title: 'Botanical Bliss', theme: 'floral', art: 0, mrp: 599, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 213 },
  { title: 'Rose Garden', theme: 'floral', art: 0, mrp: 349, pages: 25, age: '8+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 121 },
  { title: 'Wildflower Wonders', theme: 'floral', art: 0, mrp: 399, pages: 25, age: '8+ years', badge: 'New', feat: 0, best: 0, rating: 4.7, reviews: 88 },
  { title: 'Floral Fantasy', theme: 'floral', art: 0, mrp: 699, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 176 },
  { title: 'Tropical Blooms', theme: 'floral', art: 0, mrp: 549, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 143 },
  { title: 'Lotus & Lilies', theme: 'floral', art: 0, mrp: 299, pages: 25, age: '8+ years', badge: 'Gift Pick', feat: 0, best: 0, rating: 4.6, reviews: 109 },

  // Fantasy Worlds (33-40)
  { title: 'Dragon Realm', theme: 'fantasy', art: 0, mrp: 599, pages: 25, age: '10+ years', badge: 'Top Rated', feat: 1, best: 1, rating: 4.9, reviews: 287 },
  { title: 'Enchanted Forest', theme: 'fantasy', art: 1, mrp: 499, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 201 },
  { title: 'Mythical Creatures', theme: 'fantasy', art: 0, mrp: 549, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 166 },
  { title: 'Galaxy Dreams', theme: 'fantasy', art: 1, mrp: 399, pages: 25, age: '8+ years', badge: 'New', feat: 0, best: 0, rating: 4.8, reviews: 114 },
  { title: "Wizard's World", theme: 'fantasy', art: 0, mrp: 449, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.5, reviews: 97 },
  { title: 'Dreamscape', theme: 'fantasy', art: 1, mrp: 699, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 152 },
  { title: 'Fairy Kingdom', theme: 'fantasy', art: 0, mrp: 349, pages: 25, age: '6-10 years', badge: 'Gift Pick', feat: 0, best: 0, rating: 4.8, reviews: 183 },
  { title: 'Mystic Moon', theme: 'fantasy', art: 1, mrp: 799, pages: 25, age: '12+ years', badge: 'Limited', feat: 0, best: 0, rating: 4.9, reviews: 134 },

  // Stress Relief (41-48)
  { title: 'Calm Colouring', theme: 'stress', art: 0, mrp: 499, pages: 25, age: '12+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 367 },
  { title: 'Mindful Patterns', theme: 'stress', art: 0, mrp: 349, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 228 },
  { title: 'Stress-Free Zen', theme: 'stress', art: 0, mrp: 599, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 195 },
  { title: 'Peaceful Paisleys', theme: 'stress', art: 0, mrp: 299, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 118 },
  { title: 'Serenity Swirls', theme: 'stress', art: 0, mrp: 449, pages: 25, age: '12+ years', badge: 'New', feat: 0, best: 0, rating: 4.7, reviews: 84 },
  { title: 'Slow Sunday', theme: 'stress', art: 0, mrp: 399, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 143 },
  { title: 'Breathe & Colour', theme: 'stress', art: 0, mrp: 549, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 172 },
  { title: 'Calm Kaleidoscope', theme: 'stress', art: 0, mrp: 799, pages: 25, age: '12+ years', badge: 'Top Rated', feat: 0, best: 0, rating: 4.9, reviews: 156 },

  // Travel Diaries (49-56)
  { title: 'Wanderlust Colouring', theme: 'travel', art: 0, mrp: 499, pages: 25, age: '10+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.8, reviews: 246 },
  { title: 'World Landmarks', theme: 'travel', art: 2, mrp: 599, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 164 },
  { title: 'Coastal Escapes', theme: 'travel', art: 1, mrp: 349, pages: 25, age: '8+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 112 },
  { title: 'Mountain Retreats', theme: 'travel', art: 0, mrp: 449, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 139 },
  { title: 'City Skylines', theme: 'travel', art: 2, mrp: 399, pages: 25, age: '10+ years', badge: 'New', feat: 0, best: 0, rating: 4.7, reviews: 93 },
  { title: 'Desert Dreams', theme: 'travel', art: 1, mrp: 549, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 101 },
  { title: 'Around the World', theme: 'travel', art: 2, mrp: 699, pages: 25, age: '12+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 187 },
  { title: 'Tropical Getaway', theme: 'travel', art: 0, mrp: 299, pages: 25, age: '8+ years', badge: 'Gift Pick', feat: 0, best: 0, rating: 4.7, reviews: 126 },

  // Festive Colours (57-64)
  { title: 'Diwali Delights', theme: 'festive', art: 0, mrp: 399, pages: 25, age: '8+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 298 },
  { title: 'Rangoli Radiance', theme: 'festive', art: 1, mrp: 349, pages: 25, age: '8+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 187 },
  { title: 'Festive Mandalas', theme: 'festive', art: 1, mrp: 549, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 142 },
  { title: 'Celebration Colours', theme: 'festive', art: 0, mrp: 299, pages: 25, age: '6-10 years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 108 },
  { title: 'Puja & Patterns', theme: 'festive', art: 1, mrp: 449, pages: 25, age: '10+ years', badge: 'New', feat: 0, best: 0, rating: 4.7, reviews: 76 },
  { title: 'Holi Splash', theme: 'festive', art: 0, mrp: 249, pages: 25, age: '5-9 years', badge: '', feat: 0, best: 0, rating: 4.5, reviews: 89 },
  { title: 'Christmas Cheer', theme: 'festive', art: 0, mrp: 499, pages: 25, age: '6-10 years', badge: 'Gift Pick', feat: 0, best: 0, rating: 4.8, reviews: 134 },
  { title: 'Eid Elegance', theme: 'festive', art: 1, mrp: 799, pages: 25, age: '10+ years', badge: 'Limited', feat: 0, best: 0, rating: 4.9, reviews: 119 },

  // Toon Town (65-72)
  { title: 'Toon Superheroes', theme: 'cartoons', art: 0, mrp: 349, pages: 25, age: '5-9 years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 214 },
  { title: 'Robot City', theme: 'cartoons', art: 1, mrp: 299, pages: 25, age: '5-9 years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 168 },
  { title: 'Mermaid Lagoon', theme: 'cartoons', art: 2, mrp: 399, pages: 25, age: '4-8 years', badge: 'New', feat: 1, best: 0, rating: 4.8, reviews: 143 },
  { title: 'Fairy Sparkle', theme: 'cartoons', art: 1, mrp: 349, pages: 25, age: '4-8 years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 121 },
  { title: 'Pirate Island', theme: 'cartoons', art: 0, mrp: 449, pages: 25, age: '6-10 years', badge: '', feat: 0, best: 1, rating: 4.7, reviews: 98 },
  { title: 'Clown Carnival', theme: 'cartoons', art: 2, mrp: 249, pages: 25, age: '3-6 years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 87 },
  { title: 'Princess Palace', theme: 'cartoons', art: 1, mrp: 549, pages: 25, age: '5-9 years', badge: 'Gift Pick', feat: 1, best: 1, rating: 4.9, reviews: 176 },
  { title: 'Space Cadets', theme: 'cartoons', art: 2, mrp: 399, pages: 25, age: '6-10 years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 109 },

  // India Pride (73-80)
  { title: 'Tiranga Colours', theme: 'india', art: 0, mrp: 349, pages: 25, age: '8+ years', badge: 'Bestseller', feat: 1, best: 1, rating: 4.9, reviews: 231 },
  { title: 'Ashoka Chakra', theme: 'india', art: 1, mrp: 299, pages: 25, age: '8+ years', badge: '', feat: 0, best: 0, rating: 4.8, reviews: 164 },
  { title: 'India Gate Dreams', theme: 'india', art: 2, mrp: 449, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 127 },
  { title: 'Peacock Pride', theme: 'india', art: 0, mrp: 549, pages: 25, age: '10+ years', badge: 'Top Rated', feat: 1, best: 0, rating: 4.9, reviews: 203 },
  { title: 'Royal Bengal Tiger', theme: 'india', art: 1, mrp: 499, pages: 25, age: '8+ years', badge: '', feat: 0, best: 1, rating: 4.8, reviews: 156 },
  { title: 'Lotus of India', theme: 'india', art: 0, mrp: 349, pages: 25, age: '10+ years', badge: '', feat: 0, best: 0, rating: 4.7, reviews: 118 },
  { title: 'Mango Magic', theme: 'india', art: 2, mrp: 299, pages: 25, age: '6-10 years', badge: '', feat: 0, best: 0, rating: 4.6, reviews: 94 },
  { title: 'Ganga Ghats', theme: 'india', art: 1, mrp: 599, pages: 25, age: '12+ years', badge: 'Limited', feat: 0, best: 0, rating: 4.9, reviews: 137 },
];

const PALETTE_ROTATION = ['sunset', 'ocean', 'berry', 'forest', 'saffron', 'lavender', 'terracotta', 'ink'];

const DESCRIPTION_BY_THEME = {
  mandala: 'A beautifully curated collection of intricate mandalas, each page designed to help you slow down, focus and find your flow. Delivered as a high-resolution printable A4 PDF (300 DPI) so you can print and colour at your own pace.',
  animals: 'Meet a whole kingdom of creatures waiting for your palette. From majestic birds to playful pets, every illustration is drawn with clean, confident lines and just enough detail to keep your pencils busy for hours.',
  kids: 'Made for little hands and big imaginations. Big bold outlines, friendly characters and easy-to-colour spaces make this a perfect screen-free printable activity for curious young artists.',
  floral: 'Step into a garden that never wilts. Layered petals, graceful stems and botanical details invite you to experiment with colour, shading and your own creative twists on printable A4 pages.',
  fantasy: 'Open a door to castles, moons and magical creatures. Rich, imaginative scenes give colourists plenty to explore, ready to download instantly and print anytime.',
  stress: 'A calming collection of soothing patterns designed for slow, mindful colouring. Download instantly, print on your favourite paper, and turn a few minutes a day into a small ritual of self-care.',
  travel: 'Wander without packing a bag. Landmarks, landscapes and little adventures from around the world are ready to be brought to life in your favourite colours as a printable PDF.',
  festive: 'Celebrate the joy of the season with diyas, rangoli, ornaments and festive patterns. A thoughtful instant digital gift you can download and print for your celebrations.',
  cartoons: 'Superheroes, robots, mermaids and friendly cartoon characters with bold, easy-to-colour outlines. Fun, printable pages ready for instant download.',
  india: 'Celebrate India with the tiranga, Ashoka Chakra, peacocks, tigers, lotus blooms and iconic landmarks. Beautifully detailed printable pages that make colouring a proud, joyful ritual.',
};

const AGE_BY_INDEX = ['8+ years', '10+ years', '12+ years', '6-10 years'];

function nowIso() {
  return new Date().toISOString();
}

function moneyNice(value) {
  const n = Math.round(Number(value) || 0);
  return Math.max(199, Math.round(n / 10) * 10 - 1);
}

const PRODUCT_INSERT_SQL = `
  INSERT INTO products
    (slug, title, category, theme, palette, art_variant, mrp, price, stock, pages, age_group,
     description, badge, featured, bestseller, rating, reviews, image_url, active, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 25, ?, ?, ?, ?, ?, ?, ?, '', 1, ?, ?)
`;

function seedSlug(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function insertSeedProduct(statement, item, index) {
  const cat = CATEGORY_SEED[Math.floor(index / 8)] || CATEGORY_SEED[CATEGORY_SEED.length - 1];
  const discount = 0.58 + ((index * 7) % 18) / 100; // 58% - 75% of MRP
  const price = moneyNice(item.mrp * discount);
  const palette = PALETTE_ROTATION[index % PALETTE_ROTATION.length];
  const description = DESCRIPTION_BY_THEME[item.theme] || DESCRIPTION_BY_THEME.mandala;
  const stock = 18 + ((index * 13) % 95);
  const createdAt = new Date(Date.now() - index * 86400000).toISOString();
  statement.run(
    seedSlug(item.title) || `book-${index + 1}`,
    item.title,
    cat.name,
    item.theme,
    palette,
    item.art,
    item.mrp,
    price,
    stock,
    item.age,
    description,
    item.badge || '',
    item.feat ? 1 : 0,
    item.best ? 1 : 0,
    item.rating,
    item.reviews,
    createdAt,
    createdAt
  );
}

const PHYSICAL_PRODUCT_SEED = [
  {
    slug: 'digital1',
    title: 'REDMAGIC Astra 2 Tablet - Compact Size. Flagship Power with Visible Liquid Cooling',
    category: 'Digital Pad',
    theme: 'digital',
    palette: 'ink',
    art_variant: 0,
    mrp: 35699,
    price: 899,
    stock: 50,
    pages: 0,
    age_group: 'All ages',
    badge: 'NEW LAUNCH',
    featured: 1,
    bestseller: 1,
    rating: 4.9,
    reviews: 182,
    image_url: '/assets/products/digital-read/redmagic-astra-2/1.webp',
    product_type: 'physical',
    description:
      '9.06-inch 185Hz OLED Display, Snapdragon 8 Elite Gen 5, AquaCore Liquid Cooling 2.0, 8,300mAh battery with 75W fast charging.',
    gallery: [
      { src: '/assets/products/digital-read/redmagic-astra-2/1.webp', label: 'REDMAGIC Astra 2 — Main view' },
      { src: '/assets/products/digital-read/redmagic-astra-2/2.webp', label: 'Display & Design' },
      { src: '/assets/products/digital-read/redmagic-astra-2/3.webp', label: 'Visible Liquid Cooling' },
      { src: '/assets/products/digital-read/redmagic-astra-2/4.webp', label: 'Slim Ergonomic Profile' },
      { src: '/assets/products/digital-read/redmagic-astra-2/5.webp', label: 'Flagship Performance' },
      { src: '/assets/products/digital-read/redmagic-astra-2/6.webp', label: 'Styled Sleek' },
      { src: '/assets/products/digital-read/redmagic-astra-2/7.webp', label: 'Fluid Cooling 2.0' },
      { src: '/assets/products/digital-read/redmagic-astra-2/8.webp', label: '185Hz OLED Visuals' },
      { src: '/assets/products/digital-read/redmagic-astra-2/9.webp', label: '8,300mAh Battery & 75W Charging' },
      { src: '/assets/products/digital-read/redmagic-astra-2/10.webp', label: 'Dual USB-C & Audio' },
      { src: '/assets/products/digital-read/redmagic-astra-2/11.webp', label: "What's in the Box" },
      { src: '/assets/products/digital-read/redmagic-astra-2/12.webp', label: 'Hardware Overview' },
      { src: '/assets/products/digital-read/redmagic-astra-2/15.webp', label: 'Compact Flagship Build' },
      { src: '/assets/products/digital-read/redmagic-astra-2/16.webp', label: 'Everyday Productivity & Gaming' },
    ],
    details: {
      brand: 'REDMAGIC',
      model: 'Astra 2',
      subtitle: 'The First Tablet with Liquid Cooling — Compact Size. Flagship Power.',
      shipping_note: 'Express Delivery · Free Shipping (5–7 Days) · 7-Day Returns',
      highlights: [
        { icon: '▤', label: 'Display', value: '9.06" 2.4K 185Hz OLED' },
        { icon: '⚡', label: 'Chipset', value: 'Snapdragon 8 Elite Gen 5' },
        { icon: '❄', label: 'Cooling', value: 'AquaCore Liquid 2.0' },
        { icon: '🔋', label: 'Battery', value: '8,300mAh · 75W Fast' },
      ],
      intro_bullets: [
        'Compact, ergonomic, and crafted with a premium finish.',
        'Snapdragon 8 Elite Gen 5, RedCore R4, up to 16GB RAM, and 512GB storage.',
        '185Hz OLED display for ultra-smooth visuals.',
        'AquaCore Cooling 2.0, Liquid Metal 3.0, and a large vapor chamber.',
        '8,300mAh battery with up to 75W fast charging.',
        'Dual USB-C ports, rich audio, and precise haptics.',
        'Ready for every day—from gaming to productivity.',
      ],
      whats_new: {
        eyebrow: "What's new with REDMAGIC Astra 2?",
        heading: 'The First Tablet with Liquid Cooling.',
        sub: 'Compact Size. Flagship Power.',
        items: [
          {
            title: 'More Powerful',
            text: 'Powered by the Snapdragon 8 Elite Gen 5 and REDCORE R4, delivering next-level performance for gaming, multitasking, and more.',
          },
          {
            title: 'More Immersive',
            text: 'A 9.06-inch 2.4K OLED display with a blazing-fast 185Hz refresh rate and up to 1,600 nits of brightness delivers incredibly smooth, vivid visuals.',
          },
          {
            title: 'Stay Cooler',
            text: 'The first tablet with visible liquid cooling, featuring Liquid Metal 3.0 and a large vapor chamber for efficient heat dissipation and sustained gaming performance.',
          },
          {
            title: 'Play Longer',
            text: 'An 8,300mAh battery and up to 75W fast charging keep you gaming longer with less downtime.',
          },
          {
            title: 'More Versatile',
            text: 'Dual USB-C ports support audio and up to 75W fast charging, while Bluetooth 6.0 delivers flexible, reliable connectivity.',
          },
        ],
      },
      feature_sections: [
        {
          title: 'Fluid Cooling',
          body: 'Enhanced AquaCore Cooling System 2.0, Liquid Metal 3.0, and a large vapor chamber for advanced heat dissipation.',
          image: '/assets/products/digital-read/redmagic-astra-2/7.webp',
        },
        {
          title: 'Feel the Surge',
          body: '8,300mAh battery with up to 75W fast charging keeps you powered through long reading, creative and gaming sessions.',
          image: '/assets/products/digital-read/redmagic-astra-2/9.webp',
        },
        {
          title: 'Be Entranced',
          body: 'Dual Type-C ports with audio support, immersive sound, and precise haptic feedback.',
          image: '/assets/products/digital-read/redmagic-astra-2/10.webp',
        },
        {
          title: 'Designed Iconic',
          body: 'Premium materials engineered for a next-level look and lasting durability.',
          image: '/assets/products/digital-read/redmagic-astra-2/14.webp',
        },
        {
          title: 'Styled Sleek',
          body: 'Compact, ergonomic, and crafted with a premium finish at just 6.9 mm thin and 363 g.',
          image: '/assets/products/digital-read/redmagic-astra-2/6.webp',
        },
      ],
      specs: [
        { label: 'Model', value: 'Astra 2' },
        { label: 'Release Date', value: '2026, June 30, Available' },
        { label: 'In The Box', value: 'REDMAGIC Astra Gaming Tablet ×1, Type-C Cable ×1, Warranty Card ×1, User Manual ×1, Logo Stickers ×1' },
        { label: 'Dimensions', value: '134.2 x 207.1 x 6.9 mm' },
        { label: 'Weight', value: '363 g' },
        { label: 'Colors', value: 'Eclipse Black, Starfrost Silver' },
        { label: 'Display Type', value: 'Color LTPO OLED Screen (1B Colors)' },
        { label: 'Touch Sampling', value: 'Yes, 2000 Hz Touch Sampling Rate' },
        { label: 'Display Size', value: '9.06 inches, 1504 x 2400 pixels, 165 Hz / 185 Hz OLED' },
        { label: 'RAM', value: '12 GB LPDDR5T' },
        { label: 'Storage', value: '256 GB UFS 4.1' },
        { label: 'Rear Camera', value: '13 MP (Wide Angle), 4K @ 30 fps UHD, 1080p @ 30 fps FHD, LED Flash' },
        { label: 'Front Camera', value: '9 MP f/2.2 (Wide Angle), 1080p @ 30 fps FHD' },
      ],
      in_the_box: {
        image: '/assets/products/digital-read/redmagic-astra-2/11.webp',
        items: [
          'REDMAGIC Astra 2 ×1',
          'Type-C Data Cable ×1',
          'Warranty Card ×1',
          'User Manual ×1',
          'REDMAGIC Logo Stickers ×1',
        ],
        note: '*Charger not included with this tablet purchase.',
      },
      faqs: [
        {
          q: 'How safe and reliable is the REDMAGIC AquaCore Cooling system? Is leakage covered under warranty?',
          a: 'The REDMAGIC AquaCore Cooling system in REDMAGIC Astra 2 is engineered for both safety and durability. It has undergone tens of thousands of drop tests that exceed industry standards to ensure real-world performance and reliability. In extreme cases involving excessive external force, minor leakage from the liquid cooling layer may occur. However, the cooling fluid is non-conductive and used in very small quantities, so it will not cause liquid ingress, short-circuiting, or motherboard corrosion. If leakage is detected, the after-sales service center will perform a professional inspection to determine whether the damage was caused by external factors. Based on the inspection results, the repair may qualify for either free warranty service or paid repair.',
        },
        {
          q: 'Does the Astra 2 support reverse charging?',
          a: 'Yes. Both the short-side and long-side USB-C ports can provide reverse power to compatible devices. Actual output depends on the connected device, cable, and system conditions.',
        },
        {
          q: 'What is the warranty policy for REDMAGIC products?',
          a: 'Warranty period — Main Device / Phone & Tablet: 12 months · Accessories: 6 months.',
        },
      ],
      reviews_list: [
        {
          name: 'Vikram D.',
          city: 'Bengaluru',
          initials: 'VD',
          text: 'The 9.06-inch 185Hz OLED display is ridiculously smooth for reading PDFs, comics and gaming. Compact enough to hold comfortably in one hand.',
        },
        {
          name: 'Sneha R.',
          city: 'Delhi',
          initials: 'SR',
          text: 'Delivery was fast and well packed. The visible AquaCore liquid cooling looks stunning and the tablet stays cool even after hours of heavy use.',
        },
        {
          name: 'Arjun M.',
          city: 'Mumbai',
          initials: 'AM',
          text: 'Battery lasts all day and 75W charging tops it up super fast. Dual USB-C ports make it super versatile for both desk work and travel.',
        },
      ],
    },
  },
  {
    slug: 'digital2',
    title: 'MindOne Pro Card-Sized AI Smartphone',
    category: 'Digital Pad',
    theme: 'digital',
    palette: 'ocean',
    art_variant: 1,
    mrp: 35699,
    price: 999,
    stock: 50,
    pages: 0,
    age_group: 'All ages',
    badge: 'Save 97%',
    featured: 1,
    bestseller: 1,
    rating: 4.9,
    reviews: 182,
    image_url: '/assets/products/digital-read/mindone-pro/ikko-mindone-pro-black1_800x800.webp',
    product_type: 'physical',
    description:
      'Card-sized AI smartphone with 90Hz AMOLED Sapphire Glass display, 50MP 180° rotating Sony camera, 8GB RAM, 256GB storage & Android 15.',
    gallery: [
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-pro-black1_800x800.webp', label: 'MindOne Pro — Black' },
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-pro-white_2_800x800.webp', label: 'MindOne Pro — White' },
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-flip-camera_800x800.webp', label: '50MP Sony 180° Flip Camera' },
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-in-hands_800x800.webp', label: 'Credit Card-Sized Portability' },
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-pro-black2_800x800.webp', label: 'Sleek Black Back Finish' },
      { src: '/assets/products/digital-read/mindone-pro/ikko-mindone-pro-white_back-1_800x800.webp', label: 'Sleek White Back Finish' },
    ],
    details: {
      brand: 'iKKO',
      model: 'MindOne Pro',
      subtitle: 'Ultra-Compact Card-Sized AI Smartphone · Android 15 + iKKO AI OS',
      shipping_note: 'Express Delivery · Free Shipping (5–7 Days) · 7-Day Returns · 1-Year Warranty',
      highlights: [
        { icon: '▤', label: 'Display', value: '90Hz AMOLED Sapphire Glass' },
        { icon: '◎', label: 'Camera', value: '50MP Sony 180° Flip OIS' },
        { icon: '⚡', label: 'Memory', value: '8GB RAM · 256GB Storage' },
        { icon: '🛡', label: 'Warranty', value: '1-Year Manufacturer' },
      ],
      intro_paragraph:
        'This pocket-sized powerhouse packs a punch with its brilliant AMOLED display and a clever 180° rotating 50MP Sony camera. Navigating your world is a breeze thanks to the seamless blend of Android 15 and the specialized iKKO AI OS. Stay connected anywhere with built-in global internet that keeps your favorite AI tools at your fingertips. It’s the tiny tech companion that proves great things really do come in small, card-sized packages.',
      intro_bullets: [
        'Processor: MediaTek MT8781 — Octa-core CPU (2× Cortex-A76 @ 2.2GHz + 6× Cortex-A55 @ 2.0GHz)',
        'Memory: 8GB RAM, 256GB internal storage',
        'Operating System: Android 15 + iKKO AI OS',
        'Display: AMOLED, 1240 × 1080 resolution, 90Hz refresh rate, 16.7 million colors, DC Dimming, Sapphire Glass (9H hardness) on Pro model',
        'Camera: 50MP Sony sensor (1/1.56"), f/1.88 aperture, OIS, LED flash, H.265 video, 1440p @ 30fps, supports 180° flip angle',
      ],
      feature_sections: [
        {
          title: "Yes, it's that compact — Only 8.9mm thin.",
          body: "Only 8.9mm thin. Just 86×72mm. AMOLED display — protected by Sapphire Glass. We know many of you miss smaller phones, but still want something smart, stylish, and capable. That's why we set out to create one that's both ultra-portable and modern.",
          image: '/assets/products/digital-read/mindone-pro/ikko1.webp',
        },
        {
          title: 'Sapphire Glass Display',
          body: "MindOne (Pro Model) features a full Sapphire Glass screen (9H hardness), tougher than regular tempered glass. We've thickened the glass and added precision curved edges to make it even more resistant to cracks and drops. It won't scratch. It won't crack easily. That means no screen protectors, no worries!",
          image: '/assets/products/digital-read/mindone-pro/ikko_2.webp',
        },
        {
          title: 'How Small is MindOne?',
          body: 'MindOne never weighs you down. It’s perfect as a second phone or your go-to everyday device: smart, light, and essential.',
          image: '/assets/products/digital-read/mindone-pro/ikko_3.webp',
        },
        {
          title: 'Sony 50MP Flip Camera',
          body: "MindOne packs a 50MP Sony 1/1.56” sensor with custom OIS and a bright f/1.88 aperture, specs you'd normally see on a rear camera. But this one flips.",
          bullets: [
            'Up for selfies',
            'Down for shots',
            'Locks at any angle',
            'Protected by scratch-resistant Sapphire Glass for long-term durability',
          ],
          image: '/assets/products/digital-read/mindone-pro/ikko_4.webp',
        },
        {
          title: 'Android 15 + iKKO AI OS',
          body: 'We support at least 3 major Android upgrades and 5 years of security patches, so your device stays secure and up to date for the long haul. Built-in Global Internet keeps your favorite AI tools ready wherever you go.',
          image: '/assets/products/digital-read/mindone-pro/ikko_11.webp',
        },
        {
          title: 'Built-in Global Internet & AI Tools',
          body: 'Seamless everyday companion crafted from glass and metal alloy with deep AI tool integration right inside iKKO AI OS.',
          image: '/assets/products/digital-read/mindone-pro/ikko_22.webp',
        },
      ],
      specs: [
        { label: 'Device Type', value: 'Card-Sized AI Smartphone' },
        { label: 'Processor', value: 'MediaTek MT8781 Octa-core CPU (2× Cortex-A76 @ 2.2GHz + 6× Cortex-A55 @ 2.0GHz)' },
        { label: 'Memory & Storage', value: '8GB RAM, 256GB Internal Storage' },
        { label: 'Operating System', value: 'Android 15 + iKKO AI OS' },
        { label: 'Display', value: 'AMOLED, 1240 × 1080, 90Hz, 16.7M colors, DC Dimming, Sapphire Glass (9H hardness)' },
        { label: 'Camera', value: '50MP Sony sensor (1/1.56"), f/1.88, OIS, LED flash, 1440p @ 30fps, 180° rotating flip angle' },
        { label: 'Form Factor', value: 'Card-Sized Compact Design' },
        { label: 'Material', value: 'Glass and Metal Alloy' },
        { label: 'Dimensions', value: '86 × 72 × 8.9 mm (3.4 × 2.1 × 0.4 inches, Credit Card-Sized)' },
        { label: 'Connectivity', value: 'Built-in Global Internet + AI Tools' },
        { label: 'Special Feature', value: 'AI tool integration' },
        { label: 'Software Support', value: 'At least 3 major Android upgrades and 5 years of security patches' },
        { label: 'Warranty', value: '1-year manufacturer warranty' },
      ],
      faqs: [
        {
          q: 'How durable is the MindOne Pro display?',
          a: 'MindOne Pro uses a full Sapphire Glass display rated at 9H hardness with thickened glass and precision curved edges, making it far more resistant to scratches and drops than standard tempered glass.',
        },
        {
          q: 'How does the 180° rotating Sony 50MP camera work?',
          a: 'The 50MP Sony 1/1.56" OIS camera flips smoothly up for selfies, down for standard shots, and locks securely at any angle — all protected by scratch-resistant Sapphire Glass.',
        },
        {
          q: 'What software updates and warranty are included?',
          a: 'MindOne Pro ships with Android 15 + iKKO AI OS, backed by at least 3 major Android upgrades, 5 years of security patches, and a 1-year manufacturer warranty.',
        },
      ],
      reviews_list: [
        {
          name: 'Karan V.',
          city: 'Pune',
          initials: 'KV',
          text: 'Honestly amazed by how compact yet capable MindOne Pro is. Fits in my coin pocket, the Sapphire Glass screen feels rock solid, and Android 15 runs super smooth.',
        },
        {
          name: 'Neha G.',
          city: 'Hyderabad',
          initials: 'NG',
          text: 'The 50MP flip Sony camera takes super sharp selfies and locks at any angle for hands-free photos. Love the minimalist card-sized form factor.',
        },
        {
          name: 'Siddharth P.',
          city: 'Jaipur',
          initials: 'SP',
          text: 'Delivered safely within 5 days. 256GB storage and 8GB RAM in a credit-card sized body with AI OS is an unbeatable secondary phone.',
        },
      ],
    },
  },
];

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function upsertPhysicalSeedProducts() {
  const now = nowIso();
  const findBySlug = db.prepare('SELECT id FROM products WHERE slug = ?');
  const insertStmt = db.prepare(`
    INSERT INTO products
      (slug, title, category, theme, palette, art_variant, mrp, price, stock, pages, age_group,
       description, badge, featured, bestseller, rating, reviews, image_url, product_type,
       gallery_json, details_json, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  const updateStmt = db.prepare(`
    UPDATE products
    SET title = ?, category = ?, theme = ?, palette = ?, art_variant = ?, mrp = ?, price = ?,
        pages = ?, age_group = ?, description = ?, badge = ?, featured = ?, bestseller = ?,
        rating = ?, reviews = ?, image_url = ?, product_type = ?, gallery_json = ?, details_json = ?,
        updated_at = ?
    WHERE id = ?
  `);

  for (const item of PHYSICAL_PRODUCT_SEED) {
    const galleryJson = JSON.stringify(item.gallery || []);
    const detailsJson = JSON.stringify(item.details || {});
    const existing = findBySlug.get(item.slug);
    if (!existing) {
      insertStmt.run(
        item.slug,
        item.title,
        item.category,
        item.theme,
        item.palette,
        item.art_variant,
        item.mrp,
        item.price,
        item.stock,
        item.pages,
        item.age_group,
        item.description,
        item.badge,
        item.featured,
        item.bestseller,
        item.rating,
        item.reviews,
        item.image_url,
        item.product_type,
        galleryJson,
        detailsJson,
        now,
        now
      );
    } else {
      updateStmt.run(
        item.title,
        item.category,
        item.theme,
        item.palette,
        item.art_variant,
        item.mrp,
        item.price,
        item.pages,
        item.age_group,
        item.description,
        item.badge,
        item.featured,
        item.bestseller,
        item.rating,
        item.reviews,
        item.image_url,
        item.product_type,
        galleryJson,
        detailsJson,
        now,
        existing.id
      );
    }
  }
}

function seed() {
  const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  if (productCount > 0) return false;

  const insertCategory = db.prepare(
    'INSERT INTO categories (name, slug, description, theme, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  CATEGORY_SEED.forEach((cat, i) => insertCategory.run(cat.name, cat.slug, cat.description, cat.theme, i));

  const insertProduct = db.prepare(PRODUCT_INSERT_SQL);
  PRODUCT_SEED.forEach((item, index) => insertSeedProduct(insertProduct, item, index));
  upsertPhysicalSeedProducts();

  const insertCoupon = db.prepare(
    'INSERT INTO coupons (code, type, value, min_order, max_discount, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
  );
  insertCoupon.run('ART10', 'percent', 10, 499, 300, nowIso());
  insertCoupon.run('WELCOME50', 'fixed', 50, 299, 50, nowIso());
  insertCoupon.run('FESTIVE15', 'percent', 15, 799, 400, nowIso());

  return true;
}

// Idempotent top-up for databases created before new collections existed.
// Adds any missing columns/categories/products and normalises digital ebooks to 25 pages.
function migrate() {
  ensureColumn('products', 'product_type', "TEXT NOT NULL DEFAULT 'digital'");
  ensureColumn('products', 'gallery_json', "TEXT DEFAULT ''");
  ensureColumn('products', 'details_json', "TEXT DEFAULT ''");

  db.prepare("DELETE FROM categories WHERE slug = 'digital-read'").run();
  const insertCategory = db.prepare(
    'INSERT OR IGNORE INTO categories (name, slug, description, theme, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  CATEGORY_SEED.forEach((cat, i) => insertCategory.run(cat.name, cat.slug, cat.description, cat.theme, i));

  // Migrate legacy physical product slugs to digital1 / digital2 cleanly
  const slugMigrations = [
    ['redmagic-astra-2-tablet', 'digital1'],
    ['mindone-pro-card-sized-ai-smartphone', 'digital2'],
  ];
  for (const [oldSlug, newSlug] of slugMigrations) {
    const oldRow = db.prepare('SELECT id FROM products WHERE slug = ?').get(oldSlug);
    if (oldRow) {
      const targetExists = db.prepare('SELECT id FROM products WHERE slug = ?').get(newSlug);
      if (targetExists) {
        db.prepare('DELETE FROM products WHERE id = ?').run(oldRow.id);
      } else {
        db.prepare('UPDATE products SET slug = ? WHERE id = ?').run(newSlug, oldRow.id);
      }
    }
  }

  const insertProduct = db.prepare(PRODUCT_INSERT_SQL.replace('INSERT INTO', 'INSERT OR IGNORE INTO'));
  PRODUCT_SEED.forEach((item, index) => insertSeedProduct(insertProduct, item, index));
  upsertPhysicalSeedProducts();

  db.prepare("UPDATE products SET pages = 25 WHERE (product_type IS NULL OR product_type = 'digital') AND pages != 25").run();

  // Enforce clean privacy-first contact settings & disable COD fee
  const cleanSettings = {
    legal_name: '',
    phone: '',
    whatsapp: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    map_embed: '',
    cod_fee: '0',
    email: 'support@artsbook.store',
    about_short: 'ArtsBook is a curated online store offering instant-download printable colouring ebooks and Digital Pad devices.',
  };
  const upsertSetting = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [k, v] of Object.entries(cleanSettings)) upsertSetting.run(k, v);
}

const DEFAULT_SETTINGS = {
  store_name: 'Arts Book',
  trade_name: 'ArtsBook',
  legal_name: '',
  tagline: 'Colour. Create. Calm.',
  announcement: 'Instant Digital Download · High-Res A4 PDF · Free Shipping on Digital Pad',
  phone: '',
  email: 'support@artsbook.store',
  whatsapp: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  support_hours: 'Mon–Sat, 10:00 AM – 6:00 PM IST',
  instagram: 'https://instagram.com/',
  facebook: 'https://facebook.com/',
  youtube: 'https://youtube.com/',
  map_embed: '',
  gstin: '',
  shipping_fee: '0',
  free_shipping_threshold: '0',
  cod_fee: '0',
  returns_days: '7',
  order_prefix: 'AB',
  about_short: 'ArtsBook is a curated online store offering instant-download printable colouring ebooks and Digital Pad devices.',
};

function seedSettings() {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insert.run(key, value);
}

let seeded = false;
if (!dbInitError) {
  try {
    seeded = seed();
    migrate();
    seedSettings();
  } catch (err) {
    dbInitError = dbInitError || err;
  }
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const row of rows) out[row.key] = row.value;
  return out;
}

function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(String(key), String(value == null ? '' : value));
}

function productArt(product) {
  return product.image_url || `/art/${product.id}/cover.svg`;
}

function safeParseJson(str, fallback) {
  if (!str) return fallback;
  try {
    const parsed = JSON.parse(str);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function normalizeProduct(row) {
  if (!row) return null;
  const mrp = Number(row.mrp) || 0;
  const price = Number(row.price) || 0;
  const productType = row.product_type === 'physical' ? 'physical' : 'digital';
  const gallery = safeParseJson(row.gallery_json, []);
  const details = safeParseJson(row.details_json, null);
  return {
    ...row,
    mrp,
    price,
    stock: Number(row.stock) || 0,
    pages: Number(row.pages) || 0,
    featured: Number(row.featured) || 0,
    bestseller: Number(row.bestseller) || 0,
    rating: Number(row.rating) || 0,
    reviews: Number(row.reviews) || 0,
    art_variant: Number(row.art_variant) || 0,
    active: Number(row.active) || 0,
    product_type: productType,
    is_physical: productType === 'physical',
    gallery: Array.isArray(gallery) ? gallery : [],
    details: details && typeof details === 'object' ? details : null,
    discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
    save: Math.max(0, mrp - price),
    cover: productArt(row),
  };
}

function getPublicSettings() {
  const s = getSettings();
  return {
    store_name: s.store_name,
    trade_name: s.trade_name || s.store_name,
    legal_name: s.legal_name || '',
    tagline: s.tagline,
    announcement: s.announcement,
    phone: s.phone,
    email: s.email,
    whatsapp: s.whatsapp,
    address: s.address,
    city: s.city,
    state: s.state,
    pincode: s.pincode,
    country: s.country,
    support_hours: s.support_hours,
    instagram: s.instagram,
    facebook: s.facebook,
    youtube: s.youtube,
    map_embed: s.map_embed,
    shipping_fee: Number(s.shipping_fee) || 0,
    free_shipping_threshold: Number(s.free_shipping_threshold) || 0,
    cod_fee: Number(s.cod_fee) || 0,
    returns_days: Number(s.returns_days) || 7,
    about_short: s.about_short,
  };
}

module.exports = {
  db,
  seed,
  migrate,
  seeded,
  getSettings,
  setSetting,
  getPublicSettings,
  normalizeProduct,
  productArt,
  DATA_DIR,
  DB_PATH,
  DEFAULT_SETTINGS,
  CATEGORY_SEED,
  PRODUCT_SEED,
  dbInitError,
  IS_VERCEL,
};
