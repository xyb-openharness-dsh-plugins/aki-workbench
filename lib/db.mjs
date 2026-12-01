/**
 * 小护肾宝（AkiPal）SQLite 存储封装（M3 数据层）
 * 基于 Node 22 原生 node:sqlite（DatabaseSync），零外部二进制依赖。
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_FILE } from './identity.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SCHEMA_PATH = resolve(ROOT, 'schema', '0001_initial.sql');

export function openDatabase(dbPath) {
  const target = dbPath === ':memory:' ? ':memory:' : resolve(dbPath || resolve(ROOT, 'data', DB_FILE));
  if (target !== ':memory:') mkdirSync(dirname(target), { recursive: true });
  const db = new DatabaseSync(target);
  db.exec(readFileSync(SCHEMA_PATH, 'utf8'));
  return db;
}

export function listTableNames(db) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);
}

export function getAppSetting(db, key) {
  const row = db.prepare('SELECT value FROM app_setting WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setAppSetting(db, key, value) {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO app_setting (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(key, String(value ?? ''), now);
}

/* v0.2.0：应急医院 TOP 1–3 与统一评分输入以 JSON 形式落在 profile_facts（schema 不变，不存任何判读/分期结果）。 */
export const FACT_EMERGENCY_HOSPITALS = 'emergency_hospitals_v2';
export const FACT_UNIFIED_SCORE = 'unified_score_inputs_v2';
export const JSON_FACT_KEYS = [FACT_EMERGENCY_HOSPITALS, FACT_UNIFIED_SCORE];

export function writeProfileFactJson(db, profileKey, factKey, value, source = 'user') {
  db.prepare(`INSERT INTO profile_facts (profile_key, fact_key, fact_value, confirmed, source) VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(profile_key, fact_key) DO UPDATE SET fact_value = excluded.fact_value, source = excluded.source`)
    .run(profileKey, factKey, JSON.stringify(value ?? null), source);
}

export function readProfileFactJson(db, profileKey, factKey, fallback = null) {
  const row = db.prepare('SELECT fact_value FROM profile_facts WHERE profile_key = ? AND fact_key = ?').get(profileKey, factKey);
  if (!row) return fallback;
  try {
    const v = JSON.parse(row.fact_value);
    return v == null ? fallback : v;
  } catch {
    return fallback;
  }
}

export function openReadOnlyTrialDb(rootDir = ROOT) {
  const p = resolve(rootDir, 'research', 'aki', 'aki_trials_2026.sqlite');
  if (!existsSync(p)) return null;
  return new DatabaseSync(p, { readOnly: true });
}
