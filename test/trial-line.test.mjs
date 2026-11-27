import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { trialMatch } from '../dsh/readmodels.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadTrialMatch() {
  const code = readFileSync(resolve(ROOT, 'prototypes/v0.2/trial-match.js'), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx);
  return ctx.window.TrialMatch;
}

test('健康志愿者与预防性疫苗临床试验触发硬性排除（pct: 0, tier: 硬性条件不满足）', () => {
  const tm = loadTrialMatch();
  const facts = {
    conditionNote: '顺铂+ICI 免疫性肾炎相关急性肾损伤（AKI）',
    kdigoFacts: '已记录个人基线 SCr 76 μmol/L，峰值 246 μmol/L',
    etiologyTriad: '已完成肾前/肾性/肾后三因排查',
    preferInterventional: true
  };
  const hv = tm.matchTrial(facts, {
    title: 'Safety and Pharmacokinetics Study in Healthy Volunteers',
    studyType: 'Interventional'
  });
  assert.equal(hv.pct, 0);
  assert.equal(hv.tier, '硬性条件不满足');

  const vac = tm.matchTrial(facts, {
    title: 'A Phase I Preventive Vaccine Study for General Adult Population',
    studyType: 'Interventional'
  });
  assert.equal(vac.pct, 0);
  assert.equal(vac.tier, '硬性条件不满足');
});

test('可对照项 < 2 不给百分数（pct: null），高吻合 AKI 试验输出百分数与分母行', () => {
  const tm = loadTrialMatch();
  const sparse = tm.matchTrial({}, { title: 'Acute Kidney Injury Biomarker Study', studyType: '' });
  assert.equal(sparse.pct, null);
  assert.equal(sparse.tier, '待补充');

  const full = tm.matchTrial(
    {
      conditionNote: '抗肿瘤顺铂+ICI 相关急性肾损伤 AKI',
      kdigoFacts: '已记录基线 SCr 76 μmol/L 与动态肌酐尿量',
      etiologyTriad: '已排除肾后性梗阻，重点肾性随访',
      preferInterventional: true
    },
    { title: 'Prevention and Recovery in Acute Kidney Injury (AKI)', studyType: 'Interventional' }
  );
  assert.equal(full.pct, 100);
  assert.equal(full.tier, '字段都对得上');
  assert.ok(full.denomText.includes('项对得上'));
  assert.ok(full.denomText.includes('不是入组资格'));
});

test('真实临床试验 SQLite 快照可读且带诚实性声明', () => {
  const res = trialMatch('kidney', ROOT);
  assert.ok(res.total > 0, `快照总条数应 > 0，实得 ${res.total}`);
  assert.ok(res.items.length > 0, 'kidney 检索应命中真实条目');
  assert.ok(res.honestyNote.includes('未核实'));
});
