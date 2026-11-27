/* 36 号 · 疾病概要数据（小护肾宝 AkiPal · 急性肾损伤 AKI · CX-008） */
(function (global) {
  'use strict';

  global.DISEASE_PRIMER = {
    brand: '小护肾宝 AkiPal',
    name: '急性肾损伤（AKI）',
    en: 'Acute Kidney Injury',
    updated: '2026-11-27',
    title: '急性肾损伤（Acute Kidney Injury, AKI · 肿瘤治疗相关并发症 CX-008）',
    subtitle: '第 ② 层患者向解释 · 不构成诊断、KDIGO 分期裁定或用药选择 · 具体处置请以肾科与肿瘤科多学科评估为准',
    disclaimer: '本页仅用于帮助患者与照护者理解公开医学指南与就诊沟通背景；「如何界定病因、何时用激素/解除梗阻或启动肾脏替代」固定出口：这一句需要问你的医生。',
    sections: [
      {
        id: 'definition',
        title: '定义',
        intro: '急性肾损伤（Acute Kidney Injury, AKI）指肾小球滤过功能在数小时至数天内突然下降，客观上表现为血肌酐（SCr）在短时间内升高和（或）尿量显著减少，并常伴血钾升高、酸碱失衡及体液潴留。在肿瘤患者中，AKI 可由脱水/低血压等肾前性因素、顺铂/免疫检查点抑制剂（ICI）/靶向药/造影剂等肾性因素，或盆腔/腹膜后肿瘤压迫输尿管等肾后性梗阻因素诱发。',
        points: [
          'KDIGO 客观变化要素：国际改善全球肾脏病预后组织（KDIGO）指南以「48 小时内 SCr 升高 ≥26.5 μmol/L（0.3 mg/dL）」「7 天内 SCr 升至已知或推定基线的 ≥1.5 倍」或「尿量 <0.5 mL/kg/h 持续 ≥6 小时」作为识别 AKI 的客观标准；准确记录个人基线肌酐与 24h 尿量对医生判断至关重要。',
          '肾前性 / 肾性 / 肾后性三因排查框架：肾前性侧重有效循环血容量不足（呕吐、腹泻、脓毒症、低血压）；肾性侧重药物肾小管损伤（如顺铂）、ICI 相关急性间质性肾炎（ICI-AIN）及肿瘤溶解/血栓微血管病；肾后性侧重肿瘤外压或结石导致的输尿管/膀胱出口梗阻，通常可通过泌尿系超声迅速筛查。',
          '本工作台仅用于整理个人基线肌酐、动态化验数值、24h 尿量、离散少尿/水肿节点及三因排查原话事实，不自动输出分期或诊断结论。'
        ],
        sources: [
          {
            org: 'KDIGO',
            doc: 'KDIGO Clinical Practice Guideline for Acute Kidney Injury',
            version: '官方指南专题入口',
            url: 'https://kdigo.org/guidelines/acute-kidney-injury/',
            entry: true,
            kind: 'hub',
            note: 'KDIGO 急性肾损伤官方指南入口页，含 2012 全文与后续更新动态'
          },
          {
            org: 'PubMed / KDIGO',
            doc: 'KDIGO Clinical Practice Guidelines for Acute Kidney Injury (Khwaja A, Nephron Clin Pract 2012, PMID 22890468)',
            version: 'KDIGO 指南核心摘要 · PubMed',
            url: 'https://pubmed.ncbi.nlm.nih.gov/22890468/',
            original: true,
            kind: 'fulltext',
            note: 'PubMed 官方 KDIGO AKI 指南综述与定义标准条目'
          }
        ]
      },
      {
        id: 'evidence',
        title: '医学资料规范和指南情况',
        intro: 'KDIGO AKI 临床实践指南、ASCO《免疫检查点抑制剂免疫相关不良事件管理指南》及 ESMO《免疫治疗毒性管理临床实践指南》均强调早期识别个人基线肌酐变化、排除肾后性梗阻、规范停用肾毒性药物及监测致命性高钾血症。',
        points: [
          '客观建档核心资料：既往 3–6 个月内稳定的个人基线 SCr、急性期连续 SCr/eGFR/K⁺/BUN/HCO₃⁻ 数值、24h 尿量、双肾输尿管超声报告、尿常规/尿沉渣/UPCR 以及近 4 周全部用药清单（含化疗、ICI、造影剂、抗菌药、PPI 与止痛药）。',
          '安全红线一（AKI 期严禁自行服 NSAIDs 止痛药与核对 eGFR 调量）：布洛芬、双氯芬酸、萘普生、塞来昔布等非甾体抗炎药（NSAIDs）会收缩入球小动脉加重肾缺血损伤；AKI 恢复期任何经肾排泄药物（抗菌药、化疗药、造影剂等）均须按当前 eGFR 与主诊医生或临床药师逐项核对剂量。',
          '安全红线二（少尿高钾期严格限钾防心律失常）：当 24h 尿量 <400 mL 或血钾 ≥5.5 mmol/L 时，须严格限制香蕉、橙汁、土豆、蘑菇、低钠代盐等高钾食物摄入，警惕心悸、胸闷、肌无力与心律失常风险并及时完成心电图与肾科处置。'
        ],
        table: {
          head: ['指南/机构', '核心规范范围', '原件与官方入口'],
          rows: [
            [
              'KDIGO AKI Guideline',
              'AKI 定义、三因评估、容量/血压/肾毒性药物管理及肾脏替代（CRRT）指征',
              { text: 'KDIGO 官方指南入口', kind: 'hub', note: 'KDIGO 官方指南门户，可在页面下载 PDF 原件及查看更新说明', url: 'https://kdigo.org/guidelines/acute-kidney-injury/' }
            ],
            [
              'ASCO irAE Guideline',
              'Management of Immune-Related Adverse Events in Patients Treated With ICI (JCO 2021, PMID 34724392)',
              { text: 'PubMed 文献条目', kind: 'fulltext', url: 'https://pubmed.ncbi.nlm.nih.gov/34724392/' }
            ],
            [
              'ESMO Immunotherapy Toxicity',
              'Management of toxicities from immunotherapy: ESMO Clinical Practice Guideline (Ann Oncol 2022, PMID 36270461)',
              { text: 'PubMed 文献条目', kind: 'fulltext', url: 'https://pubmed.ncbi.nlm.nih.gov/36270461/' }
            ]
          ]
        },
        sources: [
          {
            org: 'KDIGO',
            doc: 'KDIGO Acute Kidney Injury Guideline Hub',
            version: '官方指南入口',
            url: 'https://kdigo.org/guidelines/acute-kidney-injury/',
            entry: true,
            kind: 'hub',
            note: 'KDIGO 官方 AKI 指南入口页，含完整 PDF 与更新通报'
          },
          {
            org: 'ASCO / PubMed',
            doc: 'Management of Immune-Related Adverse Events in Patients Treated With Immune Checkpoint Inhibitor Therapy: ASCO Guideline Update (PMID 34724392)',
            version: 'ASCO 指南 · PubMed',
            url: 'https://pubmed.ncbi.nlm.nih.gov/34724392/',
            original: true,
            kind: 'fulltext',
            note: 'ASCO 免疫相关肾炎（ICI-AIN）暂停免疫治疗与激素干预路径 PubMed 条目'
          },
          {
            org: 'ESMO / PubMed',
            doc: 'Management of toxicities from immunotherapy: ESMO Clinical Practice Guideline (PMID 36270461)',
            version: 'ESMO 指南 · PubMed',
            url: 'https://pubmed.ncbi.nlm.nih.gov/36270461/',
            original: true,
            kind: 'fulltext',
            note: 'ESMO 免疫治疗肾脏毒性管理指南 PubMed 条目'
          }
        ]
      },
      {
        id: 'landscape',
        title: '目前治疗全景概要',
        ordering: {
          mode: 'source-order',
          sourceUrl: 'https://kdigo.org/guidelines/acute-kidney-injury/',
          rationale: '按 KDIGO 与肿瘤肾脏病指南常规处置维度列出（病因解除与停用肾毒性药、容量水化与电解质/高钾支持、免疫性肾炎激素干预、梗阻解除置管及重症 CRRT 支持），不作方案优劣排序。'
        },
        intro: 'AKI 的处置高度依赖具体病因（肾前性、肾性或肾后性）及是否存在危及生命的高钾、酸中毒或容量过负荷。',
        points: [
          '病因解除与用药核查：肾前性低血容量以精准等渗晶体液水化与维持肾灌注为主；所有疑似药物性 AKI 均须由医生核查并暂停肾毒性药物（如顺铂、氨基糖苷类、NSAIDs、含碘造影剂及可疑 PPI），并按实时 eGFR 核对保留药物的剂量。',
          '免疫相关肾炎（ICI-AIN）激素干预：对于排除梗阻与脱水后高度怀疑免疫检查点抑制剂所致急性间质性肾炎的患者，ASCO/ESMO 指南列出暂停 ICI 并由肾科与肿瘤科共同评估系统性糖皮质激素（如甲泼尼龙/泼尼松）及缓慢阶梯减量随访路径。',
          '尿路梗阻解除（双 J 管 / 经皮肾造瘘）：盆腔或腹膜后肿瘤压迫输尿管所致肾后性 AKI，泌尿外科常通过膀胱镜下输尿管双 J 管置入或超声引导经皮肾穿刺造瘘迅速引流减压；梗阻解除后数日内须密切监测「多尿期」出入量与血钾/血钠平衡。',
          '肾脏替代治疗（CRRT / 血液透析）：当出现药物难以控制的高钾血症、严重代谢性酸中毒、肺水肿/容量过负荷或持续无尿尿毒症表现时，肾科会评估短期连续性肾脏替代治疗（CRRT）或间歇血透渡过急性窗。以上全景仅列公开医学路径，不代表任何一项适合你，具体「是否需用激素、何时换双 J 管或是否需要肾脏替代」，这一句需要问你的医生。'
        ],
        table: {
          head: ['临床路径维度', '公开指南常见处置方式（不替代个体化医嘱）'],
          rows: [
            ['肾前性与基础支持', '停用 NSAIDs/肾毒性药 + 按出入量精准水化 + 限钾与心电监护 + 按 eGFR 核对药量'],
            ['ICI 免疫性肾炎路径', '暂停 ICI/可疑 PPI + 肾科联合评估糖皮质激素干预与阶梯减量 + 血糖血压随访'],
            ['肾后性梗阻与重症支持', '双侧输尿管双 J 管置入/肾造瘘减压（关注多尿期补液与定期换管）+ 必要时过渡期 CRRT']
          ]
        },
        sources: [
          {
            org: 'KDIGO',
            doc: 'KDIGO Clinical Practice Guideline for Acute Kidney Injury',
            version: '官方指南入口',
            url: 'https://kdigo.org/guidelines/acute-kidney-injury/',
            entry: true,
            kind: 'hub',
            note: 'KDIGO 官方 AKI 临床指南总入口（含容量管理、药物调量与 RRT 章节）'
          }
        ]
      },
      {
        id: 'trend',
        title: '发展趋势',
        intro: '以下仅列已发表文献或已公开登记的客观事件、共识更新与临床研究注册情况，不作疗效推断或医疗建议。',
        points: [
          'KDIGO 急性肾损伤定义与生物标志物更新研讨记录（Kidney International 2020，PMID 32891306）：KDIGO 组织召开了 AKI 争议共识会议，系统回顾了自 2012 年指南发布以来的急性肾脏病（AKD）连续谱命名、持续性 AKI 随访及尿液肾损伤生物标志物整合议题，并启动了新版 AKI 指南修订工作。',
          '早期肾损伤生物标志物与肿瘤肾脏病队列研究记录：尿液细胞周期阻滞标志物 [TIMP-2]·[IGFBP7] 已获 FDA 批准用于重症患者 AKI 风险辅助评估；近年来国际肿瘤肾脏病多中心队列（如 ICI-AKI 国际协作研究）持续发表了免疫检查点抑制剂相关肾炎的激素疗程与 ICI 重启结局观察数据。',
          '公开临床试验登记动向：ClinicalTrials.gov 已公开登记多项围绕围化疗期/围免疫治疗期 AKI 早期预警、肾保护策略、精准容量管理及 CRRT 启动时机对比的干预性与观察性研究。'
        ],
        sources: [
          {
            org: 'PubMed / Kidney International',
            doc: 'KDIGO Controversies Conference on Acute Kidney Injury: Report on Updating the 2012 Guideline (Ostermann M et al., Kidney Int 2020, PMID 32891306)',
            version: 'KDIGO 更新共识会议报告 · PubMed',
            url: 'https://pubmed.ncbi.nlm.nih.gov/32891306/',
            original: true,
            kind: 'fulltext',
            note: 'PubMed 官方 KDIGO AKI 指南更新共识会议文献条目'
          },
          {
            org: 'ClinicalTrials.gov',
            doc: 'Acute Kidney Injury Clinical Trials Registry',
            version: '官方临床试验登记检索入口',
            url: 'https://clinicaltrials.gov/search?cond=Acute+Kidney+Injury',
            entry: true,
            kind: 'hub',
            note: 'ClinicalTrials.gov 急性肾损伤（AKI）官方公开登记检索页'
          }
        ]
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
