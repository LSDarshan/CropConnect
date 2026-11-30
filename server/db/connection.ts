import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let sharedDb: DatabaseSync | null = null;

export function resolveDatabasePath(): string {
  const configured = process.env.CROPCONNECT_DB_PATH?.trim();
  if (configured === ':memory:') {
    return ':memory:';
  }
  const relative = configured || path.join('data', 'cropconnect.sqlite');
  return path.resolve(process.cwd(), relative);
}

export function openDatabase(dbPath: string = resolveDatabasePath()): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  return db;
}

export function getDatabase(): DatabaseSync {
  if (!sharedDb) {
    sharedDb = openDatabase();
  }
  return sharedDb;
}

export function closeDatabase(): void {
  if (sharedDb) {
    sharedDb.close();
    sharedDb = null;
  }
}
