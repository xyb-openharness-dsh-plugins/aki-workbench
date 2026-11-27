import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Workbench } from '../dsh/workbench.js';

test('多档案建档（is_demo=0）、各类条目写入、隐私标记与导出排除私密记录', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aki-wb-'));
  const wb = new Workbench({ root: dir });
  try {
    const initProfiles = wb.listProfiles();
    assert.ok(initProfiles.some((p) => p.profileKey === 'aki-a' && p.is_demo === 1));
    assert.ok(initProfiles.some((p) => p.profileKey === 'aki-b' && p.is_demo === 1));

    const created = wb.createProfile({ name: '赵先生（真实测试）', tag: '化疗后 AKI 随访', facts: { conditionNote: '化疗后急性肾损伤恢复期' } });
    assert.equal(created.ok, true);
    assert.equal(created.is_demo, 0);

    const wRes = wb.addEntry(created.profileKey, 'workup', {
      title: '双肾超声排梗阻', baseline_scr: '78 μmol/L', etiology_axis: '肾后性排查', result: '未见肾积水'
    });
    assert.equal(wRes.ok, true);

    const lRes = wb.addEntry(created.profileKey, 'lab', { code: 'scr', value: 112.5, date: '2026-11-27', drugNote: '无 NSAIDs 暴露' });
    assert.equal(lRes.ok, true);

    const qPub = wb.addEntry(created.profileKey, 'question', { text: '公开待问问题', is_private: false });
    const qPriv = wb.addEntry(created.profileKey, 'question', { text: '私密问题不导出', is_private: true });
    assert.equal(qPub.ok, true);
    assert.equal(qPriv.ok, true);

    const exp = wb.exportProfile(created.profileKey);
    assert.equal(exp.questions.length, 1);
    assert.equal(exp.questions[0].text, '公开待问问题');

    const toggle = wb.setPrivacy(created.profileKey, 'question', qPub.id, true);
    assert.equal(toggle.isPrivate, true);
    const exp2 = wb.exportProfile(created.profileKey);
    assert.equal(exp2.questions.length, 0);
  } finally {
    wb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
