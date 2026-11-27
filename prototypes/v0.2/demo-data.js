/* 小护肾宝（AkiPal）· 急性肾损伤（AKI · CX-008）· 演示数据（全部为合成示例资料） */
(function (global) {
  'use strict';

  var APP_INFO = {
    version: 'v0.1.0',
    build: '2026-11-27',
    notice: '演示数据（合成示例）· 仅做第①层事实整理与第②层患者向解释 · 不作 KDIGO 分期裁定，不替代肾科/肿瘤科医生诊治'
  };

  var METRIC_GROUPS = [
    {
      key: 'renal_core',
      title: '肾功能与 KDIGO 客观要素',
      order: 1,
      desc: '血肌酐（SCr）、eGFR、血尿素氮（BUN）与 24h 尿量（须对照个人基线肌酐与 48h/7d 变化事实，不自动裁定分期）'
    },
    {
      key: 'electrolyte',
      title: '电解质、酸碱平衡与尿蛋白监测',
      order: 2,
      desc: '血钾（K⁺ ≥5.5 mmol/L 触发高钾限钾与心电监护红线）、碳酸氢根（HCO₃⁻）与尿蛋白/肌酐比值（UPCR）'
    },
    {
      key: 'symptom_discrete',
      title: '少尿与水肿离散节点追踪（离散点模式）',
      order: 3,
      desc: '每日少尿警报事件与下肢/眼睑水肿自评节点（一图秀使用 chartMode: "dots" 离散点展示，不强行连线）'
    }
  ];

  var METRIC_DEFS = [
    {
      code: 'scr',
      title: '血肌酐（SCr）',
      shortTitle: '血肌酐 SCr',
      unit: 'μmol/L',
      group: 'renal_core',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '45–104 μmol/L（对照个人基线）',
      safetyNote: 'KDIGO 客观要素核对：48 小时内升高 ≥26.5 μmol/L（0.3 mg/dL）或 7 天内较基线升高 ≥1.5 倍为重要客观变化事实；复查时标注近期是否接触顺铂、造影剂或 NSAIDs。'
    },
    {
      code: 'egfr',
      title: '估算肾小球滤过率（eGFR）',
      shortTitle: 'eGFR',
      unit: 'mL/min/1.73m²',
      group: 'renal_core',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '≥ 90 mL/min/1.73m²',
      safetyNote: '用药调量红线：AKI 期间严禁自行服布洛芬/双氯芬酸/塞来昔布等 NSAIDs 止痛药；所有经肾排泄药物（抗菌药物、化疗药、造影剂、降糖药）须按当前 eGFR 与医生或临床药师核对剂量。'
    },
    {
      code: 'bun',
      title: '血尿素氮（BUN）',
      shortTitle: '尿素氮 BUN',
      unit: 'mmol/L',
      group: 'renal_core',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '2.9–8.2 mmol/L',
      safetyNote: 'BUN 与 SCr 同步追踪可协助医生区分容量不足（肾前性脱水）与肾实质损伤；使用大剂量糖皮质激素或高蛋白饮食也可能使 BUN 相对偏高。'
    },
    {
      code: 'urine_24h',
      title: '24 小时尿量',
      shortTitle: '24h 尿量',
      unit: 'mL/24h',
      group: 'renal_core',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '1000–2000 mL/24h',
      safetyNote: '少尿与多尿双轨核对：24h 尿量 <400 mL 属于少尿红线（<100 mL 为无尿），须即刻联系肾科并严格限钾；双 J 管解除梗阻后若 24h 尿量 >2500 mL，须留意多尿期脱水与低钾并向医生确认补液方案。'
    },
    {
      code: 'potassium',
      title: '血钾（K⁺）',
      shortTitle: '血钾 K⁺',
      unit: 'mmol/L',
      group: 'electrolyte',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '3.5–5.1 mmol/L',
      safetyNote: '高钾红线：血钾 ≥5.5 mmol/L 或少尿期必须严格限钾（避开香蕉、橙汁、土豆、菌菇、低钠代盐），警惕心悸、胸闷、口周麻木或四肢乏力，出现即刻急诊心电图与肾科处理防心律失常。'
    },
    {
      code: 'hco3',
      title: '血清碳酸氢根（HCO₃⁻）',
      shortTitle: '碳酸氢根 HCO₃⁻',
      unit: 'mmol/L',
      group: 'electrolyte',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '22–29 mmol/L',
      safetyNote: 'AKI 急性期易伴代谢性酸中毒（HCO₃⁻ 下降）；复查生化或血气时一并记录，若伴呼吸深快或显著乏力须及时向主诊医生反馈。'
    },
    {
      code: 'upcr',
      title: '尿蛋白/肌酐比值（UPCR）',
      shortTitle: '尿蛋白 UPCR',
      unit: 'mg/g',
      group: 'electrolyte',
      kind: 'numeric',
      chartMode: 'line',
      refRange: '< 150 mg/g',
      safetyNote: '顺铂肾小管损伤或 ICI 免疫相关间质性肾炎（ICI-AIN）常伴轻中度蛋白尿与无菌性白细胞尿；随访 UPCR 变化供肾科医生综合评估。'
    },
    {
      code: 'oliguria_flag',
      title: '少尿/尿量骤减警报频次',
      shortTitle: '少尿警报',
      unit: '次/日',
      group: 'symptom_discrete',
      kind: 'discrete',
      chartMode: 'dots',
      refRange: '0 次/日',
      safetyNote: '离散节点指标（chartMode: dots）：记录每日单次排尿量明显减少、超过 6 小时无排尿或 24h 尿量跌破 400 mL 的警报次数，不强行连线。'
    },
    {
      code: 'edema_score',
      title: '下肢/眼睑水肿自评点',
      shortTitle: '水肿节点',
      unit: '级(0-3)',
      group: 'symptom_discrete',
      kind: 'discrete',
      chartMode: 'dots',
      refRange: '0 级（无水肿）',
      safetyNote: '离散节点指标（chartMode: dots）：0=无水肿，1=踝周轻度凹陷，2=小腿中度水肿或晨起眼睑浮肿，3=明显全身水肿或伴平卧气促（须立即就医评估容量负荷）。'
    }
  ];

  var PROFILES = {
    'aki-a': {
      profileKey: 'aki-a',
      name: '周先生（示例）',
      tag: '顺铂+ICI 免疫性肾炎急性期',
      is_demo: 1,
      createdOn: '2026-10-12',
      meta: {
        stageLabel: '顺铂 + PD-1 免疫治疗相关急性肾损伤（急性期 · 激素干预中）',
        subtypeNote: '个人基线 SCr 76 μmol/L · 峰值 SCr 246 μmol/L · 暂停肾毒性药 + 甲泼尼龙/泼尼松序贯回落期',
        conditionNote: '抗肿瘤顺铂联合 PD-1 免疫检查点抑制剂后急性肾损伤（AKI · 疑似 ICI 相关急性间质性肾炎 / 肾性因素排查中）',
        kdigoFacts: '已记录个人基线 SCr 76 μmol/L（2026-10-02），10-18 峰值 246 μmol/L（较基线升高 3.2 倍），11-24 复查回落至 118 μmol/L',
        etiologyTriad: '已完成肾前性/肾性/肾后性三因排查：泌尿系超声排除双肾积水梗阻；尿检见无菌性白细胞尿与轻度蛋白尿；近期暴露顺铂与 PD-1 单抗及短程 PPI',
        preferInterventional: true
      },
      actionPlan: [
        '红线一（严禁 NSAIDs 与核对 eGFR 调量）：严禁自行服用布洛芬、双氯芬酸、塞来昔布等止痛药；近期 eGFR 56 mL/min/1.73m²，任何抗菌/镇痛/造影检查前务必主动出示最新肌酐与 eGFR 核对剂量。',
        '红线二（少尿与高钾监测）：曾出现血钾 5.6 mmol/L，继续执行低钾饮食核对（避开香蕉、橙汁、土豆与低钠代盐），如出现心悸、乏力或 24h 尿量 <400 mL 即刻急诊查血钾与心电图。',
        '激素减量与复查节奏：记录每日泼尼松晨服剂量、空腹指尖血糖与家庭血压，每周复查 SCr、eGFR、K⁺、HCO₃⁻ 供肾科与肿瘤科联合评估后续方案。'
      ],
      workups: [
        {
          id: 'wa-1',
          date: '2026-10-18',
          category: 'KDIGO客观要素基线',
          title: '基线与急性期肌酐/尿量客观对照建档',
          baseline_scr: '76 μmol/L (2026-10-02)',
          etiology_axis: 'KDIGO客观要素基线',
          trigger_factor: '顺铂 75mg/m² + PD-1 单抗第 3 周期后第 11 天',
          imaging_finding: '待行泌尿系超声',
          urinalysis_note: '尿白细胞 2+（尿培养阴性），尿蛋白 1+，红细胞 3/HP',
          result: '基线 SCr 76 μmol/L → 10-18 急诊 SCr 246 μmol/L，eGFR 24 mL/min/1.73m²，24h 尿量 520 mL，血钾 5.6 mmol/L（已同步行心电图未见尖峰 T 波）',
          status: '已确认',
          source: '三甲医院肾内科急诊'
        },
        {
          id: 'wa-2',
          date: '2026-10-19',
          category: '三因排查·肾后性与肾前性',
          title: '双肾输尿管膀胱超声 + 容量状态核查',
          baseline_scr: '76 μmol/L',
          etiology_axis: '肾后性排查 / 肾前性排查',
          trigger_factor: '排查尿路梗阻与化疗后呕吐脱水',
          imaging_finding: '双肾大小形态正常，皮质回声稍增强，未见肾盂积水及输尿管扩张，膀胱残余尿 <20 mL',
          urinalysis_note: 'FENa 2.1%，尿渗透压 310 mOsm/kg',
          result: '超声未见尿路梗阻（排除肾后性积水）；充分等渗液水化 48h 后肌酐仍维持 238 μmol/L，肾科重点排查 ICI 相关急性间质性肾炎与顺铂肾小管损伤',
          status: '已确认',
          source: '超声科 / 肾内科'
        },
        {
          id: 'wa-3',
          date: '2026-11-18',
          category: '三因排查·肾性随访',
          title: '激素干预 4 周后尿沉渣与 UPCR 复评',
          baseline_scr: '76 μmol/L',
          etiology_axis: '肾性排查',
          trigger_factor: '已暂停顺铂与 PD-1，并停用泮托拉唑（PPI）',
          imaging_finding: '未复查超声',
          urinalysis_note: '尿白细胞转阴，UPCR 降至 142 mg/g',
          result: 'SCr 持续回落至 118 μmol/L（eGFR 56），血钾回落至 4.3 mmol/L，尿量恢复至 1680 mL/24h',
          status: '已确认',
          source: '肾内科随访门诊'
        }
      ],
      labs: [
        { id: 'la-1', code: 'scr', value: 76, unit: 'μmol/L', date: '2026-10-02', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '第 3 周期顺铂+ICI 治疗前个人基线', source: '周期前化验单' },
        { id: 'la-2', code: 'scr', value: 246, unit: 'μmol/L', date: '2026-10-18', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '周期后第 11 天，当时合并服 PPI；已核查未服 NSAIDs', source: '急诊生化' },
        { id: 'la-3', code: 'scr', value: 212, unit: 'μmol/L', date: '2026-10-24', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '水化+甲泼尼龙静脉 4 天后', source: '住院生化' },
        { id: 'la-4', code: 'scr', value: 158, unit: 'μmol/L', date: '2026-11-05', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '序贯口服泼尼松减量期', source: '门诊复查' },
        { id: 'la-5', code: 'scr', value: 118, unit: 'μmol/L', date: '2026-11-24', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '持续避开 NSAIDs 与肾毒性药', source: '近期复查' },

        { id: 'la-6', code: 'egfr', value: 88, unit: 'mL/min/1.73m²', date: '2026-10-02', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', drugNote: '基线', source: '周期前化验单' },
        { id: 'la-7', code: 'egfr', value: 24, unit: 'mL/min/1.73m²', date: '2026-10-18', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', drugNote: '需严格按 eGFR 核对所有药物剂量', source: '急诊生化' },
        { id: 'la-8', code: 'egfr', value: 29, unit: 'mL/min/1.73m²', date: '2026-10-24', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '住院生化' },
        { id: 'la-9', code: 'egfr', value: 41, unit: 'mL/min/1.73m²', date: '2026-11-05', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '门诊复查' },
        { id: 'la-10', code: 'egfr', value: 56, unit: 'mL/min/1.73m²', date: '2026-11-24', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '近期复查' },

        { id: 'la-11', code: 'potassium', value: 4.1, unit: 'mmol/L', date: '2026-10-02', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', source: '周期前化验单' },
        { id: 'la-12', code: 'potassium', value: 5.6, unit: 'mmol/L', date: '2026-10-18', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', drugNote: '高钾红线：启动严格限钾饮食与降钾树脂/心电监护', source: '急诊生化' },
        { id: 'la-13', code: 'potassium', value: 4.9, unit: 'mmol/L', date: '2026-10-24', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', drugNote: '限钾饮食中', source: '住院生化' },
        { id: 'la-14', code: 'potassium', value: 4.5, unit: 'mmol/L', date: '2026-11-05', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', source: '门诊复查' },
        { id: 'la-15', code: 'potassium', value: 4.3, unit: 'mmol/L', date: '2026-11-24', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', source: '近期复查' },

        { id: 'la-16', code: 'bun', value: 5.4, unit: 'mmol/L', date: '2026-10-02', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '基线' },
        { id: 'la-17', code: 'bun', value: 16.8, unit: 'mmol/L', date: '2026-10-18', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '急诊生化' },
        { id: 'la-18', code: 'bun', value: 11.4, unit: 'mmol/L', date: '2026-11-05', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '门诊复查' },
        { id: 'la-19', code: 'bun', value: 8.6, unit: 'mmol/L', date: '2026-11-24', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '近期复查' },

        { id: 'la-20', code: 'hco3', value: 24.5, unit: 'mmol/L', date: '2026-10-02', org: '本院检验科', method: '血气/生化', refRange: '22–29', source: '基线' },
        { id: 'la-21', code: 'hco3', value: 18.2, unit: 'mmol/L', date: '2026-10-18', org: '本院检验科', method: '血气/生化', refRange: '22–29', source: '急诊生化' },
        { id: 'la-22', code: 'hco3', value: 22.8, unit: 'mmol/L', date: '2026-11-24', org: '本院检验科', method: '血气/生化', refRange: '22–29', source: '近期复查' },

        { id: 'la-23', code: 'urine_24h', value: 1650, unit: 'mL/24h', date: '2026-10-02', org: '居家量杯记录', method: '24h 记量', refRange: '1000–2000', source: '基线自记' },
        { id: 'la-24', code: 'urine_24h', value: 520, unit: 'mL/24h', date: '2026-10-18', org: '肾科病房', method: '24h 记量', refRange: '1000–2000', source: '住院出入量单' },
        { id: 'la-25', code: 'urine_24h', value: 1180, unit: 'mL/24h', date: '2026-10-24', org: '肾科病房', method: '24h 记量', refRange: '1000–2000', source: '住院出入量单' },
        { id: 'la-26', code: 'urine_24h', value: 1540, unit: 'mL/24h', date: '2026-11-05', org: '居家量杯记录', method: '24h 记量', refRange: '1000–2000', source: '居家出入量' },
        { id: 'la-27', code: 'urine_24h', value: 1680, unit: 'mL/24h', date: '2026-11-24', org: '居家量杯记录', method: '24h 记量', refRange: '1000–2000', source: '居家出入量' },

        { id: 'la-28', code: 'upcr', value: 680, unit: 'mg/g', date: '2026-10-18', org: '本院检验科', method: '晨尿测定', refRange: '<150', source: '急诊尿检' },
        { id: 'la-29', code: 'upcr', value: 295, unit: 'mg/g', date: '2026-11-05', org: '本院检验科', method: '晨尿测定', refRange: '<150', source: '门诊尿检' },
        { id: 'la-30', code: 'upcr', value: 142, unit: 'mg/g', date: '2026-11-24', org: '本院检验科', method: '晨尿测定', refRange: '<150', source: '近期尿检' },

        { id: 'la-31', code: 'oliguria_flag', value: 2, unit: '次/日', date: '2026-10-18', org: '病房记录', method: '离散节点', refRange: '0', source: '急性期日记' },
        { id: 'la-32', code: 'oliguria_flag', value: 1, unit: '次/日', date: '2026-10-22', org: '病房记录', method: '离散节点', refRange: '0', source: '住院日记' },
        { id: 'la-33', code: 'oliguria_flag', value: 0, unit: '次/日', date: '2026-11-05', org: '居家日记', method: '离散节点', refRange: '0', source: '随访日记' },
        { id: 'la-34', code: 'oliguria_flag', value: 0, unit: '次/日', date: '2026-11-24', org: '居家日记', method: '离散节点', refRange: '0', source: '随访日记' },

        { id: 'la-35', code: 'edema_score', value: 2, unit: '级(0-3)', date: '2026-10-18', org: '病房记录', method: '离散节点', refRange: '0', source: '急性期查体' },
        { id: 'la-36', code: 'edema_score', value: 1, unit: '级(0-3)', date: '2026-10-26', org: '病房记录', method: '离散节点', refRange: '0', source: '出院前查体' },
        { id: 'la-37', code: 'edema_score', value: 0, unit: '级(0-3)', date: '2026-11-24', org: '居家日记', method: '离散节点', refRange: '0', source: '居家自评' }
      ],
      treatments: [
        {
          id: 'ta-1',
          kind: 'hydration',
          date: '2026-10-18',
          endDate: '2026-10-25',
          title: '停用顺铂/ICI/PPI + 精准等渗水化与降钾监护',
          category: '水化与降钾监护',
          detail: '入院即刻暂停顺铂、PD-1 单抗及泮托拉唑；按出入量平衡精准等渗补液，并给予降钾树脂与严格低钾饮食控制血钾从 5.6 降至 4.9 mmol/L。',
          safetyNote: 'AKI 期严禁自行使用 NSAIDs 止痛药；血钾 ≥5.5 mmol/L 时严控高钾食物并监测心电图。',
          status: '已完成急性期稳定',
          org: '肾内科住院部'
        },
        {
          id: 'ta-2',
          kind: 'steroid',
          date: '2026-10-20',
          endDate: '2026-11-26',
          title: '甲泼尼龙静脉冲击 → 口服泼尼松规范阶梯减量',
          category: '激素干预（ICI-AIN）',
          detail: '肾科会诊考虑 ICI 相关急性间质性肾炎，予甲泼尼龙 60mg QD 静脉 5 天后改口服泼尼松并按周规范缓慢减量，SCr 由 246 回落至 118 μmol/L。',
          safetyNote: '激素减量须遵肾科与肿瘤科医嘱，切勿自行骤停以防反弹；同步监测血糖与血压。',
          status: '缓慢减量随访中',
          org: '肾内科 / 肿瘤内科 MDT'
        },
        {
          id: 'ta-3',
          kind: 'crrt',
          date: '2026-10-18',
          endDate: '2026-10-21',
          title: '床旁 CRRT 备用评估（未启动透析·持续监护）',
          category: 'CRRT 备用评估',
          detail: '10-18 高钾 5.6 mmol/L 且尿量下降至 520 mL 时肾科完成床旁 CRRT 指征评估；经药物降钾与水化利尿反应良好，最终未启动透析。',
          safetyNote: '记录 CRRT 评估指征（难治性高钾、酸中毒、容量过负荷或无尿）便于急诊沟通。',
          status: '已解除警戒',
          org: '肾内科血液净化组'
        }
      ],
      questions: [
        { id: 'qa-1', date: '2026-11-24', text: 'SCr 已回落至 118 μmol/L（基线 76），泼尼松下一阶段减量速度是否维持每周减 5mg？', answered: false, is_private: false },
        { id: 'qa-2', date: '2026-11-24', text: '后续肿瘤治疗复评时，是否需要规避顺铂与重新评估 PD-1 重启风险？', answered: false, is_private: false },
        { id: 'qa-3', date: '2026-11-25', text: '近期偶尔关节酸痛，哪些非 NSAIDs 的止痛方式在当前 eGFR 56 下相对安全？', answered: false, is_private: false }
      ],
      hospitals: [
        { id: 'ha-1', name: '三甲医院肿瘤肾脏病联合门诊（示例）', role: '主诊 MDT', note: '肾内科 + 肿瘤内科 + 临床药师联合随访' }
      ],
      reports: [
        { id: 'ra-1', title: '2026-10-18 急诊肾功电解质与心电图.pdf', date: '2026-10-18', type: '急诊检验', status: '已确认', source: '急诊检验科' },
        { id: 'ra-2', title: '2026-10-19 双肾输尿管膀胱超声报告.pdf', date: '2026-10-19', type: '超声影像', status: '已确认', source: '超声科' },
        { id: 'ra-3', title: '2026-11-24 肾功/血钾/碳酸氢根/UPCR 复查单.pdf', date: '2026-11-24', type: '检验报告', status: '已整理', source: '本院检验科' }
      ],
      docs: [
        { id: 'da-1', title: '肾内科住院出院小结原件.pdf', filePath: 'reports/2026-10-28-aki-discharge.pdf', mimeType: 'application/pdf', date: '2026-10-28' }
      ],
      savedTrials: [],
      journal: [
        { id: 'ja-1', date: '2026-11-24', mood: '稳步回落', note: '今天复查肌酐降到 118、血钾 4.3，24 小时尿量稳定在 1680 mL，脚踝水肿完全消退。', is_private: false },
        { id: 'ja-2', date: '2026-11-16', mood: '需要沟通', note: '（私密）暂停免疫治疗已经快一个月，心里很焦虑肿瘤会不会进展，但又不敢在孩子面前表现出来。', is_private: true }
      ]
    },

    'aki-b': {
      profileKey: 'aki-b',
      name: '吴女士（示例）',
      tag: '盆腔肿瘤双 J 管解除梗阻恢复期',
      is_demo: 1,
      createdOn: '2026-09-25',
      meta: {
        stageLabel: '盆腔肿瘤外压输尿管致肾后性 AKI · 双 J 管置入解除梗阻恢复期',
        subtypeNote: '个人基线 SCr 68 μmol/L · 梗阻峰值 312 μmol/L → 双 J 管引流后回落至 92 μmol/L（关注更换周期与多尿电解质）',
        conditionNote: '盆腔腹膜后肿瘤压迫双侧输尿管所致肾后性梗阻急性肾损伤（AKI · 双 J 管置入解除梗阻恢复随访期）',
        kdigoFacts: '基线 SCr 68 μmol/L，09-28 梗阻峰值 312 μmol/L 且 24h 尿量降至 340 mL（少尿红线），置入双 J 管后逐步恢复至 SCr 92 μmol/L、eGFR 62',
        etiologyTriad: '肾后性梗阻明确：泌尿系超声与 CT 示双侧重度肾盂积水、盆腔腹膜后病灶外压输尿管下段；双 J 管解除梗阻后肾功能快速改善',
        preferInterventional: false
      },
      actionPlan: [
        '双 J 管维护与更换倒计时：2026-09-29 置入双侧输尿管双 J 管，须按泌尿外科医嘱每 3 个月复查超声并预约更换，防止结壳或再次梗阻。',
        '红线一（严禁 NSAIDs 与造影剂前置核对）：切勿自行服止痛片缓解置管后下腹不适；盆腔增强 CT 前务必向放射科提供最新 eGFR 并核对水化方案。',
        '红线二（尿量与血钾双轨盯防）：若突然出现 24h 尿量骤减 <400 mL、发热寒战或腰痛，警惕双 J 管移位/堵塞/感染，须立即急诊；恢复期亦须监测血钾避免过高或过低。'
      ],
      workups: [
        {
          id: 'wb-1',
          date: '2026-09-28',
          category: '三因排查·肾后性梗阻',
          title: '急诊泌尿系超声与盆腔平扫 CT',
          baseline_scr: '68 μmol/L (2026-08-15)',
          etiology_axis: '肾后性排查',
          trigger_factor: '盆腔直肠/腹膜后肿大淋巴结外压双侧输尿管下段',
          imaging_finding: '双侧肾盂分离 2.6 cm / 2.2 cm，双侧输尿管上中段全程扩张，膀胱空虚',
          urinalysis_note: '尿红细胞 1+，亚硝酸盐阴性',
          result: '明确肾后性双侧输尿管梗阻；急诊 SCr 312 μmol/L、eGFR 15、血钾 5.7 mmol/L、24h 尿量 340 mL',
          status: '已确认',
          source: '泌尿外科 / 影像科'
        },
        {
          id: 'wb-2',
          date: '2026-09-29',
          category: '梗阻解除手术记录',
          title: '膀胱镜下双侧输尿管双 J 管置入引流术',
          baseline_scr: '68 μmol/L',
          etiology_axis: '肾后性排查',
          trigger_factor: '解除双侧输尿管外压梗阻',
          imaging_finding: '术中见双侧管腔受压变窄，成功置入 F6 双 J 管并引流出清亮尿液',
          urinalysis_note: '术后 24h 尿量增至 2650 mL（梗阻后多尿期）',
          result: '双 J 管位置良好，术后 48h 联合短期 CRRT 渡过高钾窗口后顺利撤机，肾功呈稳定恢复趋势',
          status: '已确认',
          source: '泌尿外科手术室'
        },
        {
          id: 'wb-3',
          date: '2026-11-15',
          category: '超声随访复核',
          title: '置管后 6 周双肾积水复查超声',
          baseline_scr: '68 μmol/L',
          etiology_axis: '肾后性排查',
          trigger_factor: '评估双 J 管通畅度',
          imaging_finding: '双肾盂积水基本消退（分离 <0.6 cm），双 J 管在位未见明显结石附着',
          urinalysis_note: '尿常规白细胞阴性，偶见少量红细胞（置管摩擦相关）',
          result: '引流通畅，SCr 稳定在 92 μmol/L，预约 2026-12 下旬泌尿外科评估换管',
          status: '已确认',
          source: '超声科 / 泌尿外科'
        }
      ],
      labs: [
        { id: 'lb-1', code: 'scr', value: 312, unit: 'μmol/L', date: '2026-09-28', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '梗阻急性期峰值', source: '急诊生化' },
        { id: 'lb-2', code: 'scr', value: 186, unit: 'μmol/L', date: '2026-10-04', org: '本院检验科', method: '酶法', refRange: '45–104', drugNote: '双 J 管置入术后第 5 天', source: '住院生化' },
        { id: 'lb-3', code: 'scr', value: 124, unit: 'μmol/L', date: '2026-10-20', org: '本院检验科', method: '酶法', refRange: '45–104', source: '门诊复查' },
        { id: 'lb-4', code: 'scr', value: 92, unit: 'μmol/L', date: '2026-11-22', org: '本院检验科', method: '酶法', refRange: '45–104', source: '近期复查' },

        { id: 'lb-5', code: 'egfr', value: 15, unit: 'mL/min/1.73m²', date: '2026-09-28', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '急诊生化' },
        { id: 'lb-6', code: 'egfr', value: 27, unit: 'mL/min/1.73m²', date: '2026-10-04', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '住院生化' },
        { id: 'lb-7', code: 'egfr', value: 44, unit: 'mL/min/1.73m²', date: '2026-10-20', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '门诊复查' },
        { id: 'lb-8', code: 'egfr', value: 62, unit: 'mL/min/1.73m²', date: '2026-11-22', org: '本院检验科', method: 'CKD-EPI', refRange: '≥90', source: '近期复查' },

        { id: 'lb-9', code: 'potassium', value: 5.7, unit: 'mmol/L', date: '2026-09-28', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', drugNote: '梗阻少尿高钾红线', source: '急诊生化' },
        { id: 'lb-10', code: 'potassium', value: 4.4, unit: 'mmol/L', date: '2026-10-04', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', drugNote: '多尿期注意监测电解质', source: '住院生化' },
        { id: 'lb-11', code: 'potassium', value: 3.9, unit: 'mmol/L', date: '2026-10-20', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', source: '门诊复查' },
        { id: 'lb-12', code: 'potassium', value: 4.0, unit: 'mmol/L', date: '2026-11-22', org: '本院检验科', method: '离子选择电极', refRange: '3.5–5.1', source: '近期复查' },

        { id: 'lb-13', code: 'urine_24h', value: 340, unit: 'mL/24h', date: '2026-09-28', org: '急诊记量', method: '24h 记量', refRange: '1000–2000', drugNote: '少尿红线 (<400 mL)', source: '急诊记录' },
        { id: 'lb-14', code: 'urine_24h', value: 2650, unit: 'mL/24h', date: '2026-10-04', org: '泌尿外科病房', method: '24h 记量', refRange: '1000–2000', drugNote: '解除梗阻后多尿期，同步静脉补液', source: '病房出入量单' },
        { id: 'lb-15', code: 'urine_24h', value: 1980, unit: 'mL/24h', date: '2026-10-20', org: '居家量杯记录', method: '24h 记量', refRange: '1000–2000', source: '居家日记' },
        { id: 'lb-16', code: 'urine_24h', value: 1850, unit: 'mL/24h', date: '2026-11-22', org: '居家量杯记录', method: '24h 记量', refRange: '1000–2000', source: '居家日记' },

        { id: 'lb-17', code: 'bun', value: 21.4, unit: 'mmol/L', date: '2026-09-28', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '急诊生化' },
        { id: 'lb-18', code: 'bun', value: 10.6, unit: 'mmol/L', date: '2026-10-20', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '门诊复查' },
        { id: 'lb-19', code: 'bun', value: 6.9, unit: 'mmol/L', date: '2026-11-22', org: '本院检验科', method: '脲酶法', refRange: '2.9–8.2', source: '近期复查' },

        { id: 'lb-20', code: 'hco3', value: 17.4, unit: 'mmol/L', date: '2026-09-28', org: '本院检验科', method: '血气/生化', refRange: '22–29', source: '急诊生化' },
        { id: 'lb-21', code: 'hco3', value: 23.6, unit: 'mmol/L', date: '2026-11-22', org: '本院检验科', method: '血气/生化', refRange: '22–29', source: '近期复查' },

        { id: 'lb-22', code: 'oliguria_flag', value: 3, unit: '次/日', date: '2026-09-28', org: '急诊日记', method: '离散节点', refRange: '0', source: '梗阻急性期' },
        { id: 'lb-23', code: 'oliguria_flag', value: 0, unit: '次/日', date: '2026-10-04', org: '病房记录', method: '离散节点', refRange: '0', source: '术后恢复' },
        { id: 'lb-24', code: 'oliguria_flag', value: 0, unit: '次/日', date: '2026-11-22', org: '居家日记', method: '离散节点', refRange: '0', source: '随访日记' },

        { id: 'lb-25', code: 'edema_score', value: 2, unit: '级(0-3)', date: '2026-09-28', org: '急诊记录', method: '离散节点', refRange: '0', source: '梗阻急性期' },
        { id: 'lb-26', code: 'edema_score', value: 1, unit: '级(0-3)', date: '2026-10-12', org: '居家日记', method: '离散节点', refRange: '0', source: '恢复期自评' },
        { id: 'lb-27', code: 'edema_score', value: 0, unit: '级(0-3)', date: '2026-11-22', org: '居家日记', method: '离散节点', refRange: '0', source: '恢复期自评' }
      ],
      treatments: [
        {
          id: 'tb-1',
          kind: 'stent',
          date: '2026-09-29',
          endDate: '2026-11-25',
          title: '双侧输尿管双 J 管置入引流（每 3 个月定期换管）',
          category: '双 J 管解除梗阻',
          detail: '膀胱镜下成功置入双侧 F6 双 J 管，双肾积水消退；日常注意适量饮水、不憋尿、避免剧烈弯腰活动。',
          safetyNote: '如突发高热寒战、明显血尿或 24h 尿量骤降，立即返院核查双 J 管是否堵塞或感染。',
          status: '在位通畅·待 12 月换管',
          org: '泌尿外科'
        },
        {
          id: 'tb-2',
          kind: 'crrt',
          date: '2026-09-29',
          endDate: '2026-10-01',
          title: '围手术期过渡性 CRRT（连续肾脏替代治疗 · 48h 撤机）',
          category: '短期 CRRT 支持',
          detail: '术前血钾 5.7 mmol/L 伴代谢性酸中毒，肾科予 2 次过渡性床旁 CRRT 安全护航解除梗阻后顺利撤机。',
          safetyNote: '已顺利脱离透析，保留过渡期记录供后续肿瘤科与麻醉科评估。',
          status: '已撤机恢复自主排尿',
          org: '肾内科血液净化组'
        },
        {
          id: 'tb-3',
          kind: 'hydration',
          date: '2026-10-01',
          endDate: '2026-10-12',
          title: '梗阻解除后多尿期静脉补液与电解质滴定',
          category: '多尿期水化平衡',
          detail: '术后 24h 尿量一度达 2650 mL，住院期间按「量出为入」补液并严密监测血钾/血钠，平稳过渡至居家口服补水。',
          safetyNote: '居家每日记录饮水量与尿量，复查生化核对 K⁺ 与 HCO₃⁻。',
          status: '已完成过渡',
          org: '泌尿外科 / 肾内科'
        }
      ],
      questions: [
        { id: 'qb-1', date: '2026-11-22', text: '目前 eGFR 已恢复到 62 mL/min/1.73m²，12 月底更换双 J 管前需要提前停用抗凝药吗？', answered: false, is_private: false },
        { id: 'qb-2', date: '2026-11-22', text: '肿瘤科拟行盆腔复查增强 CT，是否需要术前术后静脉水化保护肾功能？', answered: false, is_private: false }
      ],
      hospitals: [
        { id: 'hb-1', name: '泌尿外科与肾科协同门诊（示例）', role: '双 J 管随访中心', note: '每 3 个月超声评估与双 J 管更换' }
      ],
      reports: [
        { id: 'rb-1', title: '2026-09-28 双侧肾积水超声与盆腔 CT.pdf', date: '2026-09-28', type: '影像报告', status: '已确认', source: '影像科' },
        { id: 'rb-2', title: '2026-09-29 双侧双 J 管置入手术记录.pdf', date: '2026-09-29', type: '手术记录', status: '已确认', source: '泌尿外科' },
        { id: 'rb-3', title: '2026-11-22 肾功与电解质恢复期复查.pdf', date: '2026-11-22', type: '检验报告', status: '已确认', source: '本院检验科' }
      ],
      docs: [
        { id: 'db-1', title: '双 J 管置入与换管提醒卡.pdf', filePath: 'reports/2026-09-29-double-j-stent.pdf', mimeType: 'application/pdf', date: '2026-09-29' }
      ],
      savedTrials: [],
      journal: [
        { id: 'jb-1', date: '2026-11-22', mood: '平稳恢复', note: '肌酐回到 92、尿量每天稳定在 1850 mL 左右，除了快走时下腹轻微异物感，日常起居基本恢复正常。', is_private: false },
        { id: 'jb-2', date: '2026-11-10', mood: '需要沟通', note: '（私密）每三个月就要去换一次双 J 管，想到膀胱镜操作还是会紧张失眠。', is_private: true }
      ]
    }
  };

  var FICTIONAL_TRIALS = [
    {
      trialKey: 'DEMO-AKI-001',
      title: '【合成示例】肿瘤相关急性肾损伤（含顺铂与免疫检查点抑制剂 AKI）早期尿生物标志物与肾功能恢复多中心观察研究',
      studyType: 'Observational',
      status: '示例条目（非真实招募 · 未核实）',
      country: '中国 / 多中心（示例）',
      sourceUrl: 'https://clinicaltrials.gov/search?cond=Acute+Kidney+Injury',
      snapshotDate: '2026-11-27',
      fictional: true
    },
    {
      trialKey: 'DEMO-AKI-002',
      title: '【合成示例】抗肿瘤治疗诱发急性肾损伤（Acute Kidney Injury）精准水化与激素阶梯减量策略临床干预研究',
      studyType: 'Interventional',
      status: '示例条目（非真实招募 · 未核实）',
      country: '中国（示例）',
      sourceUrl: 'https://clinicaltrials.gov/search?cond=Acute+Kidney+Injury',
      snapshotDate: '2026-11-27',
      fictional: true
    },
    {
      trialKey: 'DEMO-HV-EXCLUSION-003',
      title: '【硬性排除对照示例】健康志愿者（Healthy Volunteers）单次给药药代动力学与预防性疫苗安全性 I 期研究',
      studyType: 'Interventional',
      status: '仅招募健康受试者（用于验证硬性条件不满足排除 · 未核实）',
      country: '对照样本（示例）',
      sourceUrl: 'https://clinicaltrials.gov/',
      snapshotDate: '2026-11-27',
      fictional: true
    }
  ];

  var SNAPSHOT_META = {
    snapshotDate: '2026-11-27',
    recordCount: 94,
    relevant: 23,
    channels: ['ClinicalTrials.gov v2 API']
  };

  var REAL_SAMPLE_TRIALS = [];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  global.DEMO_DATA = {
    APP_INFO: APP_INFO,
    METRIC_GROUPS: METRIC_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    PROFILES: PROFILES,
    FICTIONAL_TRIALS: FICTIONAL_TRIALS,
    REAL_SAMPLE_TRIALS: REAL_SAMPLE_TRIALS,
    SNAPSHOT_META: SNAPSHOT_META,
    clone: clone
  };
})(typeof window !== 'undefined' ? window : globalThis);
