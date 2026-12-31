# 迭代 5 · 验收证据（原版重做版 · 端到端收口）

## 本轮范围

- AC-4.4 售后申请、重复申请与处理退款（分支 L3）
- AC-5.1 非会话参与者与游客不能读会话消息（异常 L2）
- 收口：前四轮全量回归（本轮无新增功能面）

运行环境：Node 22、原版 Express 5 + node:sqlite；测试走原版真实 HTTP 入口（`tests/iter-05-aftersales-chat.test.js`，独立端口 3411 起原版进程、每轮先 `server/reset.js` 重置种子库）；`src/`、`server/` 与基线逐文件哈希一致（零改造）。

测试命令：`pnpm exec vitest run tests/iter-05-aftersales-chat.test.js`

> 红证据口径同前：原版代码先于测试存在，首次运行即绿，如实写 `red waived`，用变异反向验证证明断言有效。

## 证据记录

### AC-4.4 售后申请、重复申请与处理退款

- 绿（18:36）：通过，待付款 400、首次 201 `pending`、重复 409、非卖家 403、同意后 `approved`/订单 `refunded`/书 `stock=1 status=on_sale`、再次处理 400。
- 变异（18:44）：把 `server/routes/trade.js` 第 586 行 `if (active) throw ...（已有处理中或已通过的售后申请）` 条件改成 `if (false)`，AC-4.4 变红：`AssertionError: expected 201 to be 409`（重复申请被放进来了）。
- 还原（18:44）：哈希一致，`server/` 无改动。

<!-- ev AC-4.4 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-4.4 green 18:36 -->
<!-- ev AC-4.4 mutation 18:44 -->

### AC-5.1 非会话参与者与游客不能读会话消息

- 绿（18:36）：通过，无关买家读 403、发消息 403、游客 401、卖家读回恰好 1 条原消息。
- 变异（18:45）：把 `server/routes/chat.js` 第 11 行 `if (conv.buyer_id !== userId && conv.seller_id !== userId) throw ...（无权访问这个会话）` 条件改成 `if (false)`，AC-5.1 变红：`AssertionError: expected 200 to be 403`（第三人能读会话）。
- 还原（18:45）：哈希一致，`server/` 无改动。

<!-- ev AC-5.1 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-5.1 green 18:36 -->
<!-- ev AC-5.1 mutation 18:45 -->

## 最终绿跑结果

- Test Files 1 passed (1)
- Tests 2 passed (2)
- 全量回归见下一节提交后的 `pnpm test` 输出（5 个测试文件 15 条）
- 原版哈希核对：`src/`、`server/`、`public/`、`index.html`、`vite.config.js` 与基线差异 0
