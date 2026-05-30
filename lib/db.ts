import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const DATA_DIR = path.join(process.cwd(), 'data')
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const DB_PATH = path.join(DATA_DIR, 'did.db')

let _db: Database.Database | null = null

export function db(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.pragma('journal_mode = WAL')
    _db.pragma('foreign_keys = ON')
    migrate(_db)
  }
  return _db
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      email         TEXT UNIQUE,
      telegram_id   TEXT UNIQUE,
      display_name  TEXT NOT NULL DEFAULT '',
      role          TEXT NOT NULL DEFAULT 'operator',
      status        TEXT NOT NULL DEFAULT 'pending',
      password_hash TEXT,
      is_admin      INTEGER NOT NULL DEFAULT 0,
      email_verified_at    TEXT,
      telegram_verified_at TEXT,
      created_at    TEXT NOT NULL,
      created_by    TEXT NOT NULL DEFAULT 'self',
      metadata      TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS identities (
      did         TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id),
      public_key  TEXT NOT NULL,
      issued_at   TEXT NOT NULL,
      rotated_from TEXT,
      metadata    TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS verification_tokens (
      token       TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id),
      channel     TEXT NOT NULL,
      purpose     TEXT NOT NULL DEFAULT 'verify',
      expires_at  TEXT NOT NULL,
      used_at     TEXT
    );

    CREATE TABLE IF NOT EXISTS nonces (
      nonce       TEXT PRIMARY KEY,
      session_id  TEXT NOT NULL,
      issued_at   TEXT NOT NULL,
      expires_at  TEXT NOT NULL,
      used        INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audit_records (
      id              TEXT PRIMARY KEY,
      ts              TEXT NOT NULL,
      did             TEXT REFERENCES identities(did),
      session_id      TEXT,
      tool_name       TEXT,
      tool_args       TEXT NOT NULL DEFAULT '{}',
      classification  TEXT,
      anomaly_reason  TEXT,
      result_status   INTEGER,
      latency_ms      INTEGER
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token       TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id),
      created_at  TEXT NOT NULL,
      expires_at  TEXT NOT NULL
    );
  `)
}
