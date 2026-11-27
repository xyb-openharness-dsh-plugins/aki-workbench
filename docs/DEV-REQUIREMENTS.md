# 开发需求基线（DEV-REQUIREMENTS）

## 一、服务对象与病程范围
- **服务主体**：急性肾损伤（AKI · CX-008）患者及照护者（涵盖肿瘤抗癌治疗相关肾毒性/免疫性肾炎、尿路梗阻性肾病及综合重症/围术期 AKI 人群）。
- **覆盖病程**：KDIGO 客观要素（基线 SCr、48h SCr 增量、7d SCr 倍数、每小时/24h 尿量事实，仅展示事实不自动裁定分期）与肾前/肾性/肾后性三因客观排查清单建档 → SCr / eGFR / K⁺ / BUN / HCO₃⁻ / 24h 尿量 / UPCR 连续轨迹与少尿/水肿离散事件节点双轨监测 → 等渗水化 / 糖皮质激素（ICI-AIN 阶梯减量）/ 输尿管双 J 管引流 / CRRT 治疗泳道与长期肾功能恢复随访。

## 二、医学安全双红线
1. **AKI 期严禁自行服 NSAIDs 止痛药及核对 eGFR 调量**：在概览提醒、指标卡背面、治疗折叠卡及就诊准备中显性提示患者在 AKI 发生期与恢复期严禁自行服用非甾体抗炎药（NSAIDs，如布洛芬、双氯芬酸、塞来昔布、洛索洛芬及含 NSAIDs 复方感冒药），并强制提示按最新 eGFR 与医师/药师核对化疗药、抗菌药、抗凝药及造影剂剂量或停药指征。
2. **少尿高钾期严格限钾防心律失常**：显性提示在少尿（`<400 mL/24h`）或血钾升高（`K⁺ > 5.0 mmol/L`）期间严格限制高钾食物（香蕉、橙子、土豆、浓肉汤等）、低钠富钾盐及保钾药物；当 `K⁺ ≥ 6.0 mmol/L` 或出现心悸、心率减慢、四肢麻木乏力时须即刻急诊查心电图并接受护心降钾或 CRRT 救治，防范致命性心律失常。

## 三、工程硬约束
- **布局与面板契约**：`business-first`（`businessWidth: 0.65`, `customFrame: true`），`lib/layout.js` 为唯一参数源；`src/client.js` 完整实现 14 项自定义 AI 面板契约。
- **数据模型**：17 张核心业务表零判读列（无 `diagnosis` / `risk_level` / `eligible`），受 `schema/freeze-contract.md` SHA-256 冻结保护。
- **视觉硬要求**：`.flip-front` / `.flip-back` 显式声明 `backface-visibility: hidden`；一图秀 `padR >= 168` 且取消末端标签过短截断，少尿/水肿等离散指标使用 `chartMode: 'dots'`，顶部独立治疗泳道（水化/激素/双J管/CRRT）错行排布且开关泳道不改 `path[d]` 坐标；健康志愿者/预防性疫苗临床试验硬性排除 `pct: 0, tier: '硬性条件不满足'`。
- **MinerU 全链路**：支持肾功能电解质化验单、尿常规/UPCR 报告、泌尿系超声与出院小结上传解析，具备 0600 落盘、32MB 413 体积守卫及候选与冲突处理。
- **门禁对齐**：`package.json` 的 `check` 首两项为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`，去掉 `check-trial-snapshot.mjs` 的 `--if-present`，全量门禁、单测与 `audit` 全绿。

## 四、默认确认基线
详见 [DEV-REQUIREMENTS-2026-11-27.md](DEV-REQUIREMENTS-2026-11-27.md)。
