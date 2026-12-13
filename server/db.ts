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
  'Small Treats',
];

export function resolveDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'data');
}

export function getDatabasePath(): string {
  return path.join(resolveDataDir(), 'wishlist.db');
}

function migrateLegacyDatabaseFilename(dataDir: string, targetDbPath: string): void {
  const legacyDbPath = path.join(dataDir, 'hearthlist.db');
  if (!fs.existsSync(targetDbPath) && fs.existsSync(legacyDbPath)) {
    fs.renameSync(legacyDbPath, targetDbPath);
    for (const suffix of ['-wal', '-shm']) {
      const legacySidecar = `${legacyDbPath}${suffix}`;
      const targetSidecar = `${targetDbPath}${suffix}`;
      if (fs.existsSync(legacySidecar) && !fs.existsSync(targetSidecar)) {
        fs.renameSync(legacySidecar, targetSidecar);
      }
    }
    console.log(`Migrated existing database from ${legacyDbPath} to ${targetDbPath}`);
  }
}

export function initDatabase(): DatabaseSync {
  const dataDir = resolveDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = getDatabasePath();
  migrateLegacyDatabaseFilename(dataDir, dbPath);

  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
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
  const userCountRow = db.prepare('SELECT COUNT(*) as total FROM users').get() as { total: number };
  console.log(`Database ready at ${dbPath} (${userCountRow.total} account(s))`);
  return db;
}

function runMigrations(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const hasIsAdmin = columns.some((c) => c.name === 'is_admin');
  if (!hasIsAdmin) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;');
  }

  // Remove any legacy demo accounts from prior versions so installs stay clean
  db.exec('DELETE FROM users WHERE is_demo = 1;');

  // If upgrading an existing install with real accounts created before admin roles existed,
  // automatically promote the earliest real account so existing data is never hidden behind setup.
  const counts = db
    .prepare(
      'SELECT COUNT(*) as total, SUM(CASE WHEN is_admin = 1 THEN 1 ELSE 0 END) as admins FROM users'
    )
    .get() as { total: number; admins: number | null };

  if (Number(counts.total) > 0 && Number(counts.admins ?? 0) === 0) {
    const firstUser = db
      .prepare('SELECT id, username FROM users ORDER BY created_at ASC LIMIT 1')
      .get() as { id: string; username: string } | undefined;
    if (firstUser) {
      db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(firstUser.id);
      console.log(`Promoted existing account @${firstUser.username} to admin during migration`);
    }
  }

  // Ensure all item currencies default to GBP
  db.exec("UPDATE wishlist_items SET currency = 'GBP' WHERE currency != 'GBP';");
}

export function checkpointDatabase(db: DatabaseSync): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch (err) {
    console.error('SQLite WAL checkpoint failed:', err);
  }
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
