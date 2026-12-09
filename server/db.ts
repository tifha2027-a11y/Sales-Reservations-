import fs from 'fs';
import path from 'path';
import type { AppDatabase } from '../src/types/system.ts';
import { createSeedDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): AppDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    writeDatabase(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as AppDatabase;
    // Basic schema guard & backward-compatible backfill
    if (!parsed || !parsed.settings || !Array.isArray(parsed.opportunities)) {
      const seed = createSeedDatabase();
      writeDatabase(seed);
      return seed;
    }
    if (!Array.isArray(parsed.calendarTasks)) {
      parsed.calendarTasks = createSeedDatabase().calendarTasks;
    }
    if (!Array.isArray(parsed.dismissedAlertIds)) {
      parsed.dismissedAlertIds = [];
    }
    if (parsed.settings?.hotelProfile) {
      if (
        !parsed.settings.hotelProfile.agentName ||
        parsed.settings.hotelProfile.agentName.includes('انتركونتيننتال')
      ) {
        parsed.settings.hotelProfile.agentName = 'العمليات التجارية';
      }
      if (
        !parsed.settings.hotelProfile.greetingMessage ||
        parsed.settings.hotelProfile.greetingMessage.includes('انتركونتيننتال')
      ) {
        parsed.settings.hotelProfile.greetingMessage = 'AUTO_DAILY';
      }
    }
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    writeDatabase(seed);
    return seed;
  }
}

export function writeDatabase(db: AppDatabase): AppDatabase {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `db.${Date.now()}.tmp.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  return db;
}

export function resetDatabase(): AppDatabase {
  const seed = createSeedDatabase();
  return writeDatabase(seed);
}
