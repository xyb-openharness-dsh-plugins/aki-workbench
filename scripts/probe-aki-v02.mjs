#!/usr/bin/env node
/* v0.2.0 交互实渲验收（急诊接手卡 / 4 路径 / 应急医院门禁+排序 / 统一评分局部刷新+语音）
   用法：node scripts/probe-aki-v02.mjs --url http://127.0.0.1:4174/ [--screenshots docs/screenshots] */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const url = args[args.indexOf('--url') + 1];
const ssIdx = args.indexOf('--screenshots');
const ssDir = ssIdx >= 0 ? args[ssIdx + 1] : null;
if (!url || args.indexOf('--url') < 0) { console.error('用法：node scripts/probe-aki-v02.mjs --url http://127.0.0.1:4174/'); process.exit(2); }
if (ssDir) mkdirSync(ssDir, { recursive: true });

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/qinxiaoqiang/Downloads/chictr-mcp/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (name, opts = {}) => { if (ssDir) await page.screenshot({ path: join(ssDir, name), ...opts }); };

try {
  await page.goto(url, { waitUntil: 'networkidle' });
  const firstBtn = await page.$eval('.top-actions > button:first-child', (b) => b.id);
  assert.equal(firstBtn, 'btn-er-card');

  // 1) 急诊接手卡 5 宫格
  await page.click('#btn-er-card');
  await page.waitForSelector('.er-grid5');
  assert.equal(await page.$$eval('.er-grid5 .er-item', (x) => x.length), 5);
  await shot('v0.2-01-er-card.png');
  await page.click('.modal-head [data-action="close-modal"]');

  // 2) 4 路径
  await page.click('[data-nav="care"]');
  await page.click('[data-care-sub="pathways"]');
  assert.equal(await page.$$eval('.pathway-card', (x) => x.length), 4);
  for (const code of ['PRERENAL_FLUID', 'POSTRENAL_PCN_DJ', 'INTRINSIC_IMMUNE', 'CRRT_DIALYSIS']) assert.ok(await page.$(`[data-pathway="${code}"]`), code);
  assert.equal(await page.$$eval('.card table tbody tr', (x) => x.length), 6);
  await shot('v0.2-02-pathways.png', { fullPage: true });

  // 3) 应急医院：门禁 + 排序
  await page.click('[data-pathway="POSTRENAL_PCN_DJ"] [data-action="jump-hospitals"]');
  await page.waitForSelector('.hosp-card');
  await page.click('[data-action="filter-hosp-group"][data-group="onc_nephro"]');
  // eh-a5 未核能力，点设为首选 → 被拒
  await page.click('[data-action="set-hosp-primary"][data-hosp-id="eh-a5"]');
  let order = await page.$$eval('.hosp-card', (x) => x.map((c) => c.getAttribute('data-drag-hosp')));
  assert.deepEqual(order, ['eh-a4', 'eh-a5']);
  // 打勾后可设首选
  await page.click('input[data-action="toggle-hosp-verify"][data-hosp-id="eh-a5"]');
  await page.click('[data-action="set-hosp-primary"][data-hosp-id="eh-a5"]');
  order = await page.$$eval('.hosp-card', (x) => x.map((c) => c.getAttribute('data-drag-hosp')));
  assert.deepEqual(order, ['eh-a5', 'eh-a4']);
  // ↓ 调序
  await page.click('[data-action="move-hosp-down"][data-hosp-id="eh-a5"]');
  order = await page.$$eval('.hosp-card', (x) => x.map((c) => c.getAttribute('data-drag-hosp')));
  assert.deepEqual(order, ['eh-a4', 'eh-a5']);
  // 拖拽：nephro 组 eh-a2 拖到 eh-a1
  await page.click('[data-action="filter-hosp-group"][data-group="nephro_crrt"]');
  await page.dragAndDrop('[data-drag-hosp="eh-a2"]', '[data-drag-hosp="eh-a1"]');
  order = await page.$$eval('.hosp-card', (x) => x.map((c) => c.getAttribute('data-drag-hosp')));
  assert.deepEqual(order, ['eh-a2', 'eh-a1']);
  await page.click('[data-action="filter-hosp-group"][data-group="all"]');
  await shot('v0.2-03-emergency-hospitals.png', { fullPage: true });

  // 4) 统一评分：局部刷新不失焦
  await page.click('[data-care-sub="scores"]');
  await page.waitForSelector('#unified-score-form');
  assert.equal(await page.$$eval('.score-card', (x) => x.length), 3);
  const k = page.locator('#unified-score-form input[name="potassium"]');
  await k.click();
  await k.fill('');
  await k.type('6.4');
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.name);
  assert.equal(focused, 'potassium');
  assert.equal(await page.$eval('#score-live-badge', (b) => b.textContent.includes('未保存')), true);
  assert.ok((await page.textContent('#score-live-area')).includes('6.4 mmol/L'));
  await shot('v0.2-04-unified-scores.png', { fullPage: true });
  await page.click('[data-action="reset-unified-score"]');
  assert.equal(await page.inputValue('#unified-score-form input[name="potassium"]'), '5.6');

  // 5) 语音口述 → 保存并评分
  await page.click('[data-action="score-mode"][data-mode="voice"]');
  await page.click('[data-action="fill-voice-score-demo"]');
  await page.click('[data-action="parse-save-voice-score"]');
  await page.click('[data-action="score-mode"][data-mode="manual"]');
  assert.equal(await page.inputValue('#unified-score-form input[name="scr"]'), '268');
  assert.equal(await page.inputValue('#unified-score-form input[name="baselineScr"]'), '80');
  assert.equal(await page.inputValue('#unified-score-form input[name="urineCr"]'), '4.2');
  assert.equal(await page.inputValue('#unified-score-form select[name="sex"]'), 'F');
  const live = await page.textContent('#score-live-area');
  assert.ok(live.includes('落在 KDIGO 3 期阈值窗'), 'KDIGO 3');
  assert.ok(live.includes('命中 4 项急诊透析红旗'), 'red flags 4');
  await shot('v0.2-05-scores-after-voice.png', { fullPage: true });

  // 6) aki-b：无存值 → 待补
  await page.click('#btn-profile-switch');
  await page.click('[data-action="switch-profile"][data-key="aki-b"]');
  await page.click('[data-nav="care"]');
  await page.click('[data-care-sub="scores"]');
  assert.ok((await page.$$('.score-var.missing')).length >= 3);

  // 390px 无横向溢出
  await page.setViewportSize({ width: 390, height: 860 });
  for (const sub of ['pathways', 'hospitals', 'scores']) {
    await page.click(`[data-care-sub="${sub}"]`);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `${sub} 390px 溢出 ${ov}px`);
  }
  assert.deepEqual(errors, []);
  console.log('PASS probe-aki-v02: ER 5 宫格 · 4 路径+6 维表 · 门禁/↑↓/拖拽 · 局部刷新不失焦 · 语音解析 KDIGO3+红旗4 · 待补 · 390px 0 溢出 · 0 console error');
} finally {
  await browser.close();
}
