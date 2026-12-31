# 迭代 4 · 验收证据（原版重做版）

## 本轮范围

- AC-4.1 支付、发货、确认收货主链路（正常 L2）
- AC-4.2 越权操作与非法状态流转被拒（异常 L3）
- AC-4.3 评价必须已完成且一单一评（边界 L2）

运行环境：Node 22、原版 Express 5 + node:sqlite；测试走原版真实 HTTP 入口（`tests/iter-04-orders.test.js`，独立端口 3411 起原版进程、每轮先 `server/reset.js` 重置种子库）；`src/`、`server/` 与基线逐文件哈希一致（零改造）。

测试命令：`pnpm exec vitest run tests/iter-04-orders.test.js`

> 红证据口径同前：原版代码先于测试存在，首次运行即绿，如实写 `red waived`，用变异反向验证证明断言有效。

## 证据记录

### AC-4.1 支付、发货、确认收货主链路

- 绿（18:33）：通过，`pending_payment → pending_shipment → shipped → completed`。
- 变异（18:40）：把 `server/routes/trade.js` 发货 SQL 的 `SET status = 'shipped'` 改成 `SET status = 'pending_shipment'`，AC-4.1 变红：`AssertionError: expected 'pending_shipment' to be 'shipped'`（AC-4.3 因后续确认收货 400 连带变红）。
- 还原（18:40）：哈希一致，`server/` 无改动。

<!-- ev AC-4.1 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-4.1 green 18:33 -->
<!-- ev AC-4.1 mutation 18:40 -->

### AC-4.2 越权操作与非法状态流转被拒

- 绿（18:33）：通过，越权 403、非法流转 400 且状态不变。
- 变异（18:41）：把 `server/routes/trade.js` 第 368 行 `if (order.buyer_id !== req.user.id) throw ...（无权支付他人的订单）` 条件改成 `if (false)`，AC-4.2 变红：`AssertionError: expected 200 to be 403`。
- 还原（18:41）：哈希一致，`server/` 无改动。

<!-- ev AC-4.2 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-4.2 green 18:33 -->
<!-- ev AC-4.2 mutation 18:41 -->

### AC-4.3 评价必须已完成且一单一评

- 绿（18:33）：通过，待付款 400、首次 201、重复 409、非买家 403、评分 0/6 均 400。
- 变异（18:42）：把 `server/routes/trade.js` 第 550 行 `if (order.status !== 'completed') throw ...` 条件改成 `if (false)`，AC-4.3 变红：`AssertionError: expected 201 to be 400`（待付款订单评价竟然 201）。
- 还原（18:42）：哈希一致，`server/` 无改动。

<!-- ev AC-4.3 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-4.3 green 18:33 -->
<!-- ev AC-4.3 mutation 18:42 -->

## 最终绿跑结果

- Test Files 1 passed (1)
- Tests 3 passed (3)
- 原版哈希核对：`src/`、`server/`、`public/`、`index.html`、`vite.config.js` 与基线差异 0
