#!/usr/bin/node
/**
 * public/ 定点移植（小护肾宝 AkiPal 版）：复制 prototypes/v0.2 → 定点替换，不手抄。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'prototypes/v0.2');
export const OUT = join(ROOT, 'public');
const CHECK = process.argv.includes('--check');
export const FILES = [
  'index.html',
  'app.js',
  'style.css',
  'demo-data.js',
  'trial-match.js',
  'primer-data.js',
  'primer.js',
  'primer.css',
  'page-view.js',
  'page-view.css',
  'buttons-pill-system.css'
];

/* v0.2.0 版本/日期锚点：原型字面量必须与 VERSION 同步（字面量约定 B，check-version-literal 反查页面）。
   改版时先改 VERSION，再同步原型 index.html / app.js 三处字面量与下方 BUILD_DATE。 */
const VERSION = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
const VERSION_DISPLAY = `v${VERSION}`;
const BUILD_DATE = '2026-12-01';
const CHIP_ANCHOR = `aria-label="查看版本号">${VERSION_DISPLAY}</button>`;
const FOOT_ANCHOR = `<b id="footer-ver">${VERSION_DISPLAY}</b><em id="app-build">${BUILD_DATE}</em>`;
const APPINFO_ANCHOR = `var APP_INFO = { version: '${VERSION_DISPLAY}', build: '${BUILD_DATE}' };`;
const ER_BTN_ANCHOR = '<button type="button" class="pill-btn danger" id="btn-er-card" data-action="open-er-card">🚑 急诊医生接手卡</button>';

function sub(src, oldStr, newStr, label) {
  if (!src.includes(oldStr)) throw new Error(`migrate-public 替换未命中：${label}`);
  return src.replace(oldStr, () => newStr);
}

const BOOT_BLOCK = `
/* ── 开发版数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__";
  if (location.protocol === 'file:') return;
  var resolvedBase = (apiBase && apiBase !== "__" + "API_BASE__") ? apiBase : (location.pathname.indexOf('/aki') === 0 ? '/api/aki' : '');
  window.AKI_API_BASE = resolvedBase;
  fetch(resolvedBase + '/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (b) {
    if (!b || !b.profiles) return;
    var app = window.AKI_APP;
    if (b.snapshotMeta) window.DEMO_DATA.SNAPSHOT_META = b.snapshotMeta;
    if (Array.isArray(b.realSampleTrials)) window.DEMO_DATA.REAL_SAMPLE_TRIALS = b.realSampleTrials;
    if (app && app.state) {
      app.state.profiles = b.profiles;
      if (b.dataDir) {
        app.state.dataDir = b.dataDir;
        app.state.dataDirSource = b.dataDirPersisted ? 'sqlite' : 'host';
      }
      if (!app.state.profiles[app.state.activeProfileKey]) {
        var keys = Object.keys(app.state.profiles);
        if (keys.length) app.state.activeProfileKey = keys[0];
      }
      app.render();
    }
  }).catch(function (e) {
    console.warn('[aki] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e));
  });
})();`;

function transformHtml(html) {
  let out = sub(
    html,
    '<title>小护肾宝（AkiPal）· 急性肾损伤工作台</title>',
    '<title>小护肾宝（AkiPal）· 急性肾损伤工作台</title>\n  <meta name="robots" content="noindex,nofollow">',
    'noindex'
  );
  out = sub(out, CHIP_ANCHOR, CHIP_ANCHOR, `版本徽标锚点 ${VERSION_DISPLAY}`);
  out = sub(out, FOOT_ANCHOR, FOOT_ANCHOR, `页脚版本/日期锚点 ${VERSION_DISPLAY} ${BUILD_DATE}`);
  out = sub(out, ER_BTN_ANCHOR, ER_BTN_ANCHOR, '顶栏急诊医生接手卡按钮');
  out = sub(out, '<script>window.SHOW_STYLE_PICKER = true;</script>', '<script>window.SHOW_STYLE_PICKER = false;</script>', 'SHOW_STYLE_PICKER');
  out = sub(out, '  <script src="style-picker.js"></script>\n', '', 'remove style-picker.js');
  if (out.includes('style-picker.js') || out.includes('SHOW_STYLE_PICKER = true')) {
    throw new Error('migrate-public 断言失败：public/index.html 仍含风格选择器');
  }
  return out;
}

function transformApp(js) {
  sub(js, APPINFO_ANCHOR, APPINFO_ANCHOR, `APP_INFO 版本/日期锚点 ${VERSION_DISPLAY} ${BUILD_DATE}`);
  return js + BOOT_BLOCK;
}

export function expected(f) {
  const raw = readFileSync(join(SRC, f), 'utf8');
  if (f === 'index.html') return transformHtml(raw);
  if (f === 'app.js') return transformApp(raw);
  return raw;
}

function main() {
  mkdirSync(OUT, { recursive: true });
  for (const f of FILES) {
    const out = expected(f);
    const dest = join(OUT, f);
    if (CHECK) {
      const cur = readFileSync(dest, 'utf8');
      if (cur !== out) throw new Error(`public/${f} 与原型派生产物不一致，请运行 npm run build`);
    } else {
      writeFileSync(dest, out, 'utf8');
    }
  }
  console.log(CHECK ? 'PASS migrate-public --check' : `BUILT public/ (${FILES.length} files, SHOW_STYLE_PICKER=false)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
