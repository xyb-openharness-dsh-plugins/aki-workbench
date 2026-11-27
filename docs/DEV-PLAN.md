# 开发计划（DEV-PLAN）

- **项目**：`@xyb-community/aki-workbench`（小护肾宝 AkiPal）
- **目标**：完成 M1–M6 全周期连续开发，交付可直接安装至 DSH Desktop 的生产级急性肾损伤（AKI · CX-008）工作台插件。

## 里程碑规划

| 阶段 | 核心交付 | 验收门禁 |
| --- | --- | --- |
| **M1** | 医学调研、需求基线、`README.md` 疾病概要四段、13 份全套设计文档 | `G1-自动签认.md` 完成 |
| **M2** | `prototypes/v0.2/` 两栏高颜值原型（`aki-a` 顺铂+ICI 免疫性肾炎急性期 / `aki-b` 盆腔肿瘤双 J 管解除梗阻恢复期双档案、3D 翻转卡、一图秀 `padR >= 168` 与离散点、`primer` 疾病概要整页） | `check-frontend-syntax.mjs`、`check-css-classes.mjs` 未定义类 `<= 2`（目标 `0`）、`check-derivative-leftovers.mjs` 0 命中 |
| **M3** | `schema/0001_initial.sql` 与 `schema/schema.sql`（17 表零判读列）及 `schema/freeze-contract.md` | `G3-自动签认.md` 完成、`check-schema-words.mjs` 通过 |
| **M4** | `scripts/fetch-aki-trials-2026.mjs` 与 `research/aki/` 四件套（94 条记录 / 23 条标题相关） | `check-trial-snapshot.mjs` 严格模式（无 `--if-present`）PASS |
| **M5** | `dsh/` 双形态服务、MinerU 六部件、`src/client.js` 14 项 AI 面板契约、单测 | `npm run build:version && npm run build && npm run check && npm run test && npm run audit` 全部绿灯 |
| **M6** | Playwright 探针（`probe-aki-m2.mjs` 8/8 路由 + 390px 0 溢出、`probe-disease-primer.mjs` 10/10）与 4 张高清截图 | `docs/shots/01~04.png` 视觉肉眼验收无透叠/镜像/截断 |
