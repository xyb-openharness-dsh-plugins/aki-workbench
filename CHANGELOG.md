# 变更记录

只增不删；每条写清"改了什么 + 为什么 + 用户可见结果"。版本号与 VERSION、package.json 三处必须一致。

## 0.2.0 — 2026-12-01

- 顶栏首位新增「🚑 急诊医生接手卡」：30 秒 5 宫格交接（患者与 AKI 诱因 / KDIGO 客观要素 SCr 基线-峰值-最新 / 红线二血钾·HCO₃⁻·尿量 / 红线一用药核对 / 首选送医 TOP 1），可一键复制摘要，自动排除私密记录。为什么：急诊现场家属常说不清肌酐基线与在用药，交接卡把客观事实压缩到 30 秒。
- 「干预与双红线」新增子页「4 路径对比管理」：`PRERENAL_FLUID`（肾前性扩容与停肾毒药）、`POSTRENAL_PCN_DJ`（肾后性梗阻双 J 管 / PCN）、`INTRINSIC_IMMUNE`（肾实质/免疫性肾炎专科处置）、`CRRT_DIALYSIS`（高钾/酸中毒/肺水肿急诊 CRRT 透析）四张管理卡 + 6 维对比表，每条路径联动 TOP 1–3 应急医院。
- 新增子页「应急医院和医生」：3 个救治组（`nephro_crrt` 肾内科与急诊 CRRT 血透室组 / `uro_pcn` 泌尿外科双 J 管与超声介入 PCN 组 / `onc_nephro` 肿瘤肾病药物调整组），支持 🏠❤️ 首选送医、HTML5 拖拽、↑/↓、❤️ 设为首选与增删改；「🔒 防送错医院救治能力强制打勾门禁」未打勾不可成为首选送医。
- 新增子页「统一评分实时试算」（GBS 级同源三评分）：① KDIGO AKI 1–3 期肌酐/尿量算术对照；② FENa + BUN/SCr + Cockcroft-Gault CrCl 鉴别对照；③ 急诊透析危象红旗（K⁺ ≥6.0、HCO₃⁻ <15、少尿、肺水肿）。逐项 `.score-var` 明细，缺项一律标「待补」不伪造 0 分；按键只局部刷新 `#score-live-area`（输入不失焦）并以 `#score-live-badge` 提示未保存；支持「恢复档案已存值」、语音「填入急诊口述示例」+「保存并评分」与底部共享变量对照表。
- 持久化：`lib/db.mjs` 新增 profile_facts JSON 读写（`emergency_hospitals_v2` / `unified_score_inputs_v2`），演示播种、`readBootstrap` 回读与 `addEntry`（`emergency_hospitals` / `unified_score`，后者联动写入 SCr/K⁺/HCO₃⁻/BUN/尿量检验记录）全链路打通；`schema/*.sql` 未改动。新增 `test/db-crud.test.mjs` 回读断言。
- 用户可见结果：急诊交接、路径对比、送医排序与三评分对照均可在本机完成并保存；评分仅为算术对照，不作 KDIGO 分期裁定，不替代肾科/泌尿外科/肿瘤科医生诊治。

## 0.1.0 — 2026-11-27

- 由社区脚手架 dsh-wb-cli@1.10.0-rc.64 (a1d1dc5+dirty) 初始化，仅有注册骨架与健康接口，无业务功能。
