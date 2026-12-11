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
      is_admin INTEGER NOT NULL DEFAULT 0,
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
      currency TEXT NOT NULL DEFAULT 'GBP',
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

  runMigrations(db);
  return db;
}

function runMigrations(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const hasIsAdmin = columns.some((c) => c.name === 'is_admin');
  if (!hasIsAdmin) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;');
  }

  // Remove any legacy demo accounts from prior versions so installs start clean
  db.exec('DELETE FROM users WHERE is_demo = 1;');

  // Ensure all item currencies default to GBP
  db.exec("UPDATE wishlist_items SET currency = 'GBP' WHERE currency != 'GBP';");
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
