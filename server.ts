import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  checkpointDatabase,
  createDefaultCategoriesForUser,
  getDatabasePath,
  initDatabase,
  resolveDataDir,
} from './server/db.ts';
import {
  SlidingWindowRateLimiter,
  clampText,
  generateOpaqueToken,
  hashPin,
  hashToken,
  normalizeUsername,
  sanitizeUrl,
  validatePin,
  verifyPin,
} from './server/security.ts';

interface AuthContext {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  spoilerShield: boolean;
  wishlistPrivate: boolean;
  isAdmin: boolean;
  createdAt: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthContext;
  authTokenHash?: string;
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const pinRateLimiter = new SlidingWindowRateLimiter(10, 15 * 60 * 1000);
const db = initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

function hasAnyAdmin(): boolean {
  const row = db
    .prepare('SELECT COUNT(*) as total FROM users WHERE is_admin = 1')
    .get() as { total: number };
  return Number(row.total) > 0;
}

// Optional Bearer auth resolver
app.use((req: AuthedRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length > 128) {
    next();
    return;
  }
  const tokenHash = hashToken(rawToken);
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.bio, u.spoiler_shield, u.wishlist_private, u.is_admin, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, nowIso) as
    | {
        id: string;
        username: string;
        display_name: string;
        bio: string;
        spoiler_shield: number;
        wishlist_private: number;
        is_admin: number;
        created_at: string;
      }
    | undefined;

  if (row) {
    req.authUser = {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      bio: row.bio,
      spoilerShield: row.spoiler_shield === 1,
      wishlistPrivate: row.wishlist_private === 1,
      isAdmin: row.is_admin === 1,
      createdAt: row.created_at,
    };
    req.authTokenHash = tokenHash;
  }
  next();
});

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Please sign in with your PIN to continue.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Please sign in with your PIN to continue.' });
    return;
  }
  if (!req.authUser.isAdmin) {
    res.status(403).json({ error: 'Admin access is required for this action.' });
    return;
  }
  next();
}

function issueSession(userId: string): string {
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return token;
}

// Health check for unRAID / Docker
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// --- FIRST-RUN ADMIN SETUP ROUTES ---

app.get('/api/setup/status', (_req, res) => {
  res.json({ needsAdminSetup: !hasAnyAdmin() });
});

function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
}

app.post('/api/setup/admin', (req: AuthedRequest, res: Response) => {
  const displayName = clampText(req.body?.displayName, 60);
  const username =
    normalizeUsername(req.body?.username) || normalizeUsername(slugFromName(displayName));
  const pin = validatePin(req.body?.pin);
  const bio = clampText(req.body?.bio, 260);

  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Enter your first name (at least 2 letters).' });
    return;
  }
  if (!username) {
    res.status(400).json({
      error: 'Name must include at least 2 letters or numbers.',
    });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: 'PIN must be 4 to 8 numbers.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const pinHash = hashPin(pin);

  // Atomic one-time claim transaction so concurrent requests cannot create two bootstrap admins
  db.exec('BEGIN IMMEDIATE');
  try {
    const adminCount = db
      .prepare('SELECT COUNT(*) as total FROM users WHERE is_admin = 1')
      .get() as { total: number };
    if (Number(adminCount.total) > 0) {
      db.exec('ROLLBACK');
      res.status(403).json({ error: 'Admin setup has already been completed.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    db.prepare(
      `INSERT INTO users (id, username, display_name, bio, pin_hash, spoiler_shield, wishlist_private, is_admin, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, 1, 0, 1, 0, ?)`
    ).run(id, username, displayName, bio, pinHash, now);

    createDefaultCategoriesForUser(db, id);
    const token = issueSession(id);
    db.exec('COMMIT');

    res.status(201).json({
      token,
      user: {
        id,
        username,
        displayName,
        bio,
        spoilerShield: true,
        wishlistPrivate: false,
        isAdmin: true,
        createdAt: now,
      },
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
});

// --- AUTH ROUTES ---

app.post('/api/auth/register', (req: AuthedRequest, res: Response) => {
  if (!hasAnyAdmin()) {
    res.status(403).json({ error: 'Initial admin setup must be completed first.' });
    return;
  }

  const displayName = clampText(req.body?.displayName, 60);
  const username =
    normalizeUsername(req.body?.username) || normalizeUsername(slugFromName(displayName));
  const pin = validatePin(req.body?.pin);
  const bio = clampText(req.body?.bio, 260);

  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Enter your first name (at least 2 letters).' });
    return;
  }
  if (!username) {
    res.status(400).json({
      error: 'Name must include at least 2 letters or numbers.',
    });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: 'PIN must be 4 to 8 numbers.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(display_name) = LOWER(?)')
    .get(username, displayName);
  if (existing) {
    res.status(409).json({
      error: "There's already a list with that name — try adding a last initial (e.g. Sarah M).",
    });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const pinHash = hashPin(pin);

  db.prepare(
    `INSERT INTO users (id, username, display_name, bio, pin_hash, spoiler_shield, wishlist_private, is_admin, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0, ?)`
  ).run(id, username, displayName, bio, pinHash, now);

  createDefaultCategoriesForUser(db, id);
  const token = issueSession(id);

  res.status(201).json({
    token,
    user: {
      id,
      username,
      displayName,
      bio,
      spoilerShield: true,
      wishlistPrivate: false,
      isAdmin: false,
      createdAt: now,
    },
  });
});

app.post('/api/auth/login', (req: AuthedRequest, res: Response) => {
  const rawIdentifier = clampText(req.body?.name ?? req.body?.username, 60);
  const slugIdentifier =
    normalizeUsername(rawIdentifier) || normalizeUsername(slugFromName(rawIdentifier));
  const pin = validatePin(req.body?.pin);
  if (!rawIdentifier || rawIdentifier.length < 2 || !pin) {
    res.status(400).json({ error: 'Enter your name and 4–8 digit PIN.' });
    return;
  }

  const rateKey = `${req.ip ?? 'unknown'}:${slugIdentifier || rawIdentifier.toLowerCase()}`;
  const limit = pinRateLimiter.check(rateKey);
  if (!limit.allowed) {
    res.status(429).json({
      error: `Too many PIN attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
    });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, username, display_name, bio, pin_hash, spoiler_shield, wishlist_private, is_admin, created_at
       FROM users
       WHERE LOWER(username) = LOWER(?) OR LOWER(display_name) = LOWER(?)
       LIMIT 1`
    )
    .get(slugIdentifier || rawIdentifier, rawIdentifier) as
    | {
        id: string;
        username: string;
        display_name: string;
        bio: string;
        pin_hash: string;
        spoiler_shield: number;
        wishlist_private: number;
        is_admin: number;
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPin(pin, row.pin_hash)) {
    pinRateLimiter.recordFailure(rateKey);
    res.status(401).json({ error: 'Name or PIN did not match. Double-check and try again.' });
    return;
  }

  pinRateLimiter.reset(rateKey);
  const token = issueSession(row.id);

  res.json({
    token,
    user: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      bio: row.bio,
      spoilerShield: row.spoiler_shield === 1,
      wishlistPrivate: row.wishlist_private === 1,
      isAdmin: row.is_admin === 1,
      createdAt: row.created_at,
    },
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.authTokenHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.authTokenHash);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.authUser });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const displayName =
    req.body?.displayName !== undefined ? clampText(req.body.displayName, 60) : user.displayName;
  const bio = req.body?.bio !== undefined ? clampText(req.body.bio, 260) : user.bio;
  const spoilerShield =
    typeof req.body?.spoilerShield === 'boolean' ? req.body.spoilerShield : user.spoilerShield;
  const wishlistPrivate =
    typeof req.body?.wishlistPrivate === 'boolean'
      ? req.body.wishlistPrivate
      : user.wishlistPrivate;

  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET display_name = ?, bio = ?, spoiler_shield = ?, wishlist_private = ?
     WHERE id = ?`
  ).run(displayName, bio, spoilerShield ? 1 : 0, wishlistPrivate ? 1 : 0, user.id);

  res.json({
    user: {
      ...user,
      displayName,
      bio,
      spoilerShield,
      wishlistPrivate,
    },
  });
});

app.patch('/api/auth/pin', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const currentPin = validatePin(req.body?.currentPin);
  const newPin = validatePin(req.body?.newPin);

  if (!currentPin || !newPin) {
    res.status(400).json({ error: 'Both current and new PINs must be 4 to 8 digits.' });
    return;
  }

  const row = db.prepare('SELECT pin_hash FROM users WHERE id = ?').get(user.id) as
    | { pin_hash: string }
    | undefined;

  if (!row || !verifyPin(currentPin, row.pin_hash)) {
    res.status(401).json({ error: 'Current PIN is incorrect.' });
    return;
  }

  const nextHash = hashPin(newPin);
  db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(nextHash, user.id);
  if (req.authTokenHash) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
      user.id,
      req.authTokenHash
    );
  }

  res.json({ ok: true });
});

// --- ADMIN ACCOUNT MANAGEMENT ROUTES ---

app.get('/api/admin/users', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT
        u.id,
        u.username,
        u.display_name,
        u.bio,
        u.spoiler_shield,
        u.wishlist_private,
        u.is_admin,
        u.created_at,
        (SELECT COUNT(*) FROM wishlist_items i WHERE i.user_id = u.id) as item_count,
        (SELECT COUNT(*) FROM wishlist_items i WHERE i.user_id = u.id AND i.claimed_at IS NOT NULL) as claimed_count,
        (SELECT COUNT(*) FROM wishlist_items i WHERE i.claimed_by_user_id = u.id) as claims_made_count
       FROM users u
       ORDER BY u.is_admin DESC, u.created_at ASC`
    )
    .all() as Array<{
    id: string;
    username: string;
    display_name: string;
    bio: string;
    spoiler_shield: number;
    wishlist_private: number;
    is_admin: number;
    created_at: string;
    item_count: number;
    claimed_count: number;
    claims_made_count: number;
  }>;

  const users = rows.map((row) => {
    const itemCount = Number(row.item_count ?? 0);
    const claimedCount = Number(row.claimed_count ?? 0);
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      bio: row.bio,
      spoilerShield: row.spoiler_shield === 1,
      wishlistPrivate: row.wishlist_private === 1,
      isAdmin: row.is_admin === 1,
      itemCount,
      availableCount: Math.max(0, itemCount - claimedCount),
      claimedCount,
      claimsMadeCount: Number(row.claims_made_count ?? 0),
      createdAt: row.created_at,
    };
  });

  res.json({ users });
});

app.post('/api/admin/users', requireAdmin, (req: AuthedRequest, res: Response) => {
  const displayName = clampText(req.body?.displayName, 60);
  const username = normalizeUsername(req.body?.username);
  const pin = validatePin(req.body?.pin);
  const bio = clampText(req.body?.bio, 260);
  const isAdmin = req.body?.isAdmin === true;

  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }
  if (!username) {
    res.status(400).json({
      error: 'Username must be 2–30 characters using lowercase letters, numbers, hyphens, or underscores.',
    });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: 'PIN must be 4 to 8 digits.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    res.status(409).json({ error: 'That username is already taken.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const pinHash = hashPin(pin);

  db.prepare(
    `INSERT INTO users (id, username, display_name, bio, pin_hash, spoiler_shield, wishlist_private, is_admin, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?, 0, ?)`
  ).run(id, username, displayName, bio, pinHash, isAdmin ? 1 : 0, now);

  createDefaultCategoriesForUser(db, id);

  res.status(201).json({
    user: {
      id,
      username,
      displayName,
      bio,
      spoilerShield: true,
      wishlistPrivate: false,
      isAdmin,
      createdAt: now,
    },
  });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const target = db
    .prepare(
      `SELECT id, username, display_name, bio, spoiler_shield, wishlist_private, is_admin
       FROM users WHERE id = ?`
    )
    .get(req.params.id) as
    | {
        id: string;
        username: string;
        display_name: string;
        bio: string;
        spoiler_shield: number;
        wishlist_private: number;
        is_admin: number;
      }
    | undefined;

  if (!target) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const displayName =
    req.body?.displayName !== undefined
      ? clampText(req.body.displayName, 60)
      : target.display_name;
  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }

  let username = target.username;
  if (req.body?.username !== undefined) {
    const normalized = normalizeUsername(req.body.username);
    if (!normalized) {
      res.status(400).json({
        error: 'Username must be 2–30 characters using lowercase letters, numbers, hyphens, or underscores.',
      });
      return;
    }
    if (normalized !== target.username) {
      const clash = db.prepare('SELECT id FROM users WHERE username = ?').get(normalized);
      if (clash) {
        res.status(409).json({ error: 'That username is already in use.' });
        return;
      }
      username = normalized;
    }
  }

  const bio = req.body?.bio !== undefined ? clampText(req.body.bio, 260) : target.bio;
  const spoilerShield =
    typeof req.body?.spoilerShield === 'boolean'
      ? req.body.spoilerShield
      : target.spoiler_shield === 1;
  const wishlistPrivate =
    typeof req.body?.wishlistPrivate === 'boolean'
      ? req.body.wishlistPrivate
      : target.wishlist_private === 1;
  const isAdmin =
    typeof req.body?.isAdmin === 'boolean' ? req.body.isAdmin : target.is_admin === 1;

  if (target.is_admin === 1 && !isAdmin) {
    const adminCount = db
      .prepare('SELECT COUNT(*) as total FROM users WHERE is_admin = 1')
      .get() as { total: number };
    if (Number(adminCount.total) <= 1) {
      res.status(400).json({ error: 'Cannot remove admin access from the only admin account.' });
      return;
    }
  }

  db.prepare(
    `UPDATE users
     SET username = ?, display_name = ?, bio = ?, spoiler_shield = ?, wishlist_private = ?, is_admin = ?
     WHERE id = ?`
  ).run(
    username,
    displayName,
    bio,
    spoilerShield ? 1 : 0,
    wishlistPrivate ? 1 : 0,
    isAdmin ? 1 : 0,
    target.id
  );

  // Keep claimed_by_name in sync if display name changed
  if (displayName !== target.display_name) {
    db.prepare('UPDATE wishlist_items SET claimed_by_name = ? WHERE claimed_by_user_id = ?').run(
      displayName,
      target.id
    );
  }

  res.json({ ok: true });
});

app.patch('/api/admin/users/:id/pin', requireAdmin, (req: AuthedRequest, res: Response) => {
  const newPin = validatePin(req.body?.newPin);
  if (!newPin) {
    res.status(400).json({ error: 'New PIN must be 4 to 8 digits.' });
    return;
  }

  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id) as
    | { id: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const nextHash = hashPin(newPin);
  db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(nextHash, target.id);

  // Revoke existing sessions for the reset account (keep admin's own active token if resetting self)
  if (target.id === req.authUser!.id && req.authTokenHash) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
      target.id,
      req.authTokenHash
    );
  } else {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
  }

  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
  const target = db
    .prepare('SELECT id, is_admin FROM users WHERE id = ?')
    .get(req.params.id) as { id: string; is_admin: number } | undefined;

  if (!target) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  if (target.id === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot delete the account you are currently signed into.' });
    return;
  }

  if (target.is_admin === 1) {
    const adminCount = db
      .prepare('SELECT COUNT(*) as total FROM users WHERE is_admin = 1')
      .get() as { total: number };
    if (Number(adminCount.total) <= 1) {
      res.status(400).json({ error: 'Cannot delete the only admin account.' });
      return;
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    // Release any gifts this user had claimed so they become available again
    db.prepare(
      `UPDATE wishlist_items
       SET claimed_by_user_id = NULL, claimed_by_name = '', claim_note = '',
           claim_token_hash = '', claimed_at = NULL, purchased = 0, wrapped = 0
       WHERE claimed_by_user_id = ?`
    ).run(target.id);

    db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }

  res.json({ ok: true });
});

app.get('/api/admin/storage', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const dataDir = resolveDataDir();
  const dbPath = getDatabasePath();
  let sizeBytes = 0;
  try {
    if (fs.existsSync(dbPath)) {
      sizeBytes += fs.statSync(dbPath).size;
    }
    const walPath = `${dbPath}-wal`;
    if (fs.existsSync(walPath)) {
      sizeBytes += fs.statSync(walPath).size;
    }
  } catch {
    // ignore stat errors
  }

  res.json({
    dataDir,
    dbPath,
    sizeBytes,
  });
});

app.get('/api/admin/backup', requireAdmin, (_req: AuthedRequest, res: Response) => {
  checkpointDatabase(db);
  const dbPath = getDatabasePath();
  if (!fs.existsSync(dbPath)) {
    res.status(404).json({ error: 'Database file not found.' });
    return;
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `wishlist-backup-${dateStamp}.db`;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.download(dbPath, filename, (err) => {
    if (err && !res.headersSent) {
      res.status(500).json({ error: 'Could not download database backup.' });
    }
  });
});

// --- USERS & WISHLIST ROUTES ---

app.get('/api/users', (req: AuthedRequest, res: Response) => {
  const currentUserId = req.authUser?.id ?? null;
  const viewerIsAdmin = req.authUser?.isAdmin ?? false;

  const rows = db
    .prepare(
      `SELECT
        u.id,
        u.username,
        u.display_name,
        u.bio,
        u.spoiler_shield,
        u.wishlist_private,
        u.is_admin,
        u.created_at,
        COUNT(i.id) as item_count,
        SUM(CASE WHEN i.claimed_at IS NOT NULL THEN 1 ELSE 0 END) as claimed_count
       FROM users u
       LEFT JOIN wishlist_items i ON i.user_id = u.id
       WHERE u.wishlist_private = 0 OR u.id = ? OR ? = 1
       GROUP BY u.id
       ORDER BY u.created_at ASC`
    )
    .all(currentUserId ?? '', viewerIsAdmin ? 1 : 0) as Array<{
    id: string;
    username: string;
    display_name: string;
    bio: string;
    spoiler_shield: number;
    wishlist_private: number;
    is_admin: number;
    created_at: string;
    item_count: number;
    claimed_count: number | null;
  }>;

  const users = rows.map((row) => {
    const isOwner = currentUserId === row.id;
    const hideClaims = isOwner && row.spoiler_shield === 1;
    const itemCount = Number(row.item_count ?? 0);
    const claimedCount = hideClaims ? 0 : Number(row.claimed_count ?? 0);
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      bio: row.bio,
      spoilerShield: row.spoiler_shield === 1,
      wishlistPrivate: row.wishlist_private === 1,
      isAdmin: row.is_admin === 1,
      itemCount,
      availableCount: Math.max(0, itemCount - claimedCount),
      claimedCount,
      createdAt: row.created_at,
    };
  });

  res.json({ users });
});

app.get('/api/users/:username/wishlist', (req: AuthedRequest, res: Response) => {
  const username = normalizeUsername(req.params.username);
  if (!username) {
    res.status(400).json({ error: 'Invalid username.' });
    return;
  }

  const ownerRow = db
    .prepare(
      `SELECT id, username, display_name, bio, spoiler_shield, wishlist_private, is_admin, created_at
       FROM users WHERE username = ?`
    )
    .get(username) as
    | {
        id: string;
        username: string;
        display_name: string;
        bio: string;
        spoiler_shield: number;
        wishlist_private: number;
        is_admin: number;
        created_at: string;
      }
    | undefined;

  if (!ownerRow) {
    res.status(404).json({ error: 'Wishlist not found.' });
    return;
  }

  const isOwner = req.authUser?.id === ownerRow.id;
  const viewerIsAdmin = req.authUser?.isAdmin ?? false;
  if (ownerRow.wishlist_private === 1 && !isOwner && !viewerIsAdmin) {
    res.status(403).json({ error: 'This wishlist is currently set to private.' });
    return;
  }

  const revealOverride = req.query.reveal === 'true';
  const spoilerShieldActive = isOwner && ownerRow.spoiler_shield === 1 && !revealOverride;

  const categories = db
    .prepare(
      `SELECT id, user_id, name, sort_order
       FROM categories
       WHERE user_id = ?
       ORDER BY sort_order ASC, name ASC`
    )
    .all(ownerRow.id) as Array<{
    id: string;
    user_id: string;
    name: string;
    sort_order: number;
  }>;

  const itemRows = db
    .prepare(
      `SELECT
        i.*,
        COALESCE(c.name, 'Uncategorized') as category_name
       FROM wishlist_items i
       LEFT JOIN categories c ON c.id = i.category_id
       WHERE i.user_id = ?
       ORDER BY i.priority DESC, i.created_at DESC`
    )
    .all(ownerRow.id) as Array<{
    id: string;
    user_id: string;
    category_id: string | null;
    category_name: string;
    title: string;
    description: string;
    price_cents: number | null;
    currency: string;
    store_name: string;
    store_url: string;
    image_url: string;
    priority: number;
    claimed_by_user_id: string | null;
    claimed_by_name: string;
    claim_note: string;
    claimed_at: string | null;
    purchased: number;
    wrapped: number;
    created_at: string;
    updated_at: string;
  }>;

  let claimedCount = 0;
  const items = itemRows.map((row) => {
    const actuallyClaimed = Boolean(row.claimed_at);
    if (actuallyClaimed) claimedCount += 1;
    const claimedByMe = Boolean(req.authUser && row.claimed_by_user_id === req.authUser.id);

    if (spoilerShieldActive) {
      return {
        id: row.id,
        userId: row.user_id,
        categoryId: row.category_id,
        categoryName: row.category_name,
        title: row.title,
        description: row.description,
        priceCents: row.price_cents,
        currency: 'GBP',
        storeName: row.store_name,
        storeUrl: row.store_url,
        imageUrl: row.image_url,
        priority: (row.priority === 3 ? 3 : row.priority === 1 ? 1 : 2) as 1 | 2 | 3,
        isClaimed: false,
        claimedByName: null,
        claimedByMe: false,
        claimNote: null,
        claimedAt: null,
        purchased: false,
        wrapped: false,
        claimHiddenBySpoilerShield: true,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    }

    return {
      id: row.id,
      userId: row.user_id,
      categoryId: row.category_id,
      categoryName: row.category_name,
      title: row.title,
      description: row.description,
      priceCents: row.price_cents,
      currency: 'GBP',
      storeName: row.store_name,
      storeUrl: row.store_url,
      imageUrl: row.image_url,
      priority: (row.priority === 3 ? 3 : row.priority === 1 ? 1 : 2) as 1 | 2 | 3,
      isClaimed: actuallyClaimed,
      claimedByName: actuallyClaimed ? row.claimed_by_name || 'A friend' : null,
      claimedByMe,
      claimNote: claimedByMe ? row.claim_note : null,
      claimedAt: row.claimed_at,
      purchased: claimedByMe ? row.purchased === 1 : false,
      wrapped: claimedByMe ? row.wrapped === 1 : false,
      claimHiddenBySpoilerShield: false,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  const exposedClaimedCount = spoilerShieldActive ? 0 : claimedCount;

  res.json({
    owner: {
      id: ownerRow.id,
      username: ownerRow.username,
      displayName: ownerRow.display_name,
      bio: ownerRow.bio,
      spoilerShield: ownerRow.spoiler_shield === 1,
      wishlistPrivate: ownerRow.wishlist_private === 1,
      isAdmin: ownerRow.is_admin === 1,
      itemCount: items.length,
      availableCount: Math.max(0, items.length - exposedClaimedCount),
      claimedCount: exposedClaimedCount,
      createdAt: ownerRow.created_at,
    },
    isOwner,
    spoilerShieldActive,
    categories: categories.map((c) => ({
      id: c.id,
      userId: c.user_id,
      name: c.name,
      sortOrder: c.sort_order,
    })),
    items,
  });
});

// --- CATEGORY ROUTES ---

app.post('/api/categories', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const name = clampText(req.body?.name, 40);
  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Category name must be at least 2 characters.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?)')
    .get(user.id, name);
  if (existing) {
    res.status(409).json({ error: 'You already have a category with that name.' });
    return;
  }

  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) as max_order FROM categories WHERE user_id = ?')
    .get(user.id) as { max_order: number };
  const sortOrder = Number(maxOrderRow.max_order) + 1;
  const id = crypto.randomUUID();

  db.prepare('INSERT INTO categories (id, user_id, name, sort_order) VALUES (?, ?, ?, ?)').run(
    id,
    user.id,
    name,
    sortOrder
  );

  res.status(201).json({
    category: { id, userId: user.id, name, sortOrder },
  });
});

app.patch('/api/categories/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const name = clampText(req.body?.name, 40);
  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Category name must be at least 2 characters.' });
    return;
  }

  const cat = db
    .prepare('SELECT id, sort_order FROM categories WHERE id = ? AND user_id = ?')
    .get(req.params.id, user.id) as { id: string; sort_order: number } | undefined;
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  try {
    db.prepare('UPDATE categories SET name = ? WHERE id = ? AND user_id = ?').run(
      name,
      cat.id,
      user.id
    );
  } catch {
    res.status(409).json({ error: 'Another category already has that name.' });
    return;
  }

  res.json({
    category: { id: cat.id, userId: user.id, name, sortOrder: cat.sort_order },
  });
});

app.delete('/api/categories/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const result = db
    .prepare('DELETE FROM categories WHERE id = ? AND user_id = ?')
    .run(req.params.id, user.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  res.json({ ok: true });
});

// --- WISHLIST ITEM ROUTES ---

function parsePriceCents(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100_000_000) return null;
  return Math.round(num);
}

function parsePriority(raw: unknown): 1 | 2 | 3 {
  const n = Number(raw);
  if (n === 3) return 3;
  if (n === 1) return 1;
  return 2;
}

app.post('/api/items', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const title = clampText(req.body?.title, 120);
  if (!title || title.length < 2) {
    res.status(400).json({ error: 'Gift title must be at least 2 characters.' });
    return;
  }

  let categoryId: string | null = null;
  if (typeof req.body?.categoryId === 'string' && req.body.categoryId.trim()) {
    const ownedCat = db
      .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .get(req.body.categoryId.trim(), user.id) as { id: string } | undefined;
    if (ownedCat) {
      categoryId = ownedCat.id;
    }
  }

  const description = clampText(req.body?.description, 600);
  const priceCents = parsePriceCents(req.body?.priceCents);
  const storeName = clampText(req.body?.storeName, 80);
  const rawStoreUrl = typeof req.body?.storeUrl === 'string' ? req.body.storeUrl.trim() : '';
  const storeUrl = sanitizeUrl(rawStoreUrl, false);
  if (rawStoreUrl && !storeUrl) {
    res.status(400).json({ error: 'Store link must start with http:// or https://.' });
    return;
  }

  const rawImageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const imageUrl = sanitizeUrl(rawImageUrl, true);
  if (rawImageUrl && !imageUrl) {
    res.status(400).json({ error: 'Image URL must start with http:// or https://.' });
    return;
  }

  const priority = parsePriority(req.body?.priority);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO wishlist_items (
      id, user_id, category_id, title, description, price_cents, currency,
      store_name, store_url, image_url, priority,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'GBP', ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    user.id,
    categoryId,
    title,
    description,
    priceCents,
    storeName,
    storeUrl,
    imageUrl,
    priority,
    now,
    now
  );

  res.status(201).json({ id });
});

app.patch('/api/items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT * FROM wishlist_items WHERE id = ?')
    .get(req.params.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }

  const itemOwnerId = String(existing.user_id);
  if (itemOwnerId !== user.id && !user.isAdmin) {
    res.status(403).json({ error: 'You do not have permission to edit this gift.' });
    return;
  }

  const title =
    req.body?.title !== undefined ? clampText(req.body.title, 120) : String(existing.title);
  if (!title || title.length < 2) {
    res.status(400).json({ error: 'Gift title must be at least 2 characters.' });
    return;
  }

  let categoryId = existing.category_id as string | null;
  if (req.body?.categoryId !== undefined) {
    if (!req.body.categoryId) {
      categoryId = null;
    } else if (typeof req.body.categoryId === 'string') {
      const ownedCat = db
        .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
        .get(req.body.categoryId.trim(), itemOwnerId) as { id: string } | undefined;
      categoryId = ownedCat ? ownedCat.id : null;
    }
  }

  const description =
    req.body?.description !== undefined
      ? clampText(req.body.description, 600)
      : String(existing.description);
  const priceCents =
    req.body?.priceCents !== undefined
      ? parsePriceCents(req.body.priceCents)
      : (existing.price_cents as number | null);
  const storeName =
    req.body?.storeName !== undefined
      ? clampText(req.body.storeName, 80)
      : String(existing.store_name);

  let storeUrl = String(existing.store_url);
  if (req.body?.storeUrl !== undefined) {
    const raw = typeof req.body.storeUrl === 'string' ? req.body.storeUrl.trim() : '';
    const sanitized = sanitizeUrl(raw, false);
    if (raw && !sanitized) {
      res.status(400).json({ error: 'Store link must start with http:// or https://.' });
      return;
    }
    storeUrl = sanitized;
  }

  let imageUrl = String(existing.image_url);
  if (req.body?.imageUrl !== undefined) {
    const raw = typeof req.body.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    const sanitized = sanitizeUrl(raw, true);
    if (raw && !sanitized) {
      res.status(400).json({ error: 'Image URL must start with http:// or https://.' });
      return;
    }
    imageUrl = sanitized;
  }

  const priority =
    req.body?.priority !== undefined ? parsePriority(req.body.priority) : Number(existing.priority);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE wishlist_items
     SET category_id = ?, title = ?, description = ?, price_cents = ?, currency = 'GBP',
         store_name = ?, store_url = ?, image_url = ?, priority = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    categoryId,
    title,
    description,
    priceCents,
    storeName,
    storeUrl,
    imageUrl,
    priority,
    now,
    req.params.id
  );

  res.json({ ok: true });
});

app.delete('/api/items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, user_id FROM wishlist_items WHERE id = ?')
    .get(req.params.id) as { id: string; user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Item not found.' });
    return;
  }

  if (existing.user_id !== user.id && !user.isAdmin) {
    res.status(403).json({ error: 'You do not have permission to delete this gift.' });
    return;
  }

  db.prepare('DELETE FROM wishlist_items WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

// --- GIFT CLAIMING ROUTES ---

app.post('/api/items/:id/claim', (req: AuthedRequest, res: Response) => {
  const item = db
    .prepare(
      `SELECT i.id, i.user_id, i.claimed_at, u.wishlist_private
       FROM wishlist_items i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(req.params.id) as
    | { id: string; user_id: string; claimed_at: string | null; wishlist_private: number }
    | undefined;

  if (!item) {
    res.status(404).json({ error: 'Gift item not found.' });
    return;
  }

  if (item.wishlist_private === 1 && !req.authUser?.isAdmin) {
    res.status(403).json({ error: 'This wishlist is currently private.' });
    return;
  }

  if (req.authUser && req.authUser.id === item.user_id) {
    res.status(400).json({ error: 'You cannot claim gifts on your own wishlist.' });
    return;
  }

  const claimNote = clampText(req.body?.note, 200);
  let claimerUserId: string | null = null;
  let claimerName = '';
  let guestToken: string | null = null;
  let claimTokenHash = '';

  if (req.authUser) {
    claimerUserId = req.authUser.id;
    claimerName = req.authUser.displayName;
  } else {
    claimerName = clampText(req.body?.claimerName, 50);
    if (!claimerName || claimerName.length < 2) {
      res.status(400).json({ error: 'Please enter your name so others know it is reserved.' });
      return;
    }
    guestToken = generateOpaqueToken();
    claimTokenHash = hashToken(guestToken);
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE wishlist_items
       SET claimed_by_user_id = ?, claimed_by_name = ?, claim_note = ?,
           claim_token_hash = ?, claimed_at = ?, purchased = 0, wrapped = 0
       WHERE id = ? AND claimed_at IS NULL`
    )
    .run(claimerUserId, claimerName, claimNote, claimTokenHash, now, item.id);

  if (result.changes === 0) {
    res.status(409).json({ error: 'Someone else just claimed this gift.' });
    return;
  }

  res.json({
    ok: true,
    claimedByName: claimerName,
    guestClaimToken: guestToken,
  });
});

app.delete('/api/items/:id/claim', (req: AuthedRequest, res: Response) => {
  const item = db
    .prepare(
      `SELECT id, user_id, claimed_by_user_id, claim_token_hash, claimed_at
       FROM wishlist_items WHERE id = ?`
    )
    .get(req.params.id) as
    | {
        id: string;
        user_id: string;
        claimed_by_user_id: string | null;
        claim_token_hash: string;
        claimed_at: string | null;
      }
    | undefined;

  if (!item || !item.claimed_at) {
    res.status(404).json({ error: 'No active claim found for this gift.' });
    return;
  }

  const isClaimerUser = Boolean(req.authUser && item.claimed_by_user_id === req.authUser.id);
  const isOwnerUser = Boolean(req.authUser && item.user_id === req.authUser.id);
  const isAdminUser = Boolean(req.authUser?.isAdmin);
  const rawGuestToken =
    typeof req.headers['x-claim-token'] === 'string' ? req.headers['x-claim-token'].trim() : '';
  const isGuestClaimer = Boolean(
    rawGuestToken &&
      item.claim_token_hash &&
      hashToken(rawGuestToken) === item.claim_token_hash
  );

  if (!isClaimerUser && !isOwnerUser && !isAdminUser && !isGuestClaimer) {
    res.status(403).json({ error: 'Only the person who claimed this gift can unclaim it.' });
    return;
  }

  db.prepare(
    `UPDATE wishlist_items
     SET claimed_by_user_id = NULL, claimed_by_name = '', claim_note = '',
         claim_token_hash = '', claimed_at = NULL, purchased = 0, wrapped = 0
     WHERE id = ?`
  ).run(item.id);

  res.json({ ok: true });
});

app.get('/api/claims', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const rows = db
    .prepare(
      `SELECT
        i.id, i.title, i.description, i.price_cents, i.currency,
        i.store_name, i.store_url, i.image_url, i.priority,
        i.claim_note, i.claimed_at, i.purchased, i.wrapped,
        COALESCE(c.name, 'Uncategorized') as category_name,
        u.username as recipient_username,
        u.display_name as recipient_display_name
       FROM wishlist_items i
       JOIN users u ON u.id = i.user_id
       LEFT JOIN categories c ON c.id = i.category_id
       WHERE i.claimed_by_user_id = ?
       ORDER BY i.purchased ASC, i.claimed_at DESC`
    )
    .all(user.id) as Array<{
    id: string;
    title: string;
    description: string;
    price_cents: number | null;
    currency: string;
    store_name: string;
    store_url: string;
    image_url: string;
    priority: number;
    claim_note: string;
    claimed_at: string;
    purchased: number;
    wrapped: number;
    category_name: string;
    recipient_username: string;
    recipient_display_name: string;
  }>;

  const claims = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    priceCents: row.price_cents,
    currency: 'GBP',
    storeName: row.store_name,
    storeUrl: row.store_url,
    imageUrl: row.image_url,
    priority: (row.priority === 3 ? 3 : row.priority === 1 ? 1 : 2) as 1 | 2 | 3,
    categoryName: row.category_name,
    recipientUsername: row.recipient_username,
    recipientDisplayName: row.recipient_display_name,
    claimNote: row.claim_note,
    claimedAt: row.claimed_at,
    purchased: row.purchased === 1,
    wrapped: row.wrapped === 1,
  }));

  res.json({ claims });
});

app.patch('/api/claims/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, purchased, wrapped, claim_note FROM wishlist_items WHERE id = ? AND claimed_by_user_id = ?')
    .get(req.params.id, user.id) as
    | { id: string; purchased: number; wrapped: number; claim_note: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Claimed gift not found.' });
    return;
  }

  const purchased =
    typeof req.body?.purchased === 'boolean' ? (req.body.purchased ? 1 : 0) : existing.purchased;
  const wrapped =
    typeof req.body?.wrapped === 'boolean' ? (req.body.wrapped ? 1 : 0) : existing.wrapped;
  const claimNote =
    req.body?.claimNote !== undefined ? clampText(req.body.claimNote, 200) : existing.claim_note;

  db.prepare(
    'UPDATE wishlist_items SET purchased = ?, wrapped = ?, claim_note = ? WHERE id = ? AND claimed_by_user_id = ?'
  ).run(purchased, wrapped, claimNote, existing.id, user.id);

  res.json({ ok: true });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// --- FRONTEND SERVING (DEV VITE MIDDLEWARE / PROD DIST) ---

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Wishlist running on http://0.0.0.0:${port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; flushing SQLite database before exit...`);

    const finalize = () => {
      try {
        checkpointDatabase(db);
        db.close();
      } catch (err) {
        console.error('Error closing SQLite database:', err);
      }
      process.exit(0);
    };

    const forceTimer = setTimeout(finalize, 3000);
    forceTimer.unref();
    server.close(() => {
      clearTimeout(forceTimer);
      finalize();
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start Wishlist server:', err);
  process.exit(1);
});
