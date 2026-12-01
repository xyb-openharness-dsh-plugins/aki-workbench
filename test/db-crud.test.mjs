import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Workbench } from '../dsh/workbench.js';
import { openDatabase, readProfileFactJson, FACT_EMERGENCY_HOSPITALS, FACT_UNIFIED_SCORE } from '../lib/db.mjs';

test('v0.2.0 演示播种：应急医院 TOP 1–3 与统一评分输入随 bootstrap 回读，且不混入 meta', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aki-crud-'));
  const wb = new Workbench({ root: dir });
  try {
    const boot = wb.bootstrap();
    const a = boot.profiles['aki-a'];
    assert.ok(Array.isArray(a.emergencyHospitals));
    assert.equal(a.emergencyHospitals.length >= 3, true);
    const groups = new Set(a.emergencyHospitals.map((h) => h.group));
    for (const g of ['nephro_crrt', 'uro_pcn', 'onc_nephro']) assert.equal(groups.has(g), true, `缺少分组 ${g}`);
    assert.equal(a.emergencyHospitals.some((h) => h.rank === 1 && h.capabilityVerified === true), true);
    assert.equal(typeof a.scoreInputs, 'object');
    assert.equal(a.scoreInputs.baselineScr, 76);
    assert.equal(a.meta[FACT_EMERGENCY_HOSPITALS], undefined);
    assert.equal(a.meta[FACT_UNIFIED_SCORE], undefined);
  } finally {
    wb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('v0.2.0 写库闭环：emergency_hospitals 覆盖保存、unified_score 输入与联动检验回读', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aki-crud-'));
  const wb = new Workbench({ root: dir });
  try {
    const created = wb.createProfile({ name: '钱女士（真实测试）', tag: '化疗后 AKI 随访' });
    assert.equal(created.ok, true);
    const pk = created.profileKey;

    const before = wb.bootstrap().profiles[pk];
    assert.deepEqual(before.emergencyHospitals, []);
    assert.equal(before.scoreInputs, null);

    const r1 = wb.addEntry(pk, 'emergency_hospitals', {
      hospitals: [
        { id: 'eh-1', group: 'nephro_crrt', rank: 1, name: '示范市第一医院', dept: '肾内科 / 急诊血透室', doctor: '李主任', phone: '010-12345678', distanceKm: 3.2, capabilityVerified: true, note: '24h CRRT' },
        { id: 'eh-2', group: 'uro_pcn', rank: 1, name: '示范泌尿专科医院', dept: '泌尿外科', doctor: '王医生', phone: '010-87654321', distanceKm: '', capabilityVerified: false },
        { id: 'eh-x', group: 'onc_nephro', rank: 1, name: '   ' }
      ]
    });
    assert.equal(r1.ok, true);
    assert.equal(r1.count, 2);

    const r2 = wb.addEntry(pk, 'emergency_hospitals', {
      hospitals: [
        { id: 'eh-2', group: 'uro_pcn', rank: 1, name: '示范泌尿专科医院', capabilityVerified: true },
        { id: 'eh-1', group: 'nephro_crrt', rank: 1, name: '示范市第一医院', capabilityVerified: true }
      ]
    });
    assert.equal(r2.count, 2);

    const r3 = wb.addEntry(pk, 'unified_score', {
      inputs: { date: '2026-12-01', scr: 268, baselineScr: 80, urine24h: 360, weightKg: 62, potassium: 6.3, hco3: 14.2, urineNa: 48, plasmaNa: 136, urineCr: 4.2, bun: 22.5, age: 66, sex: 'F', pulmonaryEdema: '1' },
      labsToSave: [
        { code: 'scr', value: 268, date: '2026-12-01' },
        { code: 'potassium', value: 6.3, date: '2026-12-01' },
        { code: 'hco3', value: 14.2, date: '2026-12-01' },
        { code: 'NOT_A_METRIC', value: 1, date: '2026-12-01' },
        { code: 'bun', value: 'abc', date: '2026-12-01' }
      ]
    });
    assert.equal(r3.ok, true);
    assert.equal(r3.savedLabs, 3);

    const after = wb.bootstrap().profiles[pk];
    assert.equal(after.emergencyHospitals.length, 2);
    assert.equal(after.emergencyHospitals[0].id, 'eh-2');
    assert.equal(after.emergencyHospitals[0].capabilityVerified, true);
    assert.equal(after.emergencyHospitals[1].distanceKm, null);
    assert.equal(after.scoreInputs.potassium, 6.3);
    assert.equal(after.scoreInputs.pulmonaryEdema, '1');
    assert.equal(after.scoreInputs.savedOn, '2026-12-01');
    assert.equal(after.labs.some((l) => l.code === 'potassium' && l.value === 6.3 && l.date === '2026-12-01'), true);
    assert.equal(after.labs.some((l) => l.code === 'NOT_A_METRIC'), false);
    assert.equal(after.labs.filter((l) => l.source === '统一评分联动').length, 3);

    const db = openDatabase(join(dir, 'data', 'aki-check.sqlite'));
    try {
      assert.deepEqual(readProfileFactJson(db, 'missing', FACT_UNIFIED_SCORE, 'fb'), 'fb');
    } finally {
      db.close();
    }
  } finally {
    wb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
