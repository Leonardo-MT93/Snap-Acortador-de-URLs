import Database from 'better-sqlite3'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbName = process.env.DB_NAME ?? 'snap.db'
const DB_PATH = path.join(__dirname, `../../../data/${dbName}`)

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
  }
  return db
}

export function closeDb(): void {
  db?.close()
  db = null
}

export function migrate(): void {
  const db = getDb()

  db.exec(`
    CREATE TABLE IF NOT EXISTS urls (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      slug       TEXT    NOT NULL UNIQUE,
      target     TEXT    NOT NULL,
      user_id    INTEGER,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      email         TEXT    NOT NULL UNIQUE,
      password_hash TEXT    NOT NULL,
      name          TEXT    NOT NULL,
      created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clicks (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      url_id     INTEGER NOT NULL REFERENCES urls(id),
      clicked_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id),
      token      TEXT    NOT NULL UNIQUE,
      expires_at TEXT    NOT NULL,
      created_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_clicks_url_id      ON clicks(url_id);
    CREATE INDEX IF NOT EXISTS idx_clicks_url_date    ON clicks(url_id, clicked_at);
    CREATE INDEX IF NOT EXISTS idx_urls_user_id       ON urls(user_id);
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_tok ON refresh_tokens(token);
  `)

  // Idempotent upgrade: add user_id to tables created before this migration
  try { db.exec('ALTER TABLE urls ADD COLUMN user_id INTEGER') } catch { /* already exists */ }
}
