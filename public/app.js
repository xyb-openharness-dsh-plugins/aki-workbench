/* 小护肾宝（AkiPal）· 急性肾损伤（AKI · CX-008）工作台 · 核心交互应用 */
(function (global) {
  'use strict';

  var APP_INFO = { version: 'v0.2.0', build: '2026-12-01' };
  var D = global.DEMO_DATA;
  var MAX_CHART_METRICS = 3;

  var ROUTES = ['dashboard', 'workup', 'metrics', 'timeline', 'care', 'clinical', 'mind', 'reports'];
  var ROUTE_LABELS = {
    dashboard: '看板',
    workup: 'KDIGO 与三因排查',
    metrics: '肾功与离散指标',
    timeline: '一图秀',
    care: '干预与双红线',
    clinical: '临床研究',
    mind: '照护与日记',
    reports: '报告与设置'
  };

  var HOME_EXACT = /^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i;
  var FORBIDDEN_DIR = /((Desktop|桌面)$|(Downloads?|下载(夹)?)$|^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/))/i;
  function isForbiddenDir(dir) {
    var clean = String(dir || '').trim().replace(/\/+$/, '');
    if (!clean || clean === '/') return true;
    return HOME_EXACT.test(clean) || FORBIDDEN_DIR.test(clean);
  }

  var state = {
    page: 'dashboard',
    clinicalSub: 'match',
    reportsSub: 'archive',
    mindSub: 'feel',
    careSub: 'routine',
    hospGroupFilter: 'all',
    editHospId: '',
    scoreMode: 'manual',
    scoreDraft: null,
    scoreSynced: true,
    voiceDraftText: '',
    dragHospId: null,
    erSummary: '',
    activeProfileKey: 'aki-a',
    profiles: D.clone(D.PROFILES),
    dataDir: '',
    dataDirSource: 'unmounted',
    selectedMetrics: ['scr', 'potassium', 'oliguria_flag'],
    showTxLane: true,
    flippedCards: {},
    expandedFolds: { 'ta-1': true, 'ta-2': true, 'tb-1': true, 'tb-2': true },
    pinnedPoint: null,
    searchKw: '',
    searchType: 'ALL',
    preferInterventionalOnly: false,
    dismissedTrials: {},
    importCandidates: [],
    lastBatchId: null,
    modalOpen: null
  };

  function apiBase() {
    var b = global.AKI_API_BASE;
    if (b === undefined || b === null) return null;
    return String(b).trim().replace(/\/$/, '');
  }

  async function apiGet(path) {
    var base = apiBase();
    if (base == null) return null;
    try {
      var res = await fetch(base + path, { headers: { Accept: 'application/json' } });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) return { ok: false, status: res.status, error: data.error || ('HTTP ' + res.status) };
      return Object.assign({ ok: true }, data);
    } catch (e) {
      return { ok: false, error: e.message || '网络请求失败' };
    }
  }

  async function apiPost(path, body) {
    var base = apiBase();
    if (base == null) return null;
    try {
      var res = await fetch(base + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body || {})
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) return { ok: false, status: res.status, error: data.error || ('HTTP ' + res.status) };
      return Object.assign({ ok: true }, data);
    } catch (e) {
      return { ok: false, error: e.message || '网络请求失败' };
    }
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast-root');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function currentProfile() {
    return state.profiles[state.activeProfileKey] || Object.values(state.profiles)[0];
  }

  function sharedOnly(list) {
    return (list || []).filter(function (x) { return !x.is_private; });
  }

  function openExternalUrl(url) {
    if (!url) return;
    var opened = null;
    try { opened = global.open(url, '_blank', 'noopener'); } catch (_) {}
    if (!opened && global.parent && global.parent !== global) {
      global.parent.postMessage({ type: 'aki:open-external', url: url }, '*');
    }
  }

  function sendAgentDraft(title, bodyText) {
    var p = currentProfile();
    var payload = {
      type: 'aki:agent-draft',
      title: title,
      profileKey: p.profileKey,
      profileName: p.name,
      draft: bodyText + '\n\n（注：已按隐私规则自动排除私密记录；以下内容仅作整理草稿，不自动发送，请由你确认后再发送。）'
    };
    global.dispatchEvent(new CustomEvent('aki:agent-draft', { detail: payload }));
    if (global.parent && global.parent !== global) {
      global.parent.postMessage(payload, '*');
    }
    toast('已生成 AI 沟通草稿：' + title);
  }

  /* Fritsch-Carlson 单调三次样条平滑曲线（仅用于 chartMode === 'line' 的数值指标） */
  function smoothPath(pts) {
    if (!pts || pts.length === 0) return '';
    if (pts.length === 1) return 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    if (pts.length === 2) {
      return 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1) +
        ' L ' + pts[1][0].toFixed(1) + ' ' + pts[1][1].toFixed(1);
    }
    var n = pts.length;
    var dx = [], dy = [], m = [];
    for (var i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1][0] - pts[i][0];
      dy[i] = pts[i + 1][1] - pts[i][1];
      m[i] = dx[i] !== 0 ? dy[i] / dx[i] : 0;
    }
    var t = [m[0]];
    for (var j = 1; j < n - 1; j++) {
      if (m[j - 1] * m[j] <= 0) {
        t[j] = 0;
      } else {
        var common = dx[j - 1] + dx[j];
        t[j] = (3 * common) / ((common + dx[j]) / m[j - 1] + (common + dx[j - 1]) / m[j]);
      }
    }
    t[n - 1] = m[n - 2];
    var d = 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var k = 0; k < n - 1; k++) {
      var h = dx[k] / 3;
      var cp1x = pts[k][0] + h;
      var cp1y = pts[k][1] + t[k] * h;
      var cp2x = pts[k + 1][0] - h;
      var cp2y = pts[k + 1][1] - t[k + 1] * h;
      d += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' +
        cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' +
        pts[k + 1][0].toFixed(1) + ' ' + pts[k + 1][1].toFixed(1);
    }
    return d;
  }

  function alertBadge(code, val) {
    if (code === 'scr') {
      if (val >= 176) return '<span class="pill danger">明显升高 · 核对肾科评估</span>';
      if (val > 104) return '<span class="pill warn">高于参考 · 对照基线</span>';
      return '<span class="pill ok">参考内</span>';
    }
    if (code === 'egfr') {
      if (val < 30) return '<span class="pill danger">eGFR<30 · 严格核对药量</span>';
      if (val < 60) return '<span class="pill warn">eGFR<60 · 核对经肾药调量</span>';
      return '<span class="pill ok">相对稳定</span>';
    }
    if (code === 'potassium') {
      if (val >= 5.5) return '<span class="pill danger">K⁺≥5.5 · 高钾限钾红线</span>';
      if (val > 5.1) return '<span class="pill warn">血钾偏高 · 控钾复查</span>';
      if (val < 3.5) return '<span class="pill warn">血钾偏低 · 核对电解质</span>';
      return '<span class="pill ok">参考内</span>';
    }
    if (code === 'urine_24h') {
      if (val < 400) return '<span class="pill danger">少尿红线 (<400 mL)</span>';
      if (val > 2500) return '<span class="pill warn">多尿期 · 核对补液与血钾</span>';
      return '<span class="pill ok">尿量平稳</span>';
    }
    if (code === 'hco3') {
      if (val < 20) return '<span class="pill warn">碳酸氢根偏低 · 关注酸碱</span>';
      return '<span class="pill ok">参考内</span>';
    }
    if (code === 'upcr') {
      if (val >= 500) return '<span class="pill warn">尿蛋白升高</span>';
      if (val >= 150) return '<span class="pill accent">轻度升高</span>';
      return '<span class="pill ok">参考内</span>';
    }
    if (code === 'oliguria_flag' || code === 'edema_score') {
      if (val >= 2) return '<span class="pill danger">离散预警节点</span>';
      if (val >= 1) return '<span class="pill warn">离散观察节点</span>';
      return '<span class="pill ok">离散平稳</span>';
    }
    return '<span class="pill">已记录</span>';
  }

  var NAV_ICONS = {
    dashboard: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    workup: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M11 8v6M8 11h6"/></svg>',
    metrics: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-5 4 4 8-9"/><path d="M16 7h4v4"/></svg>',
    timeline: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16h18"/><path d="M7 14c2-4 4 2 6-3s4-4 6-5"/></svg>',
    care: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 12h6M12 9v6"/><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
    clinical: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v5l4 9a2 2 0 0 1-1.8 3H6.8A2 2 0 0 1 5 17l4-9V3z"/></svg>',
    mind: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.5-9-9.5A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9 5.5C19 16.5 12 21 12 21z"/></svg>',
    reports: '<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>'
  };

  function renderNav() {
    var nav = document.getElementById('main-nav');
    if (!nav) return;
    nav.innerHTML = ROUTES.map(function (r) {
      var active = state.page === r;
      return '<button type="button" class="nav-btn' + (active ? ' active' : '') + '" data-nav="' + r + '" aria-current="' + (active ? 'page' : 'false') + '">' +
        (NAV_ICONS[r] || '') + '<span>' + esc(ROUTE_LABELS[r]) + '</span></button>';
    }).join('');
    var bc = document.getElementById('breadcrumb');
    if (bc) bc.textContent = ROUTE_LABELS[state.page] || '看板';
  }

  function updateChrome() {
    var p = currentProfile();
    var el = document.getElementById('top-status');
    var vc = document.getElementById('ver-chip');
    var fv = document.getElementById('footer-ver');
    if (vc) vc.textContent = APP_INFO.version;
    if (fv) fv.textContent = '版本 ' + APP_INFO.version + ' · 仅第①层事实与第②层解释';
    var isDirMounted = Boolean(state.dataDir);
    var dot = document.getElementById('dir-dot');
    var dotTxt = document.getElementById('dir-status-text');
    if (dot) dot.className = isDirMounted ? 'dot ok' : 'dot';
    if (dotTxt) dotTxt.textContent = isDirMounted ? '已激活' : '未挂载';

    var av = document.getElementById('profile-avatar');
    var pn = document.getElementById('profile-name');
    var pm = document.getElementById('profile-meta');
    if (av) av.textContent = (p.name || '患').charAt(0);
    if (pn) pn.textContent = p.name + '的资料';
    if (pm) pm.textContent = (p.tag || (p.meta && p.meta.stageLabel) || '档案') + ' · ' + (p.is_demo ? '模拟资料' : '自建真实');

    if (!el) return;
    var dirTxt = state.dataDir ? state.dataDir : '未挂载';
    var modeTxt = apiBase() != null ? '本机 SQLite 已连接' : '演示模式';
    el.textContent = '当前档案：' + p.name + ' · 目录：' + dirTxt + ' · ' + modeTxt;
  }

  function renderDashboard(p) {
    var reps = p.reports || [];
    var recentDocs = reps.slice(0, 4).map(function (r) {
      var title = r.title || '未命名材料';
      return '<tr><td>' + esc(title) + '</td><td>' + esc(r.date) + '</td><td>' + esc(r.type) +
        '</td><td><span class="pill ok">' + esc(r.status) + '</span></td>' +
        '<td><button type="button" class="btn sm" data-action="view-report" data-title="' + esc(title) + '">查看</button></td></tr>';
    }).join('');

    var demoTag = p.is_demo ? '<span class="pill warn">合成示例档案 · 不可删改</span>' : '<span class="pill ok">自建真实档案</span>';
    return '' +
      '<div class="demo-banner">' +
        '<span>' + esc(D.APP_INFO.notice) + '</span>' +
        demoTag +
      '</div>' +
      '<section class="hero">' +
        '<div>' +
          '<div class="hero-eyebrow">小护肾宝 AkiPal · 急性肾损伤（AKI · CX-008）</div>' +
          '<h1>' + esc(p.name) + '</h1>' +
          '<p>' + esc(p.meta.stageLabel) + ' · ' + esc(p.meta.subtypeNote) + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn primary" data-nav="metrics">肾功与翻转指标卡</button>' +
            '<button type="button" class="btn soft" data-nav="timeline">查看一图秀</button>' +
            '<button type="button" class="btn" data-primer-open data-primer-entry="status-card">疾病概要（?）</button>' +
            '<button type="button" class="btn" data-action="ask-ai-summary">带入 AI 沟通草稿</button>' +
          '</div>' +
          '<div data-style-picker style="margin-top:10px"></div>' +
        '</div>' +
        '<div class="hero-mascot">' +
          '<strong style="font-size:13.5px;color:var(--brand)">AKI 双安全红线</strong>' +
          '<span class="muted">1. 严禁自服 NSAIDs 止痛药 + 按 eGFR 核对药量</span>' +
          '<span class="muted">2. 少尿/高钾期（K⁺≥5.5）严格限钾防心律失常</span>' +
          '<span class="muted">3. 完整记录基线肌酐与肾前/肾性/肾后三因事实</span>' +
        '</div>' +
      '</section>' +
      '<div class="grid three" style="margin-bottom:16px">' +
        '<div class="card"><h3>KDIGO 要素与三因排查</h3><div style="font-size:22px;font-weight:700">' + (p.workups || []).length + ' 项</div><div class="muted">基线肌酐 · 肾前/肾性/肾后性排查台账</div></div>' +
        '<div class="card"><h3>肾功与离散指标节点</h3><div style="font-size:22px;font-weight:700">' + (p.labs || []).length + ' 条</div><div class="muted">SCr / eGFR / K⁺ / 24h 尿量 / 少尿水肿点</div></div>' +
        '<div class="card"><h3>待问医生清单</h3><div style="font-size:22px;font-weight:700">' + sharedOnly(p.questions).length + ' 条</div><div class="muted">已自动排除私密日记 · 一键带入 AI</div></div>' +
      '</div>' +
      '<div class="grid two">' +
        '<div class="card accent">' +
          '<h2>近期行动提示</h2>' +
          '<ul>' + (p.actionPlan || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<div class="card">' +
          '<h2>最近报告与导入记录</h2>' +
          '<div class="table-wrap"><table><thead><tr><th>材料名称</th><th>日期</th><th>类型</th><th>状态</th><th>操作</th></tr></thead><tbody>' + recentDocs + '</tbody></table></div>' +
        '</div>' +
      '</div>';
  }

  function renderWorkup(p) {
    var rows = (p.workups || []).map(function (w) {
      var cls = w.status === '已确认' ? 'ok' : 'warn';
      return '<tr><td>' + esc(w.date) + '</td><td>' + esc(w.category) + '</td><td><strong>' + esc(w.title) + '</strong></td><td>' + esc(w.result) + '</td><td><span class="pill ' + cls + '">' + esc(w.status) + '</span></td><td>' + esc(w.source) + '</td></tr>';
    }).join('');
    return '<div class="card" style="margin-bottom:14px">' +
      '<h2>新增 KDIGO 客观要素与肾前/肾性/肾后性三因排查记录</h2>' +
      '<form id="form-workup">' +
        '<div class="form-row">' +
          '<label class="field">日期<input name="date" type="date" value="2026-11-27" required /></label>' +
          '<label class="field">排查方向<select name="category"><option>KDIGO客观要素基线</option><option>三因排查·肾前性</option><option>三因排查·肾性随访</option><option>三因排查·肾后性梗阻</option><option>梗阻解除手术记录</option></select></label>' +
          '<label class="field">项目名称<input name="title" placeholder="例如：双肾输尿管超声 或 基线肌酐对照" required /></label>' +
          '<label class="field">状态<select name="status"><option>已确认</option><option>待确认</option></select></label>' +
        '</div>' +
        '<div class="form-row">' +
          '<label class="field">结果摘要（仅抄录客观报告原话，不作自动分期）<input name="result" placeholder="填写基线 SCr、积水情况、尿沉渣或用药暴露事实" required /></label>' +
          '<label class="field">来源机构<input name="source" placeholder="例如：肾内科/泌尿外科/超声科" value="本机录入" /></label>' +
        '</div>' +
        '<button type="submit" class="btn primary">保存排查记录</button>' +
      '</form></div>' +
      '<div class="card"><h2>KDIGO 客观要素与三因排查台账</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>日期</th><th>方向</th><th>项目</th><th>客观结果摘要</th><th>状态</th><th>来源</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  function renderMetrics(p) {
    var html = '<div class="card" style="margin-bottom:14px">' +
      '<h2>新增肾功能、血钾电解质、尿量及少尿/水肿离散节点（写库闭环）</h2>' +
      '<form id="form-lab"><div class="form-row">' +
      '<label class="field">指标<select name="code">' + D.METRIC_DEFS.map(function (m) {
        return '<option value="' + esc(m.code) + '">' + esc(m.title) + ' (' + esc(m.unit) + ')</option>';
      }).join('') + '</select></label>' +
      '<label class="field">数值<input name="value" type="number" step="0.01" required /></label>' +
      '<label class="field">日期<input name="date" type="date" value="2026-11-27" required /></label>' +
      '<label class="field">检测机构 / 场景<input name="org" value="本院检验科" required /></label>' +
      '</div><button type="submit" class="btn primary">保存指标记录</button></form></div>';

    D.METRIC_GROUPS.forEach(function (grp) {
      var defs = D.METRIC_DEFS.filter(function (m) { return m.group === grp.key; });
      var cards = defs.map(function (def) {
        var pts = (p.labs || []).filter(function (l) { return l.code === def.code; }).sort(function (a, b) {
          return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
        });
        var latest = pts[pts.length - 1];
        var prev = pts.length >= 2 ? pts[pts.length - 2] : null;
        var comparable = prev && latest && prev.org === latest.org && prev.unit === latest.unit;
        var deltaText = !latest ? '暂无记录' : (pts.length === 1 ? '单点样本' : (comparable ? ('较上次 ' + ((latest.value - prev.value) >= 0 ? '+' : '') + (latest.value - prev.value).toFixed(1) + ' ' + def.unit) : '跨机构样本（不直接相减）'));
        var badge = latest ? alertBadge(def.code, latest.value) : '';
        var pressed = state.flippedCards[def.code] ? 'true' : 'false';

        var backVisual = '<p class="mcard-note">' + esc(def.safetyNote) + '</p>';
        if (pts.length >= 2) {
          var vals = pts.map(function (x) { return x.value; });
          var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
          var span = mx - mn || 1;
          var coords = pts.map(function (x, i) {
            var sx = 10 + (i / (pts.length - 1)) * 160;
            var sy = 44 - ((x.value - mn) / span) * 32;
            return [sx, sy];
          });
          var geom = def.chartMode === 'dots'
            ? coords.map(function (c) {
                return '<line x1="' + c[0].toFixed(1) + '" y1="48" x2="' + c[0].toFixed(1) + '" y2="' + c[1].toFixed(1) + '" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="2 2" />' +
                  '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="3.5" fill="var(--accent)" />';
              }).join('')
            : '<path class="sp-line" d="' + smoothPath(coords) + '" />' +
              coords.map(function (c) { return '<circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="3" fill="var(--brand)" />'; }).join('');
          backVisual = '<svg class="spark" viewBox="0 0 180 54">' + geom + '</svg>' +
            '<p class="mcard-note">' + esc(def.safetyNote) + '</p>';
        }

        var extraMeta = latest && latest.drugNote ? (' · ' + latest.drugNote) : '';
        return '<button type="button" class="mcard" data-action="flip-card" data-code="' + esc(def.code) + '" aria-pressed="' + pressed + '">' +
          '<div class="mcard-inner">' +
            '<div class="mface flip-front">' +
              '<div class="mcard-head"><strong>' + esc(def.title) + '</strong>' + badge + '</div>' +
              '<div class="mval">' + (latest ? esc(latest.value) : '—') + ' <small>' + esc(def.unit) + '</small></div>' +
              '<div class="mmeta">参考：' + esc(def.refRange) + ' · ' + esc(deltaText) + esc(extraMeta) + '</div>' +
              '<div class="mmeta">点击翻转查看安全核对与趋势 ↻</div>' +
            '</div>' +
            '<div class="mface flip-back">' +
              '<div class="mcard-head"><strong>' + esc(def.shortTitle) + ' · 核对背板</strong><span class="pill">共 ' + pts.length + ' 点</span></div>' +
              backVisual +
              '<div class="mmeta">再次点击翻回正面 ↺</div>' +
            '</div>' +
          '</div>' +
        '</button>';
      }).join('');
      html += '<section style="margin-bottom:18px"><h2>' + esc(grp.title) + '</h2><p class="muted" style="margin-top:0">' + esc(grp.desc) + '</p><div class="mgrid">' + cards + '</div></section>';
    });
    return html;
  }

  function renderTimeline(p) {
    var selected = state.selectedMetrics.slice(0, MAX_CHART_METRICS);
    var CW = 960;
    var CH = 408;
    var padL = 62;
    var padR = 176; /* 硬要求：padR >= 168，完整保留右侧末端标签不截断 */
    var padT = 88;  /* 顶部独立 3 行错行治疗泳道保留区：开关泳道不改数值曲线 y 坐标 */
    var padB = 46;
    var PW = CW - padL - padR;
    var PH = CH - padT - padB;

    var allPts = (p.labs || []).filter(function (l) { return selected.indexOf(l.code) >= 0; });
    var dates = allPts.map(function (l) { return l.date; }).sort();
    var minD = dates[0] || '2026-09-25';
    var maxD = dates[dates.length - 1] || '2026-11-27';
    var t0 = Date.parse(minD) || Date.now();
    var t1 = Date.parse(maxD) || t0 + 86400000;
    var tSpan = Math.max(t1 - t0, 86400000);

    function xOf(dStr) {
      var t = Date.parse(dStr) || t0;
      return padL + ((t - t0) / tSpan) * PW;
    }

    var palette = ['#256b64', '#b45309', '#3b6ea5'];
    var gridLines = [0, 0.25, 0.5, 0.75, 1].map(function (f) {
      var y = padT + PH - f * PH;
      return '<line class="grid-line" x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (CW - padR) + '" y2="' + y.toFixed(1) + '" />';
    }).join('');

    var axisTicks = [minD, dates[Math.floor(dates.length / 2)] || minD, maxD].map(function (ds, idx) {
      var tx = idx === 0 ? padL : (idx === 2 ? (CW - padR) : (padL + PW / 2));
      var anchor = idx === 0 ? 'start' : (idx === 2 ? 'end' : 'middle');
      return '<text class="tick" x="' + tx.toFixed(1) + '" y="' + (padT + PH + 22) + '" text-anchor="' + anchor + '">' + esc(ds) + '</text>';
    }).join('');

    var txColors = { hydration: '#256b64', steroid: '#a8522d', stent: '#3b6ea5', crrt: '#7c3aed' };
    var txLayer = '';
    if (state.showTxLane) {
      txLayer = '<g class="tx-lane">' +
        (p.treatments || []).map(function (tr, idx) {
          var sx = Math.max(padL, xOf(tr.date));
          var lbl = tr.category || tr.title || '';
          var minBandW = Math.max(112, lbl.length * 12 + 18);
          var ex = Math.min(CW - padR, Math.max(sx + minBandW, xOf(tr.endDate || tr.date)));
          if (ex - sx < minBandW) sx = Math.max(padL, ex - minBandW);
          var rowY = 8 + (idx % 3) * 24;
          var fill = txColors[tr.kind] || '#256b64';
          return '<rect class="tx-band" x="' + sx.toFixed(1) + '" y="' + rowY + '" width="' + Math.max(minBandW, ex - sx).toFixed(1) + '" height="19" rx="5" fill="' + fill + '" />' +
            '<text class="tx-label" x="' + (sx + 7).toFixed(1) + '" y="' + (rowY + 13.5) + '">' + esc(lbl) + '</text>';
        }).join('') +
      '</g>';
    }

    var placedY = [];
    var seriesSvg = selected.map(function (code, idx) {
      var def = D.METRIC_DEFS.find(function (m) { return m.code === code; }) || { title: code, shortTitle: code, unit: '', chartMode: 'line' };
      var color = palette[idx % palette.length];
      var pts = (p.labs || []).filter(function (l) { return l.code === code; }).sort(function (a, b) {
        return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
      });
      if (!pts.length) return '';
      var vals = pts.map(function (x) { return x.value; });
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
      var span = mx - mn || 1;
      var coords = pts.map(function (pt) {
        var x = xOf(pt.date);
        var y = padT + PH - ((pt.value - mn) / span) * (PH - 22) - 11;
        return [x, y, pt];
      });
      var isDots = def.chartMode === 'dots';
      var pathEl = (!isDots && coords.length >= 2)
        ? '<path class="line" data-code="' + esc(code) + '" d="' + smoothPath(coords) + '" stroke="' + color + '" />'
        : '';
      var dots = coords.map(function (c, i) {
        var stem = isDots
          ? '<line class="dot-stem" x1="' + c[0].toFixed(1) + '" y1="' + (padT + PH).toFixed(1) + '" x2="' + c[0].toFixed(1) + '" y2="' + c[1].toFixed(1) + '" stroke="' + color + '" />'
          : '';
        var label = '';
        if (i === coords.length - 1) {
          var lx = CW - padR + 10;
          var ly = Math.min(padT + PH - 6, Math.max(padT + 16, c[1] + 4));
          while (placedY.some(function (py) { return Math.abs(py - ly) < 22; })) {
            ly -= 22;
            if (ly < padT + 16) ly = padT + 16 + placedY.length * 22;
          }
          placedY.push(ly);
          var fullLabel = (def.shortTitle || def.title) + ' ' + c[2].value + ' ' + (def.unit || '');
          label = '<line x1="' + (c[0] + 6).toFixed(1) + '" y1="' + c[1].toFixed(1) + '" x2="' + (lx - 4).toFixed(1) + '" y2="' + (ly - 4).toFixed(1) + '" stroke="' + color + '" stroke-width="1" stroke-dasharray="2 2" opacity="0.6" />' +
            '<text class="delta-tag" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" fill="' + color + '">' + esc(fullLabel) + '</text>';
        }
        return stem + '<circle class="pt" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + (isDots ? '5.5' : '5') + '" fill="' + color + '" data-action="pin-point" data-id="' + esc(c[2].id) + '" />' + label;
      }).join('');
      return '<g class="' + (isDots ? 'discrete-group' : 'curve-group') + '">' + pathEl + dots + '</g>';
    }).join('');

    var checkboxes = D.METRIC_DEFS.map(function (m) {
      var chk = selected.indexOf(m.code) >= 0 ? 'checked' : '';
      var modeHint = m.chartMode === 'dots' ? '（离散点）' : '';
      return '<label class="chart-check-item"><input type="checkbox" class="metric-toggle" value="' + esc(m.code) + '" ' + chk + ' />' + esc(m.shortTitle + modeHint) + '</label>';
    }).join('');

    var pinnedHtml = '';
    if (state.pinnedPoint) {
      var pt = (p.labs || []).find(function (l) { return l.id === state.pinnedPoint; });
      if (pt) {
        pinnedHtml = '<div class="card accent" style="margin-top:12px"><strong>已固定节点：</strong>' +
          esc(pt.code.toUpperCase() + ' = ' + pt.value + ' ' + pt.unit + '（' + pt.date + ' · ' + pt.org + ' · 来源：' + pt.source + (pt.drugNote ? ' · ' + pt.drugNote : '') + '）') +
          ' <button type="button" class="btn sm" data-nav="metrics">回源查看指标卡</button></div>';
      }
    }

    return '<div class="card" style="margin-bottom:12px">' +
      '<h2>一图秀 · 血肌酐/eGFR/血钾曲线与少尿/水肿离散点归一化时间轴</h2>' +
      '<p class="muted">每条数值曲线按全期 min/max 独立归一化；少尿警报与水肿节点采用离散点模式（chartMode: dots）不强行连线；右侧留白充足（padR=176）完整展示末端读数；开关顶部水化/激素/双 J 管/CRRT 泳道不改变曲线坐标。</p>' +
      '<div class="chart-controls">' + checkboxes + '</div>' +
      '<label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600">' +
        '<input type="checkbox" id="toggle-tx-lane" ' + (state.showTxLane ? 'checked' : '') + ' /> 显示顶部水化 / 激素 / 双 J 管 / CRRT 治疗泳道（开关不改变数值曲线坐标）' +
      '</label>' +
      '</div>' +
      '<div class="chart-wrap">' +
        '<svg class="chart" id="timeline-svg" viewBox="0 0 ' + CW + ' ' + CH + '" role="img" aria-label="AKI 多指标与离散症状时间轴">' +
          gridLines +
          '<line class="axis" x1="' + padL + '" y1="' + (padT + PH) + '" x2="' + (CW - padR) + '" y2="' + (padT + PH) + '" />' +
          axisTicks + txLayer + seriesSvg +
        '</svg>' +
      '</div>' + pinnedHtml;
  }

  function renderCare(p) {
    if (state.careSub === 'pathways') return careSubnav() + renderPathways(p);
    if (state.careSub === 'hospitals') return careSubnav() + renderEmergencyHospitals(p);
    if (state.careSub === 'scores') return careSubnav() + renderUnifiedScores(p);
    return careSubnav() + renderCareRoutine(p);
  }

  function renderCareRoutine(p) {
    var folds = (p.treatments || []).map(function (t) {
      var open = Boolean(state.expandedFolds[t.id]);
      return '<div class="fold-card">' +
        '<button type="button" class="fold-head" data-action="toggle-fold" data-id="' + esc(t.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
          '<span>' + esc(t.date + ' · ' + t.title) + '</span>' +
          '<span class="pill accent">' + esc(t.status) + (open ? ' ▲' : ' ▼') + '</span>' +
        '</button>' +
        '<div class="fold-body" ' + (open ? '' : 'hidden') + '>' +
          '<p><strong>类别：</strong>' + esc(t.category) + ' · <strong>机构：</strong>' + esc(t.org) + '</p>' +
          '<p>' + esc(t.detail) + '</p>' +
          '<p class="muted">安全核对提醒：' + esc(t.safetyNote || 'AKI 期严禁自服 NSAIDs 止痛药并按 eGFR 核对药量；少尿/高钾期严格限钾防心律失常；具体方案请与主诊医生确认。') + '</p>' +
        '</div>' +
      '</div>';
    }).join('');

    var qRows = sharedOnly(p.questions).map(function (q) {
      return '<li><strong>' + esc(q.date || '待问') + '</strong>：' + esc(q.text) + ' <span class="pill">' + esc(q.answered ? '已沟通' : '待提问') + '</span></li>';
    }).join('');

    return '<div class="grid two">' +
      '<div class="card"><h2>水化、激素、双 J 管与 CRRT 干预折叠卡（32 号规范）</h2>' + folds +
        '<form id="form-treatment" style="margin-top:12px">' +
          '<div class="form-row">' +
            '<label class="field">干预/随访事件<input name="title" required placeholder="例如：泼尼松减量复评 或 双 J 管更换预约" /></label>' +
            '<label class="field">开始日期<input name="date" type="date" value="2026-11-27" required /></label>' +
          '</div>' +
          '<label class="field" style="margin-bottom:8px">说明<input name="detail" required placeholder="记录水化量、激素剂量、双 J 管在位情况或 CRRT 评估记录" /></label>' +
          '<button type="submit" class="btn primary">保存干预/随访事件</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h2>肾科/肿瘤科就诊待问清单（自动排除私密记录）</h2>' +
        '<ul>' + (qRows || '<li class="muted">暂无待问问题</li>') + '</ul>' +
        '<form id="form-question" style="margin-top:10px">' +
          '<label class="field" style="margin-bottom:8px">新增待问医生问题<input name="text" required placeholder="例如：当前 eGFR 下抗菌药或止痛药需要怎样调整剂量？" /></label>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="submit" class="btn primary">保存问题</button>' +
            '<button type="button" class="btn soft" data-action="ask-ai-questions">带入 AI 对话草稿</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  }

  function renderClinical(p) {
    var pool = D.FICTIONAL_TRIALS.concat(D.REAL_SAMPLE_TRIALS || []);
    var meta = D.SNAPSHOT_META || {};
    var poolHeader = '<div class="card" style="margin-bottom:12px">' +
      '<strong>候选池口径声明：</strong>已载 ' + pool.length + ' 条（含 ' + D.FICTIONAL_TRIALS.length + ' 条示例）/ 快照 ' + (meta.recordCount || 0) + ' 条 · 相关 ' + (meta.relevant || 0) + ' 条 · 非全库扫描 · 快照日期 ' + esc(meta.snapshotDate || '未采集') + ' · 登记状态未核实，以官方登记页为准。' +
    '</div>';

    var subtabs = '<nav class="subnav" role="tablist" aria-label="临床研究子页面">' +
      [['match', '③ 登记字段匹配'], ['search', '② 条件检索'], ['saved', '④ 收藏与跟进']].map(function (item) {
        var isSel = state.clinicalSub === item[0];
        return '<button type="button" role="tab" aria-selected="' + isSel + '" class="subnav-btn' + (isSel ? ' active' : '') + '" data-clinical-sub="' + item[0] + '">' + item[1] + '</button>';
      }).join('') +
    '</nav>';

    if (state.clinicalSub === 'match') {
      var profileCard = '<div class="card accent" style="margin-bottom:12px">' +
        '<h3>① 已确认建档字段（仅用已确认档案字段参与对照，待确认按 0 计）</h3>' +
        '<p class="muted">记录摘要：' + esc(p.meta.conditionNote || '待确认') + ' ｜ KDIGO 客观要素：' + esc(p.meta.kdigoFacts || '待确认') + ' ｜ 三因排查：' + esc(p.meta.etiologyTriad || '待确认') + '</p>' +
        '<label style="font-size:12.5px"><input type="checkbox" id="pref-interventional" ' + (state.preferInterventionalOnly ? 'checked' : '') + ' /> 偏好干预性研究排前（仅影响排序，不改变符合度分数）</label>' +
      '</div>';

      var facts = {
        conditionNote: p.meta.conditionNote,
        kdigoFacts: p.meta.kdigoFacts,
        etiologyTriad: p.meta.etiologyTriad,
        preferInterventional: p.meta.preferInterventional
      };

      var scored = pool.filter(function (t) { return !state.dismissedTrials[t.trialKey]; }).map(function (t) {
        return { trial: t, res: global.TrialMatch.matchTrial(facts, t) };
      });
      if (state.preferInterventionalOnly) {
        scored.sort(function (a, b) {
          var ai = /interventional/i.test(a.trial.studyType) ? 0 : 1;
          var bi = /interventional/i.test(b.trial.studyType) ? 0 : 1;
          return ai - bi;
        });
      }

      var cards = scored.map(function (item) {
        var t = item.trial, r = item.res;
        var isExcluded = r.tier === '硬性条件不满足';
        var scoreVal = r.pct === null ? '待补充' : (r.pct + '%');
        var evHtml = r.evidence.map(function (ev) {
          var icon = ev.status === 'match' ? '✓' : (ev.status === 'mismatch' ? '✕' : '?');
          return '<li><strong>' + icon + ' ' + esc(ev.label) + '</strong>：记录里是「' + esc(ev.patientValue) + '」（' + esc(ev.source) + '）· 条件要求：' + esc(ev.requirement) + '</li>';
        }).join('');
        var isSaved = (p.savedTrials || []).some(function (s) { return s.trialKey === t.trialKey; });
        return '<div class="trial-card">' +
          '<div class="trial-head">' +
            '<div class="score-box' + (isExcluded ? ' excluded' : '') + '"><div class="score">' + esc(scoreVal) + '</div><div class="score-sub">登记字段符合度 · ' + esc(r.tierLabel) + '</div></div>' +
            '<div style="flex:1;min-width:220px">' +
              '<strong>' + esc(t.title) + '</strong>' +
              '<div class="denom">' + esc(r.denomText) + '</div>' +
              '<div class="muted">' + esc(t.studyType + ' · ' + (t.status || t.statusNote || '状态未核实') + ' · ' + (t.country || '未标注')) + '</div>' +
            '</div>' +
          '</div>' +
          '<ul style="margin:6px 0 8px;padding-left:18px;font-size:12.5px">' + evHtml + '</ul>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn sm primary" data-action="save-trial" data-key="' + esc(t.trialKey) + '">' + (isSaved ? '已收藏' : '收藏并跟进') + '</button>' +
            '<button type="button" class="btn sm" data-action="ask-ai-trial" data-key="' + esc(t.trialKey) + '">带入 AI 就诊提问</button>' +
            '<button type="button" class="btn sm" data-action="open-url" data-url="' + esc(t.sourceUrl) + '">官方登记页 ↗</button>' +
            '<button type="button" class="btn sm" data-action="dismiss-trial" data-key="' + esc(t.trialKey) + '">忽略此条</button>' +
          '</div>' +
        '</div>';
      }).join('');
      return poolHeader + subtabs + profileCard + cards;
    }

    if (state.clinicalSub === 'search') {
      var kw = state.searchKw.trim().toLowerCase();
      var filtered = pool.filter(function (t) {
        if (state.searchType !== 'ALL' && t.studyType !== state.searchType) return false;
        if (!kw) return true;
        return (t.title + ' ' + t.trialKey + ' ' + (t.country || '')).toLowerCase().indexOf(kw) >= 0;
      });
      return poolHeader + subtabs +
        '<div class="card" style="margin-bottom:12px"><div class="form-row">' +
          '<label class="field">关键词<input id="trial-kw" value="' + esc(state.searchKw) + '" placeholder="例如：Acute Kidney Injury / Cisplatin / CRRT / Biomarker" /></label>' +
          '<label class="field">研究类型<select id="trial-type"><option value="ALL"' + (state.searchType === 'ALL' ? ' selected' : '') + '>全部</option><option value="Interventional"' + (state.searchType === 'Interventional' ? ' selected' : '') + '>Interventional</option><option value="Observational"' + (state.searchType === 'Observational' ? ' selected' : '') + '>Observational</option></select></label>' +
        '</div></div>' +
        filtered.map(function (t) {
          return '<div class="trial-card"><strong>' + esc(t.title) + '</strong><div class="muted">' + esc(t.trialKey + ' · ' + t.studyType + ' · ' + (t.status || t.statusNote || '未核实')) + '</div></div>';
        }).join('');
    }

    var saved = p.savedTrials || [];
    return poolHeader + subtabs + (saved.length ? saved.map(function (s) {
      return '<div class="trial-card"><strong>' + esc(s.title || s.trialKey) + '</strong><div class="muted">' + esc(s.trialKey + ' · 收藏于 ' + (s.savedAt || s.savedOn || '')) + '</div></div>';
    }).join('') : '<div class="card"><p class="muted">暂无收藏的临床研究，请在「③ 登记字段匹配」中点击收藏。</p></div>');
  }

  function renderMind(p) {
    var subtabs = '<nav class="subnav" role="tablist" aria-label="照护与日记子页面">' +
      [['feel', '随访手记（含私密边界）'], ['coping', 'AKI 双红线与居家照护']].map(function (item) {
        var isSel = state.mindSub === item[0];
        return '<button type="button" role="tab" aria-selected="' + isSel + '" class="subnav-btn' + (isSel ? ' active' : '') + '" data-mind-sub="' + item[0] + '">' + item[1] + '</button>';
      }).join('') +
    '</nav>';

    if (state.mindSub === 'feel') {
      var list = (p.journal || p.mind || []).map(function (j) {
        return '<li><strong>' + esc(j.date) + '</strong>（' + esc(j.mood || j.role || '记录') + '）' + (j.is_private ? '<span class="pill warn">仅自己可见·不进AI</span>' : '<span class="pill ok">可共享</span>') + '<p style="margin:4px 0">' + esc(j.note || j.text || '') + '</p></li>';
      }).join('');
      return subtabs + '<div class="grid two">' +
        '<div class="card"><h2>记录今日出入量、水肿体感与居家情绪</h2>' +
          '<form id="form-journal">' +
            '<div class="form-row">' +
              '<label class="field">状态<select name="mood"><option>稳步回落</option><option>平稳恢复</option><option>尿量或水肿波动</option><option>需要沟通</option></select></label>' +
              '<label class="field">隐私边界<select name="is_private"><option value="0">允许整理到就诊草稿</option><option value="1">私密仅自己可见</option></select></label>' +
            '</div>' +
            '<label class="field" style="margin-bottom:8px">内容<textarea name="note" rows="3" required placeholder="记录 24h 饮水与尿量、下肢浮肿变化、激素期间血糖血压或想单独保留的感受"></textarea></label>' +
            '<button type="submit" class="btn primary">保存手记</button>' +
          '</form>' +
        '</div>' +
        '<div class="card"><h2>历史手记</h2><ul>' + (list || '<li class="muted">暂无记录</li>') + '</ul></div>' +
      '</div>';
    }

    return subtabs + '<div class="card"><h2>AKI 居家安全双红线与日常照护清单</h2>' +
      '<ul>' +
        '<li><strong>红线一：严禁自服 NSAIDs 止痛药并按 eGFR 核对药量</strong>：切勿自行购买或服用布洛芬、双氯芬酸、塞来昔布、复方感冒药中含有的非甾体抗炎成分及不明成分草药；任何抗菌药、化疗药或增强造影前，主动提供最新 SCr 与 eGFR 请医生/临床药师核对剂量。</li>' +
        '<li><strong>红线二：少尿与高钾期严格限钾防心律失常</strong>：若 24h 尿量 <400 mL 或血钾 ≥5.5 mmol/L，严格避开香蕉、橙汁、土豆、番茄浓汁、菌菇、坚果与低钠代盐；出现心悸、胸闷、口周麻木或四肢沉重无力须立即急诊查心电图与血钾。</li>' +
        '<li><strong>居家量杯记出入量与晨起体重</strong>：每天固定晨起排尿后称重，记录饮水量与尿量；若体重 48 小时内骤增 ≥2 kg 或突发少尿、呼吸困难，立即联系肾科评估。</li>' +
        '<li><strong>双 J 管与激素随访纪律</strong>：双 J 管留置者牢记每 3 个月复查超声/换管节点；ICI-AIN 激素治疗者记录血压与空腹血糖，减量节奏务必遵肾科与肿瘤科医嘱。</li>' +
      '</ul></div>';
  }

  function renderReports(p) {
    var subtabs = '<nav class="subnav" role="tablist" aria-label="报告与设置子页面">' +
      [['archive', '资料档案'], ['import', 'MinerU 导入解析'], ['settings', '目录与设置']].map(function (item) {
        var isSel = state.reportsSub === item[0];
        return '<button type="button" role="tab" aria-selected="' + isSel + '" class="subnav-btn' + (isSel ? ' active' : '') + '" data-reports-sub="' + item[0] + '">' + item[1] + '</button>';
      }).join('') +
    '</nav>';

    if (state.reportsSub === 'archive') {
      var reps = p.reports || [];
      var rows = reps.map(function (r) {
        return '<tr><td>' + esc(r.title || '未命名') + '</td><td>' + esc(r.date) + '</td><td>' + esc(r.type) + '</td><td><span class="pill ok">' + esc(r.status) + '</span></td></tr>';
      }).join('');
      return subtabs + '<div class="card"><h2>已归档报告</h2><div class="table-wrap"><table><thead><tr><th>文件名</th><th>日期</th><th>类型</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    }

    if (state.reportsSub === 'import') {
      var candHtml = state.importCandidates.length ? state.importCandidates.map(function (c, i) {
        return '<tr><td>' + esc(c.metricCode || c.code || '指标') + '</td><td>' + esc(c.valueRaw || c.value || '') + ' ' + esc(c.unitRaw || '') + '</td><td>' + esc(c.occurredAt || c.date || '') + '</td><td><input type="checkbox" class="cand-pick" data-idx="' + i + '" checked /></td></tr>';
      }).join('') : '<tr><td colspan="4" class="muted">上传肾功/电解质化验单、泌尿系超声或出院小结 PDF 后，解析候选将在此展示（核对后再入库）。</td></tr>';

      return subtabs + '<div class="card" style="margin-bottom:14px">' +
        '<h2>MinerU 六部件报告解析（单文件上限 32MB · 本地文本/云端双通道）</h2>' +
        '<p class="muted">支持 TXT/CSV/MD 本地零上传抽取及 PDF/图片 MinerU 云解析；Token 仅落本机 0600 密钥文件。</p>' +
        '<form id="form-upload">' +
          '<input type="file" id="upload-file" accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.csv" /> ' +
          '<button type="submit" class="btn primary">上传并解析</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h2>解析候选池（核对前不入事实层）</h2>' +
        '<div class="table-wrap"><table><thead><tr><th>项目</th><th>提取值</th><th>日期</th><th>确认</th></tr></thead><tbody>' + candHtml + '</tbody></table></div>' +
        (state.importCandidates.length ? '<button type="button" class="btn primary" data-action="commit-import" style="margin-top:10px">确认入库</button>' : '') +
      '</div>';
    }

    return subtabs + '<div class="card">' +
      '<h2>本机数据目录与系统设置</h2>' +
      '<p>当前数据目录：<code>' + esc(state.dataDir || '未挂载（演示内存模式）') + '</code></p>' +
      '<p class="muted">安全拒绝清单：禁止选择主目录（/Users/...）、桌面（Desktop）、下载根目录（Downloads）或 /tmp 临时目录。</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
        '<button type="button" class="btn soft" data-action="native-pick-dir">通过浏览器/宿主选择目录</button>' +
      '</div>' +
      '<form id="form-datadir">' +
        '<div class="form-row"><label class="field">指定专用资料子目录路径<input name="dir" value="' + esc(state.dataDir || '') + '" placeholder="/Users/yourname/aki-records" /></label></div>' +
        '<button type="submit" class="btn primary">挂载数据目录</button>' +
      '</form>' +
    '</div>';
  }

  /* ── v0.2.0 · 4 路径对比 / 应急医院 TOP 1–3 / 统一评分实时试算 / 急诊接手卡 ── */
  var CARE_SUBS = [
    ['routine', '干预与待问'],
    ['pathways', '4 路径对比管理'],
    ['hospitals', '应急医院和医生'],
    ['scores', '统一评分实时试算']
  ];

  function emergencyHospitalGroups() {
    return D.EMERGENCY_HOSPITAL_GROUPS || [
      { key: 'nephro_crrt', label: '肾内科与急诊 CRRT 血透室组', capability: '24h 急诊血液透析或床旁 CRRT' },
      { key: 'uro_pcn', label: '泌尿外科双 J 管与超声介入 PCN 组', capability: '急诊双 J 管置换或超声引导 PCN' },
      { key: 'onc_nephro', label: '肿瘤肾病药物调整组', capability: '肿瘤药物与肾毒性药剂量核对' }
    ];
  }

  function groupOf(key) {
    var gs = emergencyHospitalGroups();
    for (var i = 0; i < gs.length; i++) if (gs[i].key === key) return gs[i];
    return { key: key, label: key || '未分组', capability: '' };
  }

  function ensureEmergencyHospitals(p) {
    if (!Array.isArray(p.emergencyHospitals)) p.emergencyHospitals = [];
    return p.emergencyHospitals;
  }

  function byRank(a, b) { return Number(a.rank || 99) - Number(b.rank || 99); }

  function groupHospitals(p, groupKey) {
    return ensureEmergencyHospitals(p).filter(function (h) {
      return !groupKey || groupKey === 'all' || h.group === groupKey;
    }).slice().sort(function (a, b) {
      if (groupKey === 'all' && a.group !== b.group) {
        var order = emergencyHospitalGroups().map(function (g) { return g.key; });
        return order.indexOf(a.group) - order.indexOf(b.group);
      }
      return byRank(a, b);
    });
  }

  function normalizeGroupRanks(p, groupKey) {
    ensureEmergencyHospitals(p).filter(function (h) { return h.group === groupKey; })
      .sort(byRank).forEach(function (h, i) { h.rank = i + 1; });
  }

  function findHospital(p, id) {
    var list = ensureEmergencyHospitals(p);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function persistEmergencyHospitals(p, msg) {
    renderMain();
    if (msg) toast(msg);
    return apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/emergency_hospitals', { hospitals: ensureEmergencyHospitals(p) });
  }

  function careSubnav() {
    return '<nav class="subnav" role="tablist" aria-label="干预与双红线子页面">' +
      CARE_SUBS.map(function (item) {
        var isSel = state.careSub === item[0];
        return '<button type="button" role="tab" aria-selected="' + isSel + '" class="subnav-btn' + (isSel ? ' active' : '') + '" data-care-sub="' + item[0] + '">' + item[1] + '</button>';
      }).join('') +
    '</nav>';
  }

  function hospitalLine(h) {
    var top1 = Number(h.rank) === 1 && Boolean(h.capabilityVerified);
    return '<li>' + (top1 ? '<span class="pill ok">🏠❤️ 首选送医</span> ' : '<span class="pill">TOP ' + esc(h.rank) + '</span> ') +
      '<strong>' + esc(h.name) + '</strong> · ' + esc(h.dept || '') + (h.doctor ? ' · ' + esc(h.doctor) : '') + (h.phone ? ' · ' + esc(h.phone) : '') +
      (h.capabilityVerified ? ' <span class="pill ok">✓ 能力已核</span>' : ' <span class="pill warn">⚠️ 未核能力</span>') +
    '</li>';
  }

  function renderPathways(p) {
    var pathways = D.AKI_INTERVENTION_PATHWAYS || [];
    var cards = pathways.map(function (pw) {
      var hs = groupHospitals(p, pw.linkedGroup).slice(0, 3);
      return '<article class="pathway-card" data-pathway="' + esc(pw.code) + '">' +
        '<div class="pw-head"><div><span class="pill accent">' + esc(pw.badge) + ' · ' + esc(pw.code) + '</span><h3>' + esc(pw.title) + '</h3><p>' + esc(pw.subtitle) + '</p></div>' +
          '<button type="button" class="btn sm soft" data-action="jump-hospitals" data-group="' + esc(pw.linkedGroup) + '">管理关联医院 →</button></div>' +
        '<div class="pw-cols">' +
          '<div><strong>关键安全提醒</strong><ul class="pw-list">' + (pw.reminders || []).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></div>' +
          '<div><strong>复诊待问医生</strong><ul class="pw-list">' + (pw.doctorQuestions || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul></div>' +
        '</div>' +
        '<div class="pw-hosp-box"><strong>路径关联 TOP 1–3 应急医院和医生 · ' + esc(groupOf(pw.linkedGroup).label) + '</strong>' +
          (hs.length ? '<ul class="pw-hosp-list">' + hs.map(hospitalLine).join('') + '</ul>' : '<p class="muted">该救治组暂未登记应急医院，点右上角「管理关联医院」配置 TOP 1–3。</p>') +
        '</div>' +
      '</article>';
    }).join('');

    var dims = [
      ['indication', '适用情形与急症边界'],
      ['safetyRule', '双红线与禁忌核对'],
      ['labThreshold', '关键检验阈值（参考窗）'],
      ['renalRule', '肾功与尿量观察要点'],
      ['durationWindow', '疗程与时间窗'],
      ['monitoringKey', '核心监测指标']
    ];
    var table = '<div class="table-wrap"><table><thead><tr><th>对比维度</th>' +
      pathways.map(function (pw) { return '<th>' + esc(pw.title) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      dims.map(function (d) {
        return '<tr><td><strong>' + esc(d[1]) + '</strong></td>' + pathways.map(function (pw) { return '<td>' + esc((pw.dims && pw.dims[d[0]]) || '—') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';

    return '<div class="card">' +
      '<h2>AKI 四大处置路径管理卡（联动应急医院 TOP 1–3）</h2>' +
      '<p class="muted">覆盖肾前性扩容与停肾毒药、肾后性梗阻双 J 管/PCN、肾实质/免疫性肾炎与急诊 CRRT 透析四条路径；仅作结构化对照与就诊准备，处置选择由肾科、泌尿外科与肿瘤科医生决定。</p>' +
      '<div class="pathway-grid">' + cards + '</div>' +
      '<h3 class="sub-h3">四大路径 6 维对比表</h3>' + table +
    '</div>';
  }

  function renderEmergencyHospitals(p) {
    var filter = state.hospGroupFilter || 'all';
    var all = ensureEmergencyHospitals(p);
    var pills = '<div class="hosp-filter-bar">' +
      '<button type="button" class="chk-pill' + (filter === 'all' ? ' on' : '') + '" data-action="filter-hosp-group" data-group="all">全部救治组（' + all.length + '）</button>' +
      emergencyHospitalGroups().map(function (g) {
        var cnt = all.filter(function (h) { return h.group === g.key; }).length;
        return '<button type="button" class="chk-pill' + (filter === g.key ? ' on' : '') + '" data-action="filter-hosp-group" data-group="' + esc(g.key) + '">' + esc(g.label) + '（' + cnt + '）</button>';
      }).join('') +
    '</div>';

    var cards = groupHospitals(p, filter).map(function (h) {
      var verified = Boolean(h.capabilityVerified);
      var top1 = Number(h.rank) === 1 && verified;
      var g = groupOf(h.group);
      return '<div class="hosp-card' + (top1 ? ' primary' : '') + '" draggable="true" data-drag-hosp="' + esc(h.id) + '">' +
        '<div class="hosp-top">' +
          '<div class="hosp-title-wrap">' +
            '<span class="pill ' + (top1 ? 'ok' : '') + '">' + (top1 ? '🏠❤️ 首选送医 · TOP 1' : 'TOP ' + esc(h.rank || '—') + (Number(h.rank) === 1 ? ' · 待核能力' : '')) + '</span>' +
            '<span class="pill accent">' + esc(g.label) + '</span>' +
            '<h4>' + esc(h.name) + '</h4>' +
          '</div>' +
          '<div class="hosp-actions">' +
            '<button type="button" class="btn sm" data-action="move-hosp-up" data-hosp-id="' + esc(h.id) + '" title="上移" aria-label="上移">↑</button>' +
            '<button type="button" class="btn sm" data-action="move-hosp-down" data-hosp-id="' + esc(h.id) + '" title="下移" aria-label="下移">↓</button>' +
            '<button type="button" class="btn sm" data-action="set-hosp-primary" data-hosp-id="' + esc(h.id) + '">❤️ 设为首选</button>' +
            '<button type="button" class="btn sm" data-action="edit-emerg-hospital" data-hosp-id="' + esc(h.id) + '">编辑</button>' +
            '<button type="button" class="btn sm" data-action="del-emerg-hospital" data-hosp-id="' + esc(h.id) + '">删除</button>' +
          '</div>' +
        '</div>' +
        '<div class="hosp-meta">' +
          '<span>科室：<b>' + esc(h.dept || '—') + '</b></span>' +
          '<span>对接医生/团队：<b>' + esc(h.doctor || '—') + '</b></span>' +
          '<span>电话：<b>' + esc(h.phone || '—') + '</b></span>' +
          '<span>距家：<b>' + (h.distanceKm != null && h.distanceKm !== '' ? esc(h.distanceKm) + ' km' : '—') + '</b></span>' +
        '</div>' +
        (h.note ? '<p class="hosp-note">' + esc(h.note) + '</p>' : '') +
        '<div class="hosp-gate">' +
          '<label class="chk-pill' + (verified ? ' on' : '') + '">' +
            '<input type="checkbox" data-action="toggle-hosp-verify" data-hosp-id="' + esc(h.id) + '"' + (verified ? ' checked' : '') + ' />' +
            '<span>🔒 防送错医院救治能力强制打勾门禁：已电话核实具备「' + esc(g.capability || g.label) + '」</span>' +
          '</label>' +
          (verified ? '<span class="pill ok">✓ 能力已核实</span>' : '<span class="pill warn">⚠️ 未打勾前不可设为首选送医</span>') +
        '</div>' +
      '</div>';
    }).join('');

    return '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start">' +
        '<div><h2 style="margin-bottom:4px">应急医院和医生（按救治组 · TOP 1–3 排序）</h2>' +
        '<p class="muted" style="margin:0">拖拽卡片或点 ↑/↓ 调整同组顺序；「🔒 防送错医院救治能力强制打勾门禁」未打勾的医院不能设为「🏠❤️ 首选送医」。</p></div>' +
        '<button type="button" class="btn primary" data-action="add-emerg-hospital">＋ 新增应急医院</button>' +
      '</div>' +
      pills +
      '<div class="hosp-list">' + (cards || '<p class="muted">当前救治组暂无应急医院，点击右上角新增。</p>') + '</div>' +
    '</div>';
  }

  function openHospitalForm(p, existing) {
    var initGrp = existing ? existing.group : (state.hospGroupFilter !== 'all' ? state.hospGroupFilter : 'nephro_crrt');
    var opts = emergencyHospitalGroups().map(function (g) {
      return '<option value="' + esc(g.key) + '"' + (g.key === initGrp ? ' selected' : '') + '>' + esc(g.label) + '</option>';
    }).join('');
    state.editHospId = existing ? existing.id : '';
    openModal(existing ? '编辑应急医院与医生' : '新增应急医院与医生',
      '<form id="form-emerg-hospital">' +
        '<label class="field" style="margin-bottom:8px">救治组<select name="group">' + opts + '</select></label>' +
        '<div class="form-row">' +
          '<label class="field">医院名称<input name="name" required value="' + esc(existing ? existing.name : '') + '" placeholder="如：示范市第一人民医院" /></label>' +
          '<label class="field">接诊科室<input name="dept" value="' + esc(existing ? existing.dept : '') + '" placeholder="如：肾内科 · 急诊血透室" /></label>' +
        '</div>' +
        '<div class="form-row">' +
          '<label class="field">对接医生/团队<input name="doctor" value="' + esc(existing ? existing.doctor : '') + '" /></label>' +
          '<label class="field">急诊/联络电话<input name="phone" value="' + esc(existing ? existing.phone : '') + '" /></label>' +
          '<label class="field">距家 (km)<input name="distanceKm" type="number" step="0.1" value="' + esc(existing && existing.distanceKm != null ? existing.distanceKm : '') + '" /></label>' +
        '</div>' +
        '<label class="field" style="margin-bottom:8px">救治能力与绿色通道备注<input name="note" value="' + esc(existing ? existing.note : '') + '" placeholder="如：24h 床旁 CRRT · 急诊血气" /></label>' +
        '<label class="chk-pill" style="margin-bottom:10px"><input type="checkbox" name="capabilityVerified" value="1"' + (existing && existing.capabilityVerified ? ' checked' : '') + ' /><span>🔒 已核实该院具备对应救治能力（防送错医院门禁）</span></label>' +
        '<div><button type="submit" class="btn primary">保存应急医院</button></div>' +
      '</form>');
  }

  /* ── 统一评分：KDIGO 肌酐/尿量算术对照 · FENa/BUN-SCr/CG 鉴别对照 · 急诊透析红旗对照 ── */
  var SCORE_NUM_KEYS = ['scr', 'baselineScr', 'urine24h', 'weightKg', 'age', 'potassium', 'hco3', 'bun', 'urineNa', 'plasmaNa', 'urineCr'];
  var SCORE_FLAG_KEYS = ['pulmonaryEdema', 'rrtStarted', 'diuretic'];

  function latestLab(p, code) {
    var rows = (p.labs || []).filter(function (l) { return l.code === code; }).sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return rows.length ? rows[rows.length - 1] : null;
  }

  function latestLabNum(p, code) {
    var r = latestLab(p, code);
    var v = r ? Number(r.value) : NaN;
    return isFinite(v) ? v : '';
  }

  function defaultScoreInputs(p) {
    var saved = p && p.scoreInputs && typeof p.scoreInputs === 'object' ? p.scoreInputs : null;
    var out = { date: (saved && saved.date) || '2026-12-01', sex: '' };
    if (saved) {
      SCORE_NUM_KEYS.forEach(function (k) { out[k] = saved[k] != null && saved[k] !== '' ? saved[k] : ''; });
      SCORE_FLAG_KEYS.forEach(function (k) { out[k] = saved[k] === '1' || saved[k] === '0' ? saved[k] : ''; });
      out.sex = saved.sex === 'F' || saved.sex === 'M' ? saved.sex : '';
      return out;
    }
    SCORE_NUM_KEYS.forEach(function (k) { out[k] = ''; });
    SCORE_FLAG_KEYS.forEach(function (k) { out[k] = ''; });
    out.scr = latestLabNum(p, 'scr');
    out.urine24h = latestLabNum(p, 'urine_24h');
    out.potassium = latestLabNum(p, 'potassium');
    out.hco3 = latestLabNum(p, 'hco3');
    out.bun = latestLabNum(p, 'bun');
    return out;
  }

  function activeScoreInputs(p) {
    if (!state.scoreDraft) {
      state.scoreDraft = defaultScoreInputs(p);
      state.scoreSynced = true;
    }
    return state.scoreDraft;
  }

  function numOrNull(v) {
    if (v === '' || v == null) return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function flagOrNull(v) { return v === '1' ? 1 : (v === '0' ? 0 : null); }

  function fmt(n, d) { return n == null ? '待补' : Number(n).toFixed(d); }

  function computeUnifiedScores(inp) {
    var scr = numOrNull(inp.scr), base = numOrNull(inp.baselineScr);
    var urine = numOrNull(inp.urine24h), wt = numOrNull(inp.weightKg), age = numOrNull(inp.age);
    var k = numOrNull(inp.potassium), hco3 = numOrNull(inp.hco3), bun = numOrNull(inp.bun);
    var uNa = numOrNull(inp.urineNa), pNa = numOrNull(inp.plasmaNa), uCr = numOrNull(inp.urineCr);
    var edema = flagOrNull(inp.pulmonaryEdema), rrt = flagOrNull(inp.rrtStarted), diu = flagOrNull(inp.diuretic);

    /* ① KDIGO 肌酐/尿量阈值算术对照（只对照阈值窗，期别由医生判定） */
    var ratio = scr != null && base != null && base > 0 ? scr / base : null;
    var delta = scr != null && base != null ? scr - base : null;
    var crStage = ratio == null ? null : (ratio >= 3 || (scr >= 353.6 && (ratio >= 1.5 || delta >= 26.5)) ? 3 : (ratio >= 2 ? 2 : (ratio >= 1.5 || delta >= 26.5 ? 1 : 0)));
    var uph = urine != null && wt != null && wt > 0 ? urine / wt / 24 : null;
    var uoStage = uph == null ? null : (uph < 0.3 ? 3 : (uph < 0.5 ? 2 : 0));
    var kdigoItems = [
      { label: 'SCr ÷ 基线 SCr（1.5 / 2.0 / 3.0 倍）', val: ratio == null ? '待补（需 SCr 与基线）' : scr + ' ÷ ' + base + ' = ' + ratio.toFixed(2) + '×', stage: crStage },
      { label: '较基线升高 ≥26.5 μmol/L（48h 内）', val: delta == null ? '待补' : (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' μmol/L', stage: delta == null ? null : (delta >= 26.5 ? 1 : 0) },
      { label: '24h 尿量 ÷ 体重 ÷ 24（<0.5 / <0.3 mL/kg/h）', val: uph == null ? '待补（需尿量与体重）' : uph.toFixed(2) + ' mL/kg/h', stage: uoStage },
      { label: '已开始肾替代治疗（RRT）', val: rrt == null ? '待补' : (rrt ? '是' : '否'), stage: rrt == null ? null : (rrt ? 3 : 0) }
    ];
    var kKnown = kdigoItems.filter(function (x) { return x.stage != null; });
    var kMax = kKnown.reduce(function (m, x) { return Math.max(m, x.stage); }, 0);
    var kMissing = kdigoItems.length - kKnown.length;
    var kBand = !kKnown.length ? '待补' : (kMax ? '落在 KDIGO ' + kMax + ' 期阈值窗' : '未达 KDIGO 阈值窗');

    /* ② FENa + BUN/SCr + Cockcroft-Gault CrCl 鉴别对照 */
    var fena = uNa != null && pNa != null && uCr != null && scr != null && pNa > 0 && uCr > 0 ? (uNa * (scr / 1000)) / (pNa * uCr) * 100 : null;
    var fenaHint = fena == null ? '待补（尿钠/血钠/尿肌酐/SCr）' : (fena < 1 ? '<1% 肾前性参考窗' : (fena <= 2 ? '1–2% 灰区，结合病史' : '>2% 肾实质损伤参考窗'));
    if (fena != null && diu === 1) fenaHint += ' · 用利尿剂时 FENa 失真';
    var scrMg = scr != null ? scr / 88.4 : null;
    var bunRatio = bun != null && scrMg != null && scrMg > 0 ? (bun * 2.8) / scrMg : null;
    var bunHint = bunRatio == null ? '待补（BUN 与 SCr）' : (bunRatio > 20 ? '>20 肾前性参考窗' : (bunRatio >= 10 ? '10–20 常见范围' : '<10 偏低'));
    var crcl = age != null && wt != null && scrMg != null && scrMg > 0 && (inp.sex === 'M' || inp.sex === 'F') ? ((140 - age) * wt) / (72 * scrMg) * (inp.sex === 'F' ? 0.85 : 1) : null;
    var crclHint = crcl == null ? '待补（年龄/性别/体重/SCr）' : (crcl < 30 ? '<30 mL/min：经肾排泄药由医生/药师严格核对剂量' : (crcl < 60 ? '30–60 mL/min：核对经肾排泄药剂量' : '≥60 mL/min'));
    var diffItems = [
      { label: 'FENa =（尿钠×SCr）÷（血钠×尿肌酐）×100', val: fena == null ? '待补' : fena.toFixed(2) + ' %', hint: fenaHint, miss: fena == null },
      { label: 'BUN/SCr（mg/dL 换算后比值）', val: bunRatio == null ? '待补' : bunRatio.toFixed(1), hint: bunHint, miss: bunRatio == null },
      { label: 'Cockcroft-Gault CrCl', val: crcl == null ? '待补' : crcl.toFixed(1) + ' mL/min', hint: crclHint + (crcl == null ? '' : ' · AKI 非稳态时偏高估'), miss: crcl == null }
    ];
    var diffMissing = diffItems.filter(function (x) { return x.miss; }).length;

    /* ③ 急诊透析危象红旗要素对照 */
    var oligo = urine != null ? (urine < 400 ? 1 : 0) : (uph != null ? (uph < 0.3 ? 1 : 0) : null);
    var flagItems = [
      { label: '血钾 K⁺ ≥6.0 mmol/L', val: k == null ? '待补' : k + ' mmol/L', pts: k == null ? null : (k >= 6 ? 1 : 0) },
      { label: 'HCO₃⁻ <15 mmol/L（严重代谢性酸中毒）', val: hco3 == null ? '待补' : hco3 + ' mmol/L', pts: hco3 == null ? null : (hco3 < 15 ? 1 : 0) },
      { label: '少尿（24h 尿量 <400 mL）', val: urine == null ? '待补' : urine + ' mL/24h', pts: oligo },
      { label: '肺水肿 / 气促不能平卧（医生记录）', val: edema == null ? '待补' : (edema ? '有' : '无'), pts: edema }
    ];
    var fKnown = flagItems.filter(function (x) { return x.pts != null; });
    var fSum = fKnown.reduce(function (s, x) { return s + x.pts; }, 0);
    var fMissing = flagItems.length - fKnown.length;
    var fBand = !fKnown.length ? '待补' : (fSum ? '命中 ' + fSum + ' 项急诊透析红旗 · 立即联系急诊/120' : (fMissing ? '0 项命中 · ' + fMissing + ' 项待补' : '0 项命中'));

    return {
      kdigo: { items: kdigoItems, max: kMax, known: kKnown.length, missing: kMissing, band: kBand, ratio: ratio, uph: uph },
      diff: { items: diffItems, missing: diffMissing, fena: fena, bunRatio: bunRatio, crcl: crcl, fenaHint: fenaHint, bunHint: bunHint, crclHint: crclHint },
      flags: { items: flagItems, sum: fSum, missing: fMissing, band: fBand }
    };
  }

  function scoreVarRow(label, val, hint, missing) {
    return '<div class="score-var' + (missing ? ' missing' : '') + '"><span>' + esc(label) + '</span><b>' + esc(val) + '</b><em>' + esc(hint) + '</em></div>';
  }

  function renderScoreLiveArea(inp) {
    var r = computeUnifiedScores(inp);
    var kRows = r.kdigo.items.map(function (it) {
      return scoreVarRow(it.label, it.val, it.stage == null ? '待补' : (it.stage ? '对照 ' + it.stage + ' 期阈值' : '未达阈值'), it.stage == null);
    }).join('');
    var dRows = r.diff.items.map(function (it) { return scoreVarRow(it.label, it.val, it.miss ? '待补' : it.hint, it.miss); }).join('');
    var fRows = r.flags.items.map(function (it) {
      return scoreVarRow(it.label, it.val, it.pts == null ? '待补' : (it.pts ? '命中 +1 · 急诊红旗' : '未命中 0'), it.pts == null);
    }).join('');

    function present(v, unit) { return v !== '' && v != null ? v + unit : '待补'; }
    function flagText(v, yes, no) { return v === '1' ? yes : (v === '0' ? no : '待补'); }
    var shared = [
      ['血肌酐 SCr / 基线 SCr', present(inp.scr, '') + ' / ' + present(inp.baselineScr, ' μmol/L'), 'KDIGO 倍数 · FENa · BUN/SCr · Cockcroft-Gault', r.kdigo.ratio == null ? '待补基线' : r.kdigo.ratio.toFixed(2) + '× 基线'],
      ['24h 尿量 / 体重', present(inp.urine24h, ' mL') + ' / ' + present(inp.weightKg, ' kg'), 'KDIGO 尿量 · 少尿红旗 · CG 体重', r.kdigo.uph == null ? '待补' : r.kdigo.uph.toFixed(2) + ' mL/kg/h'],
      ['血钾 K⁺', present(inp.potassium, ' mmol/L'), '透析红旗（≥6.0）· 红线二限钾', r.flags.items[0].pts == null ? '待补' : (r.flags.items[0].pts ? '≥6.0 命中：立即急诊' : '未达 6.0')],
      ['碳酸氢根 HCO₃⁻', present(inp.hco3, ' mmol/L'), '透析红旗（<15）', r.flags.items[1].pts == null ? '待补' : (r.flags.items[1].pts ? '<15 命中' : '未低于 15')],
      ['尿钠 / 血钠 / 尿肌酐', present(inp.urineNa, '') + ' / ' + present(inp.plasmaNa, '') + ' / ' + present(inp.urineCr, ''), 'FENa 鉴别对照', r.diff.fena == null ? '待补' : r.diff.fena.toFixed(2) + ' % · ' + r.diff.fenaHint],
      ['尿素氮 BUN', present(inp.bun, ' mmol/L'), 'BUN/SCr 比值', r.diff.bunRatio == null ? '待补' : r.diff.bunRatio.toFixed(1) + ' · ' + r.diff.bunHint],
      ['年龄 / 性别', present(inp.age, ' 岁') + ' / ' + (inp.sex === 'F' ? '女' : (inp.sex === 'M' ? '男' : '待补')), 'Cockcroft-Gault CrCl', r.diff.crcl == null ? '待补' : r.diff.crcl.toFixed(1) + ' mL/min'],
      ['肺水肿 / RRT / 利尿剂', flagText(inp.pulmonaryEdema, '肺水肿+', '肺水肿-') + ' · ' + flagText(inp.rrtStarted, 'RRT+', 'RRT-') + ' · ' + flagText(inp.diuretic, '利尿剂+', '利尿剂-'), '透析红旗 · KDIGO 3 期阈值 · FENa 失真提示', r.flags.band]
    ];

    return '<div class="score-card-grid">' +
      '<div class="score-card"><div class="sc-head"><h4>① KDIGO AKI 1–3 期肌酐/尿量算术对照</h4><span class="pill ' + (r.kdigo.max >= 2 ? 'danger' : (r.kdigo.max === 1 ? 'warn' : 'ok')) + '">' + esc(r.kdigo.band) + '</span></div>' +
        '<p class="sc-sub">' + (r.kdigo.missing ? '尚有 ' + r.kdigo.missing + ' 项待补（不按 0 计）；' : '4 项已录入；') + '只对照阈值窗，期别以肾科医生判定为准</p>' +
        '<div class="score-vars">' + kRows + '</div></div>' +
      '<div class="score-card"><div class="sc-head"><h4>② FENa + BUN/SCr + Cockcroft-Gault 鉴别对照</h4><span class="pill accent">FENa ' + esc(r.diff.fena == null ? '待补' : r.diff.fena.toFixed(2) + ' %') + '</span></div>' +
        '<p class="sc-sub">' + (r.diff.missing ? '尚有 ' + r.diff.missing + ' 项待补；' : '3 项已算出；') + '肾前性/肾实质参考窗仅供复诊核对，病因由医生判断</p>' +
        '<div class="score-vars">' + dRows + '</div></div>' +
      '<div class="score-card"><div class="sc-head"><h4>③ 急诊透析危象红旗要素对照</h4><span class="pill ' + (r.flags.sum ? 'danger' : 'ok') + '">' + esc(r.flags.sum) + ' / 4 · ' + esc(r.flags.band) + '</span></div>' +
        '<p class="sc-sub">K⁺ ≥6.0、HCO₃⁻ <15、少尿、肺水肿任一命中请立即联系急诊或拨打 120，优先送往具备 CRRT 能力的医院</p>' +
        '<div class="score-vars">' + fRows + '</div></div>' +
    '</div>' +
    '<h3 class="sub-h3">三套评分共享变量实时对照表</h3>' +
    '<div class="table-wrap"><table><thead><tr><th>共享变量</th><th>当前录入值</th><th>关联评分</th><th>实时核对提示</th></tr></thead><tbody>' +
      shared.map(function (row) { return '<tr><td><strong>' + esc(row[0]) + '</strong></td><td>' + esc(row[1]) + '</td><td>' + esc(row[2]) + '</td><td>' + esc(row[3]) + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
  }

  var VOICE_DEMO_TEXT = '急诊口述：66岁女性，体重 62 kg，基线肌酐 80，今日血肌酐 268，尿素氮 22.5，24h尿量 360，血钾 6.3，碳酸氢根 14.2，尿钠 48，血钠 136，尿肌酐 4.2，双肺湿啰音、气促不能平卧，未用利尿剂，未开始透析。';

  function parseVoiceScoreText(txt, base) {
    var out = Object.assign({}, base);
    var s = String(txt || '');
    function take(re) {
      var m = s.match(re);
      if (!m) return null;
      s = s.replace(m[0], ' ');
      var n = Number(m[1]);
      return isFinite(n) ? n : null;
    }
    var map = [
      ['baselineScr', /基线(?:血)?肌酐\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['urineCr', /尿肌酐\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['scr', /(?:血肌酐|肌酐|SCr)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['urineNa', /尿钠\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['plasmaNa', /(?:血钠|Na\+?)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['potassium', /(?:血钾|K⁺|K\+)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['hco3', /(?:碳酸氢根|HCO3-?|HCO₃⁻|二氧化碳结合力)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['bun', /(?:尿素氮|BUN)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['urine24h', /尿量\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['weightKg', /体重\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['age', /(\d{1,3})\s*岁/]
    ];
    map.forEach(function (pair) {
      var n = take(pair[1]);
      if (n != null) out[pair[0]] = n;
    });
    var raw = String(txt || '');
    var dm = raw.match(/(20\d\d)[-/.年](\d{1,2})[-/.月](\d{1,2})/);
    out.date = dm ? dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2) : new Date().toISOString().slice(0, 10);
    if (/女/.test(raw)) out.sex = 'F'; else if (/男/.test(raw)) out.sex = 'M';
    if (/无(?:肺水肿|气促)/.test(raw)) out.pulmonaryEdema = '0';
    else if (/肺水肿|不能平卧|端坐呼吸/.test(raw)) out.pulmonaryEdema = '1';
    if (/(?:未用|未使用|无)利尿剂/.test(raw)) out.diuretic = '0';
    else if (/利尿剂|呋塞米|托拉塞米/.test(raw)) out.diuretic = '1';
    if (/未(?:开始)?(?:透析|CRRT)/.test(raw)) out.rrtStarted = '0';
    else if (/已(?:开始)?(?:透析|CRRT)/.test(raw)) out.rrtStarted = '1';
    return out;
  }

  function flagSelect(name, cur, yes) {
    return '<select name="' + name + '">' +
      '<option value=""' + (cur === '' ? ' selected' : '') + '>待补 · 未核实</option>' +
      '<option value="0"' + (cur === '0' ? ' selected' : '') + '>否</option>' +
      '<option value="1"' + (cur === '1' ? ' selected' : '') + '>是 · ' + yes + '</option>' +
    '</select>';
  }

  function renderUnifiedScores(p) {
    var inp = activeScoreInputs(p);
    var badge = state.scoreSynced
      ? '<span class="pill ok" id="score-live-badge">✓ 已同步档案存值</span>'
      : '<span class="pill warn" id="score-live-badge">⚡ 实时试算中（未保存）</span>';
    var mode = '<div class="score-mode-bar"><div class="toolbar">' +
        '<button type="button" class="btn ' + (state.scoreMode === 'manual' ? 'primary' : 'soft') + '" data-action="score-mode" data-mode="manual">⌨️ 手工快速输入（实时算分）</button>' +
        '<button type="button" class="btn ' + (state.scoreMode === 'voice' ? 'primary' : 'soft') + '" data-action="score-mode" data-mode="voice">🎙️ 语音 / 一句话急诊口述录入</button>' +
      '</div>' + badge + '</div>';

    function num(name, label, step) {
      return '<label class="field">' + label + '<input type="number" step="' + step + '" name="' + name + '" value="' + esc(inp[name]) + '" placeholder="待补" /></label>';
    }
    var panel;
    if (state.scoreMode === 'voice') {
      panel = '<div class="voice-box">' +
        '<label class="field">粘贴或口述急诊/检验摘要（识别年龄、性别、体重、基线肌酐、血肌酐、尿素氮、24h 尿量、血钾、碳酸氢根、尿钠、血钠、尿肌酐、肺水肿、利尿剂与透析情况）' +
          '<textarea id="voice-score-input" rows="4" placeholder="' + esc(VOICE_DEMO_TEXT) + '">' + esc(state.voiceDraftText) + '</textarea></label>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn primary" data-action="parse-save-voice-score">保存并评分</button>' +
          '<button type="button" class="btn soft" data-action="fill-voice-score-demo">填入急诊口述示例</button>' +
          '<button type="button" class="btn" data-action="reset-unified-score">恢复档案已存值</button>' +
        '</div>' +
      '</div>';
    } else {
      panel = '<form id="unified-score-form" class="score-form" autocomplete="off">' +
        '<div class="score-input-grid">' +
          '<label class="field">评估日期<input type="date" name="date" value="' + esc(inp.date) + '" /></label>' +
          num('scr', '血肌酐 SCr (μmol/L)', '0.1') +
          num('baselineScr', '基线 SCr (μmol/L)', '0.1') +
          num('urine24h', '24h 尿量 (mL)', '1') +
          num('weightKg', '体重 (kg)', '0.1') +
          num('age', '年龄 (岁)', '1') +
          '<label class="field">性别<select name="sex"><option value=""' + (inp.sex === '' ? ' selected' : '') + '>待补</option><option value="M"' + (inp.sex === 'M' ? ' selected' : '') + '>男</option><option value="F"' + (inp.sex === 'F' ? ' selected' : '') + '>女</option></select></label>' +
          num('potassium', '血钾 K⁺ (mmol/L)', '0.1') +
          num('hco3', '碳酸氢根 HCO₃⁻ (mmol/L)', '0.1') +
          num('bun', '尿素氮 BUN (mmol/L)', '0.1') +
          num('urineNa', '尿钠 (mmol/L)', '1') +
          num('plasmaNa', '血钠 (mmol/L)', '1') +
          num('urineCr', '尿肌酐 (mmol/L)', '0.1') +
          '<label class="field">肺水肿 / 气促不能平卧' + flagSelect('pulmonaryEdema', inp.pulmonaryEdema, '急诊红旗') + '</label>' +
          '<label class="field">已开始透析 / CRRT' + flagSelect('rrtStarted', inp.rrtStarted, '对照 3 期') + '</label>' +
          '<label class="field">近 24h 用过利尿剂' + flagSelect('diuretic', inp.diuretic, 'FENa 失真') + '</label>' +
        '</div>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn primary" data-action="save-unified-score">保存并评分</button>' +
          '<button type="button" class="btn" data-action="reset-unified-score">恢复档案已存值</button>' +
        '</div>' +
      '</form>';
    }

    return '<div class="card">' +
      '<h2>GBS 级统一多维评分与实时试算（KDIGO / FENa·BUN·CG / 急诊透析红旗）</h2>' +
      '<p class="muted">一次录入共享变量，三套对照同步刷新；缺项严格显示「待补」，不伪造 0 分；结果为算术对照，用于复诊与急诊沟通，不替代医生诊断与处置决定。</p>' +
      mode + panel +
      '<div id="score-live-area">' + renderScoreLiveArea(inp) + '</div>' +
    '</div>';
  }

  function syncUnifiedScoreFromForm(formEl) {
    var p = currentProfile();
    var draft = Object.assign({}, activeScoreInputs(p));
    var fd = new FormData(formEl);
    fd.forEach(function (v, k) { draft[k] = v; });
    state.scoreDraft = draft;
    state.scoreSynced = false;
    var area = document.getElementById('score-live-area');
    if (area) area.innerHTML = renderScoreLiveArea(draft);
    var badge = document.getElementById('score-live-badge');
    if (badge) {
      badge.className = 'pill warn';
      badge.textContent = '⚡ 实时试算中（未保存）';
    }
  }

  async function saveUnifiedScore(p, inp) {
    var date = inp.date || '2026-12-01';
    var labsToSave = [
      ['scr', inp.scr], ['potassium', inp.potassium], ['hco3', inp.hco3], ['bun', inp.bun], ['urine_24h', inp.urine24h]
    ].filter(function (c) { return numOrNull(c[1]) != null; }).map(function (c) {
      return { code: c[0], value: numOrNull(c[1]), date: date, org: '患者自录', method: '统一评分录入' };
    });
    var saved = Object.assign({}, inp);
    p.scoreInputs = Object.assign({}, saved);
    labsToSave.forEach(function (l) {
      var def = D.METRIC_DEFS.find(function (m) { return m.code === l.code; }) || { unit: '', refRange: '' };
      p.labs = p.labs || [];
      var dup = p.labs.some(function (x) { return x.code === l.code && x.date === l.date && Number(x.value) === l.value; });
      if (!dup) p.labs.push({ id: 'lab-score-' + l.code + '-' + Date.now(), code: l.code, value: l.value, unit: def.unit, date: l.date, org: l.org, method: l.method, refRange: def.refRange || '', source: '统一评分联动' });
    });
    state.scoreDraft = saved;
    state.scoreSynced = true;
    renderMain();
    var res = await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/unified_score', { inputs: saved, labsToSave: labsToSave });
    var r = computeUnifiedScores(saved);
    toast('已保存并评分：' + r.kdigo.band + ' · 透析红旗 ' + r.flags.sum + ' 项' + (res && res.ok === false ? '（本机写库失败：' + (res.error || '') + '）' : ''));
  }

  /* ── 🚑 急诊医生 30 秒接手卡（5 宫格，自动排除私密记录） ── */
  function openErCard(p) {
    var scrRows = (p.labs || []).filter(function (l) { return l.code === 'scr'; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var saved = p.scoreInputs || {};
    var baseScr = saved.baselineScr != null && saved.baselineScr !== '' ? saved.baselineScr : (scrRows[0] ? scrRows[0].value : null);
    var peak = scrRows.length ? scrRows.reduce(function (m, r) { return Number(r.value) > Number(m.value) ? r : m; }) : null;
    var last = scrRows.length ? scrRows[scrRows.length - 1] : null;
    var egfr = latestLab(p, 'egfr'), k = latestLab(p, 'potassium'), hco3 = latestLab(p, 'hco3'), urine = latestLab(p, 'urine_24h');
    function v(row, unit) { return row ? row.value + (unit || '') + '（' + row.date + '）' : '待补'; }
    var txs = (p.treatments || []).slice(0, 2).map(function (t) { return t.date + ' ' + t.title; });
    var primaries = ensureEmergencyHospitals(p).filter(function (h) { return Number(h.rank) === 1; });
    var er1 = primaries.filter(function (h) { return h.group === 'nephro_crrt' && h.capabilityVerified; })[0] || primaries.filter(function (h) { return h.capabilityVerified; })[0] || primaries[0];
    /* 交接卡红旗只用卡面同源的最新检验值 + 档案已存的肺水肿记录，避免与试算草稿口径不一 */
    var flags = computeUnifiedScores({
      potassium: k ? k.value : '', hco3: hco3 ? hco3.value : '', urine24h: urine ? urine.value : '',
      pulmonaryEdema: saved.pulmonaryEdema === '1' || saved.pulmonaryEdema === '0' ? saved.pulmonaryEdema : ''
    }).flags;

    var summary = [
      '【急诊 30 秒交接 · 小护肾宝 AkiPal】',
      '① 患者：' + p.name + ' · ' + (p.tag || '') + ' · ' + (p.meta.conditionNote || ''),
      '② KDIGO 客观要素：基线 SCr ' + (baseScr != null ? baseScr + ' μmol/L' : '待补') + ' · 峰值 ' + v(peak, ' μmol/L') + ' · 最新 ' + v(last, ' μmol/L') + ' · eGFR ' + v(egfr, ''),
      '③ 红线二：K⁺ ' + v(k, ' mmol/L') + ' · HCO₃⁻ ' + v(hco3, ' mmol/L') + ' · 24h 尿量 ' + v(urine, ' mL') + ' · 透析红旗 ' + flags.band,
      '④ 红线一：严禁 NSAIDs；近期干预：' + (txs.join('；') || '待补'),
      '⑤ 首选送医：' + (er1 ? er1.name + ' ' + (er1.dept || '') + ' ' + (er1.doctor || '') + ' ' + (er1.phone || '') : '未设置')
    ].join('\n');
    state.erSummary = summary;

    var body = '<div class="er-card-modal">' +
      '<div class="er-banner">🚨 心悸胸闷、口周麻木、四肢无力、气促不能平卧或 24h 尿量骤减（<400 mL）请立即拨打 120！以下为客观交接卡（已排除私密记录）。</div>' +
      '<div class="er-grid5">' +
        '<div class="er-item"><span>① 患者与 AKI 诱因</span><strong>' + esc(p.name) + ' · ' + esc(p.tag || '') + '</strong><small>' + esc(p.meta.conditionNote || p.meta.stageLabel || '') + '</small></div>' +
        '<div class="er-item"><span>② KDIGO 客观要素（SCr）</span><strong>基线 ' + esc(baseScr != null ? baseScr : '待补') + ' → 峰值 ' + esc(peak ? peak.value : '待补') + ' → 最新 ' + esc(last ? last.value : '待补') + ' μmol/L</strong><small>eGFR ' + esc(v(egfr, ' mL/min/1.73m²')) + '</small></div>' +
        '<div class="er-item"><span>③ 红线二：血钾 / 酸碱 / 尿量</span><strong>K⁺ ' + esc(k ? k.value : '待补') + ' · HCO₃⁻ ' + esc(hco3 ? hco3.value : '待补') + ' · 尿量 ' + esc(urine ? urine.value : '待补') + ' mL</strong><small>透析红旗对照：' + esc(flags.band) + '</small></div>' +
        '<div class="er-item"><span>④ 红线一：用药核对</span><strong>严禁 NSAIDs · 按 eGFR 核对经肾排泄药</strong><small>' + esc(txs.join('；') || '近期干预待补') + '</small></div>' +
        '<div class="er-item"><span>⑤ 首选送医（TOP 1）</span><strong>' + (er1 ? '🏠❤️ ' + esc(er1.name) : '未设置首选送医') + '</strong><small>' + (er1 ? esc((er1.dept || '') + ' · ' + (er1.doctor || '') + ' · ' + (er1.phone || '')) + (er1.capabilityVerified ? ' · ✓ 能力已核' : ' · ⚠️ 未核能力') : '请前往「干预与双红线 → 应急医院和医生」配置') + '</small></div>' +
      '</div>' +
      '<div class="er-block"><strong>各救治组首选送医（TOP 1）</strong>' +
        (primaries.length ? '<ul>' + primaries.map(function (h) { return '<li><span class="pill accent">' + esc(groupOf(h.group).label) + '</span> <strong>' + esc(h.name) + '</strong> · ' + esc(h.dept || '') + ' · <b>' + esc(h.phone || '') + '</b>' + (h.capabilityVerified ? ' <span class="pill ok">✓ 能力已核</span>' : ' <span class="pill warn">⚠️ 未核能力</span>') + '</li>'; }).join('') + '</ul>' : '<p class="muted">暂未设置。</p>') +
      '</div>' +
      '<div class="er-block"><strong>医生行动计划原话</strong><ul>' + (p.actionPlan || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="toolbar"><button type="button" class="btn primary" data-action="copy-er-summary">复制 30 秒交接摘要</button><button type="button" class="btn" data-action="close-modal">关闭</button></div>' +
    '</div>';
    openModal('🚑 急诊医生 30 秒接手卡', body, true);
  }

  function renderMain() {
    var main = document.getElementById('main');
    if (!main) return;
    var p = currentProfile();
    var html = '';
    if (state.page === 'dashboard') html = renderDashboard(p);
    else if (state.page === 'workup') html = renderWorkup(p);
    else if (state.page === 'metrics') html = renderMetrics(p);
    else if (state.page === 'timeline') html = renderTimeline(p);
    else if (state.page === 'care') html = renderCare(p);
    else if (state.page === 'clinical') html = renderClinical(p);
    else if (state.page === 'mind') html = renderMind(p);
    else if (state.page === 'reports') html = renderReports(p);

    main.innerHTML = html;
    renderNav();
    updateChrome();
    if (global.StylePicker && global.SHOW_STYLE_PICKER && state.page === 'dashboard') {
      if (typeof global.StylePicker.mount === 'function') global.StylePicker.mount();
    }
  }

  function openModal(title, bodyHtml, wide) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.hidden = false;
    root.innerHTML = '<div class="modal-backdrop" data-action="close-modal">' +
      '<div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="modal-head"><h3>' + esc(title) + '</h3><button type="button" class="btn sm" data-action="close-modal">关闭</button></div>' +
        '<div class="modal-body">' + bodyHtml + '</div>' +
      '</div></div>';
  }

  function closeModal() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.hidden = true;
    root.innerHTML = '';
  }

  function openProfilesModal() {
    var cards = Object.keys(state.profiles).map(function (k) {
      var pr = state.profiles[k];
      var active = k === state.activeProfileKey;
      return '<div class="card" style="margin-bottom:8px;padding:12px 14px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
          '<div><strong>' + esc(pr.name) + '</strong> <span class="pill ' + (pr.is_demo ? 'warn' : 'ok') + '">' + (pr.is_demo ? '模拟示例' : '自建档案') + '</span><div class="muted">' + esc(pr.tag || (pr.meta && pr.meta.stageLabel) || '') + '</div></div>' +
          '<button type="button" class="btn sm ' + (active ? 'soft' : 'primary') + '" data-action="switch-profile" data-key="' + esc(k) + '">' + (active ? '当前档案' : '切换') + '</button>' +
        '</div></div>';
    }).join('');

    var createForm = '<hr style="border:0;border-top:1px solid var(--border);margin:14px 0" />' +
      '<h3>＋ 新建患者档案（本机 SQLite 真实建档，is_demo = 0）</h3>' +
      '<form id="form-new-profile">' +
        '<div class="form-row">' +
          '<label class="field">档案称呼<input name="name" required placeholder="例如：李先生" /></label>' +
          '<label class="field">主要诱因与当前阶段<input name="stageLabel" required placeholder="例如：化疗后 AKI 恢复随访期" /></label>' +
        '</div>' +
        '<button type="submit" class="btn primary">新建档案并切换</button>' +
      '</form>';

    openModal('切换或新建患者档案', cards + createForm);
  }

  async function pickDirectoryFromPage() {
    if (typeof global.showDirectoryPicker === 'function') {
      try {
        var handle = await global.showDirectoryPicker();
        var chosen = '/' + (handle && handle.name ? handle.name : 'aki-records');
        if (isForbiddenDir(chosen)) {
          toast('拒绝主目录/桌面/下载根目录/tmp，请选择专用资料子目录');
          return;
        }
        state.dataDir = chosen;
        await apiPost('/data-dir', { dir: chosen });
        renderMain();
        toast('已选择资料目录：' + chosen);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') { toast('已取消目录选择'); return; }
      }
    }
    toast('请在下方输入专用资料子目录路径，或使用桌面端顶部「配置目录」按钮');
  }

  document.addEventListener('click', async function (e) {
    var navEl = e.target.closest('[data-nav]');
    if (navEl) {
      state.page = navEl.getAttribute('data-nav');
      if (navEl.getAttribute('data-action') === 'open-settings') state.reportsSub = 'settings';
      renderMain();
      return;
    }

    var clinSub = e.target.closest('[data-clinical-sub]');
    if (clinSub) { state.clinicalSub = clinSub.getAttribute('data-clinical-sub'); renderMain(); return; }
    var repSub = e.target.closest('[data-reports-sub]');
    if (repSub) { state.reportsSub = repSub.getAttribute('data-reports-sub'); renderMain(); return; }
    var mindSub = e.target.closest('[data-mind-sub]');
    if (mindSub) { state.mindSub = mindSub.getAttribute('data-mind-sub'); renderMain(); return; }
    var careSub = e.target.closest('[data-care-sub]');
    if (careSub) { state.careSub = careSub.getAttribute('data-care-sub'); renderMain(); return; }

    var actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    var act = actEl.getAttribute('data-action');

    if (act === 'close-modal') {
      /* 背景遮罩只在点到遮罩本身时关闭；弹窗内部按钮（切换档案、复制交接摘要、关闭）可正常冒泡到 document 委托 */
      if (actEl.classList.contains('modal-backdrop') && e.target !== actEl) return;
      closeModal();
      return;
    }
    if (act === 'open-er-card') { openErCard(currentProfile()); return; }
    if (act === 'copy-er-summary') {
      var sumTxt = state.erSummary || '';
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sumTxt).then(function () { toast('已复制 30 秒急诊交接摘要'); }).catch(function () { toast('剪贴板不可用，请手动抄录交接卡'); });
      } else {
        toast('剪贴板不可用，请手动抄录交接卡');
      }
      return;
    }
    if (act === 'jump-hospitals') {
      state.page = 'care';
      state.careSub = 'hospitals';
      state.hospGroupFilter = actEl.getAttribute('data-group') || 'all';
      renderMain();
      return;
    }
    if (act === 'filter-hosp-group') {
      state.hospGroupFilter = actEl.getAttribute('data-group') || 'all';
      renderMain();
      return;
    }
    if (act === 'toggle-hosp-verify') {
      var vp = currentProfile();
      var vh = findHospital(vp, actEl.getAttribute('data-hosp-id'));
      if (!vh) return;
      vh.capabilityVerified = Boolean(actEl.checked);
      await persistEmergencyHospitals(vp, vh.capabilityVerified ? '已核实救治能力：' + vh.name : '已取消能力核实：' + vh.name);
      return;
    }
    if (act === 'set-hosp-primary') {
      var sp = currentProfile();
      var sh = findHospital(sp, actEl.getAttribute('data-hosp-id'));
      if (!sh) return;
      if (!sh.capabilityVerified) {
        renderMain();
        toast('请先勾选「🔒 防送错医院救治能力强制打勾门禁」，再设为首选送医');
        return;
      }
      var rest = ensureEmergencyHospitals(sp).filter(function (h) { return h.group === sh.group && h.id !== sh.id; }).sort(byRank);
      sh.rank = 1;
      rest.forEach(function (h, i) { h.rank = i + 2; });
      await persistEmergencyHospitals(sp, '🏠❤️ 已设为首选送医：' + sh.name);
      return;
    }
    if (act === 'move-hosp-up' || act === 'move-hosp-down') {
      var mp = currentProfile();
      var mh = findHospital(mp, actEl.getAttribute('data-hosp-id'));
      if (!mh) return;
      var grp = ensureEmergencyHospitals(mp).filter(function (h) { return h.group === mh.group; }).sort(byRank);
      var pos = grp.indexOf(mh);
      var to = act === 'move-hosp-up' ? pos - 1 : pos + 1;
      if (to < 0 || to >= grp.length) { renderMain(); toast(to < 0 ? '已是本组第 1 位' : '已是本组最后一位'); return; }
      var target = grp[to];
      if (to === 0 && !mh.capabilityVerified) {
        renderMain();
        toast('未核实救治能力的医院不能排到 TOP 1（首选送医）');
        return;
      }
      if (pos === 0 && !target.capabilityVerified) {
        renderMain();
        toast('下一位医院未核实救治能力，不能接替首选送医');
        return;
      }
      grp[pos] = target;
      grp[to] = mh;
      grp.forEach(function (h, i) { h.rank = i + 1; });
      await persistEmergencyHospitals(mp, '已调整「' + groupOf(mh.group).label + '」顺序');
      return;
    }
    if (act === 'del-emerg-hospital') {
      var dp = currentProfile();
      var dh = findHospital(dp, actEl.getAttribute('data-hosp-id'));
      if (!dh) return;
      dp.emergencyHospitals = ensureEmergencyHospitals(dp).filter(function (h) { return h.id !== dh.id; });
      normalizeGroupRanks(dp, dh.group);
      await persistEmergencyHospitals(dp, '已删除应急医院：' + dh.name);
      return;
    }
    if (act === 'add-emerg-hospital') { openHospitalForm(currentProfile(), null); return; }
    if (act === 'edit-emerg-hospital') {
      var ep = currentProfile();
      openHospitalForm(ep, findHospital(ep, actEl.getAttribute('data-hosp-id')));
      return;
    }
    if (act === 'score-mode') {
      state.scoreMode = actEl.getAttribute('data-mode') === 'voice' ? 'voice' : 'manual';
      renderMain();
      return;
    }
    if (act === 'fill-voice-score-demo') {
      state.voiceDraftText = VOICE_DEMO_TEXT;
      renderMain();
      toast('已填入急诊口述示例，点「保存并评分」解析入库');
      return;
    }
    if (act === 'parse-save-voice-score') {
      var vEl = document.getElementById('voice-score-input');
      var vTxt = vEl ? vEl.value : state.voiceDraftText;
      if (!String(vTxt || '').trim()) { toast('请先输入或填入急诊口述摘要'); return; }
      state.voiceDraftText = vTxt;
      var vpProf = currentProfile();
      await saveUnifiedScore(vpProf, parseVoiceScoreText(vTxt, activeScoreInputs(vpProf)));
      return;
    }
    if (act === 'save-unified-score') {
      var up = currentProfile();
      await saveUnifiedScore(up, activeScoreInputs(up));
      return;
    }
    if (act === 'reset-unified-score') {
      state.scoreDraft = defaultScoreInputs(currentProfile());
      state.scoreSynced = true;
      renderMain();
      toast('已恢复档案已存值');
      return;
    }
    if (act === 'open-profiles') { openProfilesModal(); return; }
    if (act === 'switch-profile') {
      var key = actEl.getAttribute('data-key');
      if (state.profiles[key]) {
        state.activeProfileKey = key;
        state.selectedMetrics = key === 'aki-b' ? ['scr', 'urine_24h', 'edema_score'] : ['scr', 'potassium', 'oliguria_flag'];
        state.scoreDraft = null;
        state.scoreSynced = true;
        state.voiceDraftText = '';
        state.hospGroupFilter = 'all';
        closeModal();
        renderMain();
        toast('已切换至：' + state.profiles[key].name);
      }
      return;
    }
    if (act === 'toggle-font') {
      var isLarge = document.body.classList.toggle('large');
      actEl.setAttribute('aria-pressed', isLarge ? 'true' : 'false');
      return;
    }
    if (act === 'flip-card') {
      var code = actEl.getAttribute('data-code');
      state.flippedCards[code] = !state.flippedCards[code];
      actEl.setAttribute('aria-pressed', state.flippedCards[code] ? 'true' : 'false');
      return;
    }
    if (act === 'toggle-fold') {
      var fid = actEl.getAttribute('data-id');
      state.expandedFolds[fid] = !state.expandedFolds[fid];
      renderMain();
      return;
    }
    if (act === 'pin-point') {
      state.pinnedPoint = actEl.getAttribute('data-id');
      renderMain();
      return;
    }
    if (act === 'pick-data-dir') {
      state.page = 'reports';
      state.reportsSub = 'settings';
      renderMain();
      return;
    }
    if (act === 'native-pick-dir') {
      await pickDirectoryFromPage();
      return;
    }
    if (act === 'about') {
      openModal('关于小护肾宝 AkiPal', '<p>小护肾宝（AkiPal）是小 X 宝社区工作台家族成员，面向急性肾损伤（AKI · 肿瘤治疗并发症 CX-008）患者及照护者。</p><p class="muted">严格遵循第①层客观事实与第②层患者向解释边界，不输出诊断结论、KDIGO 分期裁定或入组资格承诺。</p>');
      return;
    }
    if (act === 'ask-ai-summary') {
      var p = currentProfile();
      sendAgentDraft('AKI 肾功能与安全双红线摘要', '当前档案：' + p.name + '（' + p.meta.stageLabel + '）\n客观记录：' + p.meta.conditionNote + '\n请帮我梳理下次肾科或肿瘤科复诊需要向医生确认的问题（含基线肌酐对照、eGFR 经肾排泄药调量、血钾与尿量监测及激素/双 J 管随访，仅整理已记录事实，不做医疗决定）。');
      return;
    }
    if (act === 'ask-ai-questions') {
      var qs = sharedOnly(currentProfile().questions).map(function (q, i) { return (i + 1) + '. ' + q.text; }).join('\n');
      sendAgentDraft('就诊待问医生清单', qs || '暂无待问问题');
      return;
    }
    if (act === 'save-trial') {
      var tk = actEl.getAttribute('data-key');
      var pool = D.FICTIONAL_TRIALS.concat(D.REAL_SAMPLE_TRIALS || []);
      var found = pool.find(function (t) { return t.trialKey === tk; });
      if (found) {
        var prof = currentProfile();
        prof.savedTrials = prof.savedTrials || [];
        if (!prof.savedTrials.some(function (s) { return s.trialKey === tk; })) {
          prof.savedTrials.push({ trialKey: found.trialKey, title: found.title, savedAt: '2026-11-27' });
        }
        renderMain();
        toast('已收藏研究：' + tk);
      }
      return;
    }
    if (act === 'dismiss-trial') {
      state.dismissedTrials[actEl.getAttribute('data-key')] = true;
      renderMain();
      return;
    }
    if (act === 'ask-ai-trial') {
      var keyT = actEl.getAttribute('data-key');
      sendAgentDraft('临床研究就诊提问草稿', '请帮我结合当前 AKI 档案，整理关于临床研究 ' + keyT + ' 的客观就诊提问要点（提醒：快照状态未核实，以官方登记页为准）。');
      return;
    }
    if (act === 'open-url') {
      openExternalUrl(actEl.getAttribute('data-url'));
      return;
    }
    if (act === 'view-report') {
      toast('已定位报告：' + actEl.getAttribute('data-title'));
      return;
    }
    if (act === 'commit-import') {
      var picked = Array.prototype.slice.call(document.querySelectorAll('.cand-pick:checked')).map(function (cb) {
        return state.importCandidates[Number(cb.getAttribute('data-idx'))];
      }).filter(Boolean);
      if (!picked.length) { toast('请至少勾选一条候选'); return; }
      var prof2 = currentProfile();
      if (apiBase() != null && state.lastBatchId) {
        await apiPost('/mineru/verify', { batchId: state.lastBatchId, profileKey: prof2.profileKey, candidateIds: picked.map(function (c) { return c.id; }) });
      }
      picked.forEach(function (c) {
        prof2.labs.push({
          id: 'lab-imp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
          code: c.metricCode || 'scr',
          value: Number(c.valueRaw) || 0,
          unit: c.unitRaw || '',
          date: c.occurredAt || '2026-11-27',
          org: 'MinerU 导入',
          method: '候选核对入库',
          refRange: '',
          source: 'MinerU'
        });
      });
      state.importCandidates = [];
      renderMain();
      toast('已核对并入库 ' + picked.length + ' 条候选');
      return;
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.form && e.target.form.id === 'unified-score-form') {
      syncUnifiedScoreFromForm(e.target.form);
      return;
    }
    if (e.target.id === 'toggle-tx-lane') {
      state.showTxLane = e.target.checked;
      renderMain();
      return;
    }
    if (e.target.classList.contains('metric-toggle')) {
      var boxes = Array.prototype.slice.call(document.querySelectorAll('.metric-toggle:checked')).map(function (el) { return el.value; });
      if (boxes.length > MAX_CHART_METRICS) {
        e.target.checked = false;
        toast('一图秀最多同时叠加 ' + MAX_CHART_METRICS + ' 项指标（已回弹勾选）');
        return;
      }
      if (boxes.length === 0) {
        e.target.checked = true;
        toast('至少保留 1 项指标展示');
        return;
      }
      state.selectedMetrics = boxes;
      renderMain();
      return;
    }
    if (e.target.id === 'pref-interventional') {
      state.preferInterventionalOnly = e.target.checked;
      renderMain();
      return;
    }
    if (e.target.id === 'trial-type') {
      state.searchType = e.target.value;
      renderMain();
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.form && e.target.form.id === 'unified-score-form') {
      syncUnifiedScoreFromForm(e.target.form);
      return;
    }
    if (e.target.id === 'voice-score-input') {
      state.voiceDraftText = e.target.value;
      return;
    }
    if (e.target.id === 'trial-kw') {
      state.searchKw = e.target.value;
      renderMain();
    }
  });

  document.addEventListener('dragstart', function (e) {
    var card = e.target.closest && e.target.closest('[data-drag-hosp]');
    if (!card) return;
    state.dragHospId = card.getAttribute('data-drag-hosp');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', state.dragHospId);
    }
  });

  document.addEventListener('dragover', function (e) {
    var card = e.target.closest && e.target.closest('[data-drag-hosp]');
    if (card && state.dragHospId) e.preventDefault();
  });

  document.addEventListener('drop', async function (e) {
    var card = e.target.closest && e.target.closest('[data-drag-hosp]');
    if (!card || !state.dragHospId) return;
    e.preventDefault();
    var srcId = state.dragHospId;
    var dstId = card.getAttribute('data-drag-hosp');
    state.dragHospId = null;
    if (!srcId || !dstId || srcId === dstId) return;
    var p = currentProfile();
    var src = findHospital(p, srcId), dst = findHospital(p, dstId);
    if (!src || !dst || src.group !== dst.group) {
      renderMain();
      toast('仅支持同一救治组内拖拽调整 TOP 1–3 顺序');
      return;
    }
    var grp = ensureEmergencyHospitals(p).filter(function (h) { return h.group === src.group; }).sort(byRank);
    var from = grp.indexOf(src), to = grp.indexOf(dst);
    grp.splice(to, 0, grp.splice(from, 1)[0]);
    if (!grp[0].capabilityVerified) {
      renderMain();
      toast('未核实救治能力的医院不能排到 TOP 1（首选送医）');
      return;
    }
    grp.forEach(function (h, i) { h.rank = i + 1; });
    await persistEmergencyHospitals(p, '已拖拽调整「' + groupOf(src.group).label + '」顺序');
  });

  document.addEventListener('submit', async function (e) {
    var form = e.target;
    if (!form || !form.id) return;
    e.preventDefault();
    var fd = new FormData(form);
    var p = currentProfile();

    if (form.id === 'form-emerg-hospital') {
      var hName = String(fd.get('name') || '').trim();
      if (!hName) { toast('请填写医院名称'); return; }
      var hList = ensureEmergencyHospitals(p);
      var hGroup = String(fd.get('group') || 'nephro_crrt');
      var distRaw = String(fd.get('distanceKm') || '').trim();
      var fields = {
        group: hGroup,
        name: hName,
        dept: String(fd.get('dept') || ''),
        doctor: String(fd.get('doctor') || ''),
        phone: String(fd.get('phone') || ''),
        distanceKm: distRaw !== '' && isFinite(Number(distRaw)) ? Number(distRaw) : null,
        note: String(fd.get('note') || ''),
        capabilityVerified: fd.get('capabilityVerified') === '1'
      };
      var cur = state.editHospId ? findHospital(p, state.editHospId) : null;
      if (cur) {
        var oldGroup = cur.group;
        Object.assign(cur, fields);
        if (oldGroup !== hGroup) {
          normalizeGroupRanks(p, oldGroup);
          cur.rank = 99;
        }
        if (Number(cur.rank) === 1 && !cur.capabilityVerified && hList.filter(function (h) { return h.group === hGroup; }).length > 1) cur.rank = 99;
      } else {
        hList.push(Object.assign({ id: 'eh-' + Date.now().toString(36), rank: 99 }, fields));
      }
      normalizeGroupRanks(p, hGroup);
      state.editHospId = '';
      closeModal();
      await persistEmergencyHospitals(p, '已保存应急医院：' + hName);
      return;
    }

    if (form.id === 'form-lab') {
      var code = fd.get('code');
      var def = D.METRIC_DEFS.find(function (m) { return m.code === code; }) || { unit: '' };
      var row = {
        id: 'lab-' + Date.now(),
        code: code,
        value: Number(fd.get('value')),
        unit: def.unit,
        date: fd.get('date'),
        org: fd.get('org'),
        method: '录入',
        refRange: def.refRange || '',
        source: '手工录入'
      };
      p.labs.push(row);
      await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/lab', row);
      renderMain();
      toast('已保存指标记录');
      return;
    }

    if (form.id === 'form-workup') {
      var wRow = {
        id: 'w-' + Date.now(),
        date: fd.get('date'),
        category: fd.get('category'),
        title: fd.get('title'),
        status: fd.get('status'),
        result: fd.get('result'),
        source: fd.get('source')
      };
      p.workups.unshift(wRow);
      await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/workup', wRow);
      renderMain();
      toast('已保存排查记录');
      return;
    }

    if (form.id === 'form-treatment') {
      var tRow = {
        id: 'tx-' + Date.now(),
        kind: 'hydration',
        date: fd.get('date'),
        endDate: fd.get('date'),
        title: fd.get('title'),
        category: '干预与随访',
        org: '本院',
        status: '已记录',
        detail: fd.get('detail')
      };
      p.treatments.unshift(tRow);
      state.expandedFolds[tRow.id] = true;
      await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/treatment', tRow);
      renderMain();
      toast('已保存干预/随访事件');
      return;
    }

    if (form.id === 'form-question') {
      var qRow = { id: 'q-' + Date.now(), date: '2026-11-27', text: fd.get('text'), answered: false, is_private: false };
      p.questions.push(qRow);
      await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/question', qRow);
      renderMain();
      toast('已保存待问问题');
      return;
    }

    if (form.id === 'form-journal') {
      var jRow = { id: 'j-' + Date.now(), date: '2026-11-27', mood: fd.get('mood'), note: fd.get('note'), is_private: fd.get('is_private') === '1' };
      p.journal = p.journal || [];
      p.journal.unshift(jRow);
      await apiPost('/profiles/' + encodeURIComponent(p.profileKey) + '/mind', { text: jRow.note, role: jRow.mood, date: jRow.date, is_private: jRow.is_private });
      renderMain();
      toast('已保存手记');
      return;
    }

    if (form.id === 'form-new-profile') {
      var name = String(fd.get('name') || '').trim();
      var stageLabel = String(fd.get('stageLabel') || '').trim();
      if (!name) { toast('请填写档案称呼'); return; }
      var createdRes = await apiPost('/profiles', { name: name, tag: stageLabel, facts: { conditionNote: stageLabel } });
      var newKey = (createdRes && createdRes.profileKey) || ('aki-u-' + Date.now());
      var created = {
        profileKey: newKey,
        name: name,
        tag: stageLabel,
        is_demo: 0,
        createdOn: '2026-11-27',
        meta: {
          stageLabel: stageLabel,
          subtypeNote: '自建真实档案',
          conditionNote: stageLabel,
          kdigoFacts: '待补充个人基线 SCr 与急性期肌酐/尿量变化',
          etiologyTriad: '待补充肾前性/肾性/肾后性三因排查记录',
          preferInterventional: false
        },
        actionPlan: ['请配置本机专用资料目录，并录入个人基线 SCr、eGFR、血钾或泌尿系超声排查记录。'],
        workups: [], labs: [], treatments: [], questions: [], hospitals: [], emergencyHospitals: [], scoreInputs: null, reports: [], docs: [], savedTrials: [], journal: []
      };
      state.profiles[newKey] = created;
      state.activeProfileKey = newKey;
      state.scoreDraft = null;
      state.scoreSynced = true;
      closeModal();
      renderMain();
      toast('已创建并切换至：' + name);
      return;
    }

    if (form.id === 'form-datadir') {
      var dir = String(fd.get('dir') || '').trim();
      if (isForbiddenDir(dir)) {
        toast('拒绝主目录、桌面、下载根目录或 /tmp，请输入专用资料子目录');
        return;
      }
      var res = await apiPost('/data-dir', { dir: dir });
      if (res && res.ok === false) {
        toast(res.error || '目录校验未通过');
        return;
      }
      state.dataDir = (res && res.dir) || dir;
      renderMain();
      toast('数据目录已挂载：' + state.dataDir);
      return;
    }

    if (form.id === 'form-upload') {
      var fileInput = document.getElementById('upload-file');
      var file = fileInput && fileInput.files && fileInput.files[0];
      if (!file) { toast('请先选择文件'); return; }
      var MAX_UPLOAD_BYTES = 32 * 1024 * 1024;
      if (file.size > MAX_UPLOAD_BYTES) {
        fileInput.value = '';
        render();
        toast('文件超过 32MB 上限（413 守卫）');
        return;
      }
      toast('已提交解析：' + file.name);
      return;
    }
  });

  function render() { return renderMain(); }
  global.AKI_APP = { state: state, render: renderMain };
  renderMain();
})(typeof window !== 'undefined' ? window : globalThis);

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
})();