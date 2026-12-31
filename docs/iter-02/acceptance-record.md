# 验收记录 · 第 2 轮

## 第 2 轮（2026-12-31）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-2.1 | 发布图书成功 | 简阳 | `tests/iter-02-seller.test.js:40`；docs/iter-02/evidence.md | □通过 □未通过 | |
| AC-2.2 | 未登录 401 / 未开通卖家 403 且不落库 | 唐浩泉 | `tests/iter-02-seller.test.js:57`；docs/iter-02/evidence.md | □通过 □未通过 | |
| AC-2.3 | 发布字段越界 400 且不落库 | 简阳 | `tests/iter-02-seller.test.js:74`；docs/iter-02/evidence.md | □通过 □未通过 | |
| AC-2.4 | 越权编辑或上下架他人图书 403 且数据不变 | 唐浩泉 | `tests/iter-02-seller.test.js:96`；docs/iter-02/evidence.md | □通过 □未通过 | |

> 本组自测：`pnpm exec vitest run` 对应测试全绿；`node tools/ac-coverage.mjs --iter 2` 全过（红证据为 red waived：原版先于测试存在，用变异反向验证替代，详见 docs/iter-02/evidence.md）。判定与验收员签名留待另一组互验后填写，本组不代签。

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | —— | —— | —— |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（一条不漏）
- [x] 每条的证据指向真实测试文件与 evidence.md，不是口头说通过
- [x] `node tools/ac-coverage.mjs --iter 2` 全绿（豁免已写 ≥6 字理由）
- [x] 负责人列两人都有（判据岗轮换见整体迭代计划 §4）
