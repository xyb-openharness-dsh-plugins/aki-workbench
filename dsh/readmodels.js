import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openTrialSnapshotDb } from './store.js';
import { loadDemoData } from './demo.js';
import { JSON_FACT_KEYS, FACT_EMERGENCY_HOSPITALS, FACT_UNIFIED_SCORE, readProfileFactJson } from '../lib/db.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function synthId(prefix, rowid) {
  return `${prefix}-${String(rowid).padStart(4, '0')}`;
}

export function alertHint(code, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (code === 'scr' && value > 104) return 'SCr 高于常见参考范围（请对照个人基线肌酐与 48h/7d 变化事实并向肾科医生核对）';
  if (code === 'egfr' && value < 60) return 'eGFR < 60 mL/min/1.73m²（严禁自服 NSAIDs 止痛药，经肾排泄药物须核对 eGFR 调量）';
  if (code === 'potassium' && value >= 5.5) return '血钾 ≥ 5.5 mmol/L（高钾红线：严格限钾饮食并即刻心电图与肾科评估防心律失常）';
  if (code === 'urine_24h' && value < 400) return '24h 尿量 < 400 mL（少尿红线：即刻联系肾科并严格限钾）';
  if (code === 'hco3' && value < 20) return '碳酸氢根偏低（关注代谢性酸中毒并及时反馈肾科医生）';
  return null;
}

export function readSnapshotMeta(rootDir = ROOT) {
  const mf = join(rootDir, 'research', 'aki', 'manifest.json');
  if (!existsSync(mf)) return { snapshotDate: '未采集', recordCount: 0, relevant: 0, channels: [] };
  try {
    const j = JSON.parse(readFileSync(mf, 'utf8'));
    return {
      snapshotDate: j.snapshotDate || '未知',
      recordCount: j.recordCount || 0,
      relevant: j.relevantCount || 0,
      channels: j.channels || []
    };
  } catch {
    return { snapshotDate: '解析失败', recordCount: 0, relevant: 0, channels: [] };
  }
}

export function trialMatch(keyword = '', rootDir = ROOT) {
  const honestyNote = '快照记录仅代表历史登记字段，状态未核实、需人工核对官方登记原文，且快照会过期，不构成入组资格或医疗建议。';
  const db = openTrialSnapshotDb(rootDir);
  if (!db) {
    return { total: 0, items: [], keyword: String(keyword || ''), honestyNote };
  }
  try {
    const total = db.prepare('SELECT COUNT(*) AS n FROM trials').get().n;
    const kw = String(keyword || '').trim();
    const rows = kw
      ? db.prepare('SELECT record_id, source_id, title, study_type, sponsors, registry_numbers, dates, source_url, status_note, snapshot_date FROM trials WHERE title LIKE ? LIMIT 50').all(`%${kw}%`)
      : db.prepare('SELECT record_id, source_id, title, study_type, sponsors, registry_numbers, dates, source_url, status_note, snapshot_date FROM trials LIMIT 50').all();
    const items = rows.map((r) => ({
      trialKey: r.record_id,
      sourceId: r.source_id,
      title: r.title,
      studyType: r.study_type,
      sponsor: r.sponsors ? JSON.parse(r.sponsors) : null,
      registryNumbers: r.registry_numbers ? JSON.parse(r.registry_numbers) : [],
      dates: r.dates ? JSON.parse(r.dates) : null,
      sourceUrl: r.source_url,
      statusNote: r.status_note,
      status: r.status_note,
      snapshotDate: r.snapshot_date,
      fictional: false
    }));
    return { total, items, keyword: kw, honestyNote };
  } finally {
    db.close();
  }
}

export function readBootstrap(db, rootDir = ROOT) {
  const D = loadDemoData();
  const metricGroups = db.prepare('SELECT group_key AS key, title, sort_order AS "order", description AS desc FROM metric_groups ORDER BY sort_order').all();
  const metricDefs = db.prepare('SELECT code, title, unit, group_key AS "group", kind, chart_mode AS chartMode, ref_range AS refRange, ref_rule AS refRule FROM metric_defs ORDER BY rowid').all();
  const subjects = db.prepare('SELECT profile_key, name, tag, meta_json, action_plan_json, is_demo, created_on FROM subjects ORDER BY rowid').all();

  const profiles = {};
  for (const s of subjects) {
    const pk = s.profile_key;
    const facts = db.prepare('SELECT fact_key, fact_value FROM profile_facts WHERE profile_key = ? ORDER BY rowid').all(pk);
    const meta = JSON.parse(s.meta_json || '{}');
    for (const f of facts) {
      if (JSON_FACT_KEYS.includes(f.fact_key)) continue;
      meta[f.fact_key] = f.fact_value;
    }
    const emergencyHospitals = readProfileFactJson(db, pk, FACT_EMERGENCY_HOSPITALS, []);
    const scoreInputs = readProfileFactJson(db, pk, FACT_UNIFIED_SCORE, null);

    const workups = db.prepare('SELECT rowid, recorded_on AS date, category, title, baseline_scr, etiology_axis, trigger_factor, imaging_finding, urinalysis_note, result_summary AS result, status_label AS status, source FROM aki_workups WHERE profile_key = ? ORDER BY rowid DESC').all(pk)
      .map((r) => ({ ...r, id: synthId('workup', r.rowid) }));
    const labs = db.prepare('SELECT rowid, code, value, unit, measured_on AS date, org, method, ref_range AS refRange, drug_note AS drugNote, source FROM lab_results WHERE profile_key = ? ORDER BY rowid').all(pk)
      .map((r) => ({ ...r, id: synthId('lab', r.rowid), alert: alertHint(r.code, r.value) }));
    const treatments = db.prepare('SELECT rowid, kind, start_on AS date, end_on AS endDate, title, category, detail, safety_note AS safetyNote, status_label AS status, org FROM treatments WHERE profile_key = ? ORDER BY rowid').all(pk)
      .map((r) => ({ ...r, id: synthId('treatment', r.rowid) }));
    const questions = db.prepare('SELECT rowid, asked_on AS date, body AS text, status_label AS status, is_private FROM questions WHERE profile_key = ? ORDER BY rowid DESC').all(pk)
      .map((r) => ({ ...r, id: synthId('question', r.rowid), is_private: Boolean(r.is_private) }));
    const hospitals = db.prepare('SELECT rowid, name, role_label AS role, note FROM hospitals WHERE profile_key = ? ORDER BY rowid').all(pk)
      .map((r) => ({ ...r, id: synthId('hospital', r.rowid) }));
    const reports = db.prepare('SELECT rowid, title, reported_on AS date, report_type AS type, status_label AS status, source FROM reports WHERE profile_key = ? ORDER BY rowid DESC').all(pk)
      .map((r) => ({ ...r, id: synthId('report', r.rowid) }));
    const docs = db.prepare('SELECT rowid, title, file_path AS filePath, mime_type AS mimeType, created_on AS date FROM docs WHERE profile_key = ? ORDER BY rowid DESC').all(pk)
      .map((r) => ({ ...r, id: synthId('doc', r.rowid) }));
    const mind = db.prepare('SELECT rowid, kind, author_role AS role, recorded_on AS date, body AS text, impact, is_private FROM mind_entries WHERE profile_key = ? ORDER BY rowid DESC').all(pk)
      .map((r) => ({ ...r, id: synthId('mind', r.rowid), mood: r.role, note: r.text, is_private: Boolean(r.is_private) }));
    const savedTrials = db.prepare('SELECT trial_key AS trialKey, saved_on AS savedOn, state_label AS state FROM saved_trials WHERE profile_key = ? ORDER BY rowid').all(pk);

    profiles[pk] = {
      profileKey: pk,
      name: s.name,
      tag: s.tag,
      is_demo: s.is_demo,
      createdOn: s.created_on,
      meta,
      actionPlan: JSON.parse(s.action_plan_json || '[]'),
      workups,
      labs,
      treatments,
      questions,
      hospitals,
      emergencyHospitals: Array.isArray(emergencyHospitals) ? emergencyHospitals : [],
      scoreInputs: scoreInputs && typeof scoreInputs === 'object' ? scoreInputs : null,
      reports,
      docs,
      mind,
      journal: mind,
      savedTrials
    };
  }

  const snapMeta = readSnapshotMeta(rootDir);
  const tm = trialMatch('', rootDir);

  return {
    profiles,
    metricGroups,
    metricDefs,
    snapshotMeta: snapMeta,
    fictionalTrials: D.FICTIONAL_TRIALS,
    realSampleTrials: tm.items.slice(0, 6)
  };
}
