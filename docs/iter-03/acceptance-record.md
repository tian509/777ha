# 验收记录 · 第 3 轮

## 第 3 轮（2026-12-31）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-3.1 | 下单成功扣库存、售罄转已售 | 唐浩泉 | `tests/iter-03-cart-orders.test.js:73`；docs/iter-03/evidence.md | □通过 □未通过 | |
| AC-3.2 | 加购自己书/下架/售罄/超库存被拒 | 简阳 | `tests/iter-03-cart-orders.test.js:104`；docs/iter-03/evidence.md | □通过 □未通过 | |
| AC-3.3 | 并发抢最后一本仅一单成功、库存不为负 | 唐浩泉 | `tests/iter-03-cart-orders.test.js:128`；docs/iter-03/evidence.md | □通过 □未通过 | |

> 本组自测：`pnpm exec vitest run` 对应测试全绿；`node tools/ac-coverage.mjs --iter 3` 全过（红证据为 red waived：原版先于测试存在，用变异反向验证替代，详见 docs/iter-03/evidence.md）。判定与验收员签名留待另一组互验后填写，本组不代签。

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | —— | —— | —— |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（一条不漏）
- [x] 每条的证据指向真实测试文件与 evidence.md，不是口头说通过
- [x] `node tools/ac-coverage.mjs --iter 3` 全绿（豁免已写 ≥6 字理由）
- [x] 负责人列两人都有（判据岗轮换见整体迭代计划 §4）
