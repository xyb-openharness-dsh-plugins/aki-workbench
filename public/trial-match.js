/* 35 号 · 临床试验展示层粗筛纯函数（小护肾宝 AkiPal · 急性肾损伤 AKI · CX-008）
 * 规则：
 * 1. 可被 Node new Function 直接加载（无 ESM import/export 语法）；
 * 2. 仅从患者已确认档案字段与试验快照真实字段（title/studyType）对照；
 * 3. 健康志愿者/预防性疫苗试验触发硬性排除，直接返回 pct: 0, tier: '硬性条件不满足'；
 * 4. 待确认字段按 0 计（不送分），可对照项 < 2 不给百分数（返回 pct: null）；
 * 5. 证据链三态（match / mismatch / unknown），mismatch(✕) 与 unknown(?) 排在前面。
 */
(function (global) {
  'use strict';

  var HEALTHY_VOLUNTEER_RE = /(healthy\s+volunteer|healthy\s+subject|healthy\s+adult|健康志愿者|健康受试者|健康人群|preventive\s+vaccine|prophylactic\s+vaccine|预防性疫苗)/i;
  var AKI_TITLE_RE = /(acute\s+kidney\s+injury|\baki\b|acute\s+renal\s+failure|nephrotox|cisplatin.*kidney|interstitial\s+nephritis|crrt|renal\s+replacement|ureteral\s+obstruction|hydronephrosis|急性肾损伤|急性肾衰竭|间质性肾炎|肾毒性|肾脏替代|尿路梗阻)/i;
  var STRICT_AKI_RE = /(acute\s+kidney\s+injury|\baki\b|急性肾损伤|急性肾衰竭|免疫性肾炎|肾毒性)/i;
  var INTERVENTIONAL_RE = /interventional|干预/i;
  var OBSERVATIONAL_RE = /observational|观察/i;

  function normText(v) {
    return String(v == null ? '' : v).trim();
  }

  function statusRank(s) {
    if (s === 'mismatch') return 0;
    if (s === 'unknown') return 1;
    return 2;
  }

  function matchTrial(profileFacts, trial) {
    var facts = profileFacts && typeof profileFacts === 'object' ? profileFacts : {};
    var title = normText(trial && trial.title);
    var studyType = normText(trial && trial.studyType);
    var populationText = normText(trial && (trial.population || trial.eligibility || trial.status || ''));
    var combinedText = title + ' ' + populationText;
    var evidence = [];

    // 0. 硬性排除门禁：健康志愿者 / 预防性疫苗研究不适用于 AKI 患者
    if (HEALTHY_VOLUNTEER_RE.test(combinedText)) {
      evidence.push({
        label: '受试者人群硬性排除',
        status: 'mismatch',
        patientValue: normText(facts.conditionNote) || '急性肾损伤（AKI）患者档案',
        requirement: '该条目面向健康志愿者或预防性疫苗受试者，属于硬性条件不满足（须排除）',
        source: '快照标题/受试者口径 · 状态未核实，需核对方案原文'
      });
      evidence.push({
        label: '方案原文核对提示',
        status: 'unknown',
        patientValue: '无法自动匹配后续入排细则',
        requirement: '已触发硬性排除，如确需核实请查看官方登记页原文',
        source: '快照核对 · 待确认'
      });
      return {
        pct: 0,
        tier: '硬性条件不满足',
        tierLabel: '硬性条件不满足',
        matched: 0,
        comparable: 1,
        total: evidence.length,
        denomText: '0 / ' + evidence.length + ' 项对得上（命中健康志愿者/预防性疫苗硬性排除 · 仅登记字段对照，不是入组资格 · 状态未核实，以官方登记页为准）',
        evidence: evidence
      };
    }

    // 1. 疾病范围对照
    var conditionNote = normText(facts.conditionNote);
    if (!conditionNote) {
      evidence.push({
        label: '疾病范围对照',
        status: 'unknown',
        patientValue: '档案未填写已确认 AKI 诱因与肾功变化记录（待确认，需核对方案原文）',
        requirement: title || '研究标题未标明',
        source: '档案基础字段 · 待确认'
      });
    } else if (STRICT_AKI_RE.test(title) || (AKI_TITLE_RE.test(title) && /AKI|急性肾损伤|肾炎|顺铂|梗阻|双\s*J\s*管|CRRT|肌酐/i.test(conditionNote))) {
      evidence.push({
        label: '疾病范围对照',
        status: 'match',
        patientValue: conditionNote,
        requirement: '标题命中急性肾损伤（AKI）/ 肾毒性 / 肾功能恢复研究范围',
        source: '已确认临床记录'
      });
    } else {
      evidence.push({
        label: '疾病范围对照',
        status: 'mismatch',
        patientValue: conditionNote,
        requirement: title ? ('标题「' + title.slice(0, 48) + '」未见 AKI 相关关键词') : '研究标题缺失',
        source: '已确认临床记录'
      });
    }

    // 2. 研究类型对照
    var preferInterventional = facts.preferInterventional;
    if (preferInterventional === undefined || preferInterventional === null || !studyType) {
      evidence.push({
        label: '研究类型对照',
        status: 'unknown',
        patientValue: preferInterventional == null ? '未设定是否优先干预性研究' : String(preferInterventional),
        requirement: studyType || '研究类型字段缺失（条目无法结构化，需核对方案原文）',
        source: '患者偏好 / 快照 studyType'
      });
    } else if ((preferInterventional && INTERVENTIONAL_RE.test(studyType)) || (!preferInterventional && OBSERVATIONAL_RE.test(studyType))) {
      evidence.push({
        label: '研究类型对照',
        status: 'match',
        patientValue: preferInterventional ? '关注干预性研究' : '关注观察性/随访研究',
        requirement: studyType,
        source: '快照 studyType'
      });
    } else {
      evidence.push({
        label: '研究类型对照',
        status: 'mismatch',
        patientValue: preferInterventional ? '关注干预性研究' : '关注观察性/随访研究',
        requirement: studyType,
        source: '快照 studyType'
      });
    }

    // 3. KDIGO 客观要素基线记录对照
    var kdigoFacts = normText(facts.kdigoFacts);
    if (!kdigoFacts) {
      evidence.push({
        label: 'KDIGO 客观要素记录',
        status: 'unknown',
        patientValue: '待确认（尚未登记基线肌酐与 48h/7d 肌酐/尿量变化事实，需核对方案原文）',
        requirement: 'AKI 临床研究通常需提供个人基线 SCr 与急性期肌酐/尿量变化事实',
        source: 'KDIGO 要素建档 · 待确认'
      });
    } else if (/基线|SCr|肌酐|尿量|eGFR/.test(kdigoFacts)) {
      evidence.push({
        label: 'KDIGO 客观要素记录',
        status: 'match',
        patientValue: kdigoFacts,
        requirement: '具备已记录基线 SCr 与急性期动态数据（具体入排以方案原文为准）',
        source: 'KDIGO 要素建档'
      });
    } else {
      evidence.push({
        label: 'KDIGO 客观要素记录',
        status: 'mismatch',
        patientValue: kdigoFacts,
        requirement: '需明确基线肌酐与 AKI 客观实验室记录',
        source: 'KDIGO 要素建档'
      });
    }

    // 4. 三因排查记录对照
    var etiologyTriad = normText(facts.etiologyTriad);
    if (!etiologyTriad) {
      evidence.push({
        label: '肾前/肾性/肾后性排查记录',
        status: 'unknown',
        patientValue: '待确认（尚未登记超声排梗阻或肾毒性/免疫诱因排查记录，需核对方案原文）',
        requirement: '部分 AKI 试验按肾前性、药物/免疫肾性或梗阻性病因分别设立入排条件',
        source: '三因排查清单 · 待确认'
      });
    } else {
      evidence.push({
        label: '肾前/肾性/肾后性排查记录',
        status: 'match',
        patientValue: etiologyTriad,
        requirement: '已具备病因排查客观记录，可用于方案原文逐项核对',
        source: '三因排查清单'
      });
    }

    evidence.sort(function (a, b) {
      return statusRank(a.status) - statusRank(b.status);
    });

    var comparable = evidence.filter(function (e) { return e.status !== 'unknown'; }).length;
    var matched = evidence.filter(function (e) { return e.status === 'match'; }).length;
    var pct = comparable < 2 ? null : Math.round((matched / evidence.length) * 100);
    var tier = pct === null ? '待补充' : (pct >= 75 ? '字段都对得上' : (pct >= 40 ? '部分对得上' : '仅少量对得上'));

    return {
      pct: pct,
      tier: tier,
      tierLabel: tier,
      matched: matched,
      comparable: comparable,
      total: evidence.length,
      denomText: matched + ' / ' + evidence.length + ' 项对得上（可对照 ' + comparable + ' 项，待确认按 0 计 · 登记字段符合度不是入组资格 · 状态未核实，快照以官方登记页为准）',
      evidence: evidence
    };
  }

  global.TrialMatch = { matchTrial: matchTrial };
  global.AKI_TRIAL_MATCH = global.TrialMatch;
})(typeof window !== 'undefined' ? window : globalThis);
