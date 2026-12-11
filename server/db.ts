import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DEFAULT_CATEGORIES = [
  'Home & Living',
  'Tech & Desk',
  'Books & Audio',
  'Apparel',
  'Experiences',
  'Stocking Stuffers',
];

function resolveDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'data');
}

export function initDatabase(): DatabaseSync {
  const dataDir = resolveDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'wishlist.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      pin_hash TEXT NOT NULL,
      spoiler_shield INTEGER NOT NULL DEFAULT 1,
      wishlist_private INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, name)
    );

    CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER,
      currency TEXT NOT NULL DEFAULT 'USD',
      store_name TEXT NOT NULL DEFAULT '',
      store_url TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 2,
      claimed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      claimed_by_name TEXT NOT NULL DEFAULT '',
      claim_note TEXT NOT NULL DEFAULT '',
      claim_token_hash TEXT NOT NULL DEFAULT '',
      claimed_at TEXT,
      purchased INTEGER NOT NULL DEFAULT 0,
      wrapped INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_items_user_id ON wishlist_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_items_claimer ON wishlist_items(claimed_by_user_id);
  `);

  seedInitialShowcase(db);
  return db;
}

export function createDefaultCategoriesForUser(db: DatabaseSync, userId: string): Map<string, string> {
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (id, user_id, name, sort_order) VALUES (?, ?, ?, ?)'
  );
  const map = new Map<string, string>();
  DEFAULT_CATEGORIES.forEach((name, idx) => {
    const id = crypto.randomUUID();
    insertCat.run(id, userId, name, idx);
    map.set(name, id);
  });
  return map;
}

function seedInitialShowcase(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) as total FROM users').get() as { total: number };
  if (countRow.total > 0) return;

  const now = new Date().toISOString();

  const insertUser = db.prepare(`
    INSERT INTO users (id, username, display_name, bio, pin_hash, spoiler_shield, wishlist_private, is_demo, created_at)
    VALUES (?, ?, ?, ?, 'DEMO_LOCKED', 1, 0, 1, ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO wishlist_items (
      id, user_id, category_id, title, description, price_cents, currency,
      store_name, store_url, image_url, priority,
      claimed_by_user_id, claimed_by_name, claim_note, claim_token_hash, claimed_at,
      purchased, wrapped, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?, NULL, ?, '', '', ?, 0, 0, ?, ?)
  `);

  // Profile 1: Clara
  const claraId = crypto.randomUUID();
  insertUser.run(
    claraId,
    'clara',
    'Clara Lindqvist',
    'Knitwear size M · Shoe US 8 · Loves morning pour-over coffee, architectural books, and warm wool textures.',
    now
  );
  const claraCats = createDefaultCategoriesForUser(db, claraId);

  insertItem.run(
    crypto.randomUUID(),
    claraId,
    claraCats.get('Home & Living') ?? null,
    'Stagg EKG Electric Pour-Over Kettle',
    'Matte black with the smoked walnut handle and lid pull. Variable temperature control for daily V60 brewing.',
    19500,
    'Fellow',
    'https://fellowproducts.com',
    '/src/assets/images/gift_pour_over_kettle_1797001341657.jpg',
    3,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    claraId,
    claraCats.get('Home & Living') ?? null,
    'Herringbone Merino Wool Throw',
    'Slate grey and natural oat weave, 130 × 180 cm. Looking for a warm sofa blanket for winter reading.',
    14500,
    'Klippan Yllefabrik',
    'https://klippanyllefabrik.se',
    '/src/assets/images/gift_wool_throw_1797001364168.jpg',
    3,
    'Aunt Ingrid',
    now,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    claraId,
    claraCats.get('Books & Audio') ?? null,
    'The Architecture of Happiness — Hardcover',
    'Alain de Botton hardcover edition. Secondhand copy in good condition is equally welcome.',
    2800,
    'Bookshop.org',
    'https://bookshop.org',
    '',
    2,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    claraId,
    claraCats.get('Stocking Stuffers') ?? null,
    'Hinoki & Cedar Beeswax Taper Candles (Set of 6)',
    'Unscented or subtle cedar dipped tapers in cream or deep spruce green for the dining table.',
    2400,
    'Nordic Nest',
    'https://nordicnest.com',
    '',
    1,
    '',
    null,
    now,
    now
  );

  // Profile 2: Marcus
  const marcusId = crypto.randomUUID();
  insertUser.run(
    marcusId,
    'marcus',
    'Marcus Holloway',
    'Shirt size L · Always tinkering with home servers, desk ergonomics, and weekend vinyl listening.',
    now
  );
  const marcusCats = createDefaultCategoriesForUser(db, marcusId);

  insertItem.run(
    crypto.randomUUID(),
    marcusId,
    marcusCats.get('Tech & Desk') ?? null,
    '65% Anodized Aluminum Mechanical Keyboard',
    'Silver aluminum chassis with tactile quiet switches and clean botanical green accent keycaps. Wireless Bluetooth + USB-C.',
    16900,
    'Keychron',
    'https://keychron.com',
    '/src/assets/images/gift_mechanical_keyboard_1797001344157.jpg',
    3,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    marcusId,
    marcusCats.get('Books & Audio') ?? null,
    'Walnut Belt-Drive Turntable',
    'Natural walnut plinth with brushed aluminum platter and built-in switchable phono preamp.',
    34900,
    'Turntable Lab',
    'https://turntablelab.com',
    '/src/assets/images/gift_vinyl_turntable_1797001345109.jpg',
    2,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    marcusId,
    marcusCats.get('Stocking Stuffers') ?? null,
    'Precision Driver Bit Kit (64-Piece)',
    'Magnetic aluminum case with Torx and hex micro bits for server and electronics builds.',
    3999,
    'iFixit',
    'https://ifixit.com',
    '',
    2,
    'Mom & Dad',
    now,
    now,
    now
  );

  // Profile 3: Elena
  const elenaId = crypto.randomUUID();
  insertUser.run(
    elenaId,
    'elena',
    'Elena Vance',
    'Size S · Avid baker, trail runner, and collector of ceramic mugs and sourdough tools.',
    now
  );
  const elenaCats = createDefaultCategoriesForUser(db, elenaId);

  insertItem.run(
    crypto.randomUUID(),
    elenaId,
    elenaCats.get('Home & Living') ?? null,
    'Enameled Cast Iron Dutch Oven (5.5 qt)',
    'Deep forest green or oyster grey finish. Mainly for baking crusty country boules and winter stews.',
    22000,
    'Williams Sonoma',
    'https://williams-sonoma.com',
    '',
    3,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    elenaId,
    elenaCats.get('Experiences') ?? null,
    'Artisan Pottery Wheel Workshop Voucher',
    'A Saturday afternoon introductory wheel-throwing class for two at the local ceramic studio.',
    9500,
    'Local Clay Studio',
    '',
    '',
    2,
    '',
    null,
    now,
    now
  );

  insertItem.run(
    crypto.randomUUID(),
    elenaId,
    elenaCats.get('Apparel') ?? null,
    'Merino Wool Thermal Running Gloves',
    'Size Small in charcoal black with touchscreen fingertips for frosty morning runs.',
    3600,
    'REI',
    'https://rei.com',
    '',
    1,
    '',
    null,
    now,
    now
  );
}
