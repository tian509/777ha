# 迭代 3 · 验收证据（原版重做版）

## 本轮范围

- AC-3.1 下单成功扣减库存、售罄转已售（正常 L2）
- AC-3.2 加购自己书/下架/售罄/超库存被拒（异常 L2）
- AC-3.3 并发抢最后一本只有一单成功（边界 L3，本轮最危险点）

运行环境：Node 22、原版 Express 5 + node:sqlite；测试走原版真实 HTTP 入口（`tests/iter-03-cart-orders.test.js`，独立端口 3411 起原版进程、每轮先 `server/reset.js` 重置种子库）；`src/`、`server/` 与基线逐文件哈希一致（零改造）。

测试命令：`pnpm exec vitest run tests/iter-03-cart-orders.test.js`

> 红证据口径同前：原版代码先于测试存在，首次运行即绿，无真实先红阶段，如实写 `red waived`，用变异反向验证证明断言有效。

## 证据记录

### AC-3.1 下单成功扣减库存、售罄转已售

- 绿（18:29）：通过，201、订单待付款、明细快照书名与 25 元、书 stock=0/status=sold、列表不再出现。
- 变异（18:36）：把 `server/routes/trade.js` 第 335 行 `remain.stock <= 0` 改成 `remain.stock < 0`（售罄不转已售），AC-3.1 变红：`AssertionError: expected 'on_sale' to be 'sold'`（AC-3.3 同因变红）。
- 还原（18:36）：哈希一致，`server/` 无改动。

<!-- ev AC-3.1 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-3.1 green 18:29 -->
<!-- ev AC-3.1 mutation 18:36 -->

### AC-3.2 加购自己书、下架/售罄书、超库存被拒

- 绿（18:29）：通过，400/409/409/409，购物车 0 条。
- 变异（18:37）：把 `server/routes/trade.js` 第 76 行 `if (book.seller_id === req.user.id) throw ...` 条件改成 `if (false)`，AC-3.2 变红：`AssertionError: expected 201 to be 400`。
- 还原（18:37）：哈希一致，`server/` 无改动。

<!-- ev AC-3.2 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-3.2 green 18:29 -->
<!-- ev AC-3.2 mutation 18:37 -->

### AC-3.3 并发抢最后一本只有一单成功

- 绿（18:29）：通过，`[201, 409]`、库存 0、状态 sold、两人合计 1 笔订单。
- 变异（18:38）：把 `server/routes/trade.js` 第 333 行 `UPDATE books SET stock = stock - ?, updated_at = ? WHERE id = ?` 的扣减改成 `stock = stock - ? * 0`（扣库存失效），AC-3.3 变红：`AssertionError: expected [ 201, 201 ] to deeply equal [ 201, 409 ]`（同时 AC-3.1 `expected 1 to be +0`、AC-3.2 `expected 201 to be 409` 连带变红，说明断言链能抓住超卖根因）。
- 还原（18:38）：哈希一致，`server/` 无改动。
- 备注：先用 `stock - 0` 试过一次变异，因占位符与参数个数不匹配导致接口 500（`expected 500 to be 201`），虽变红但红因不纯；改为 `- ? * 0` 后得到干净的并发超卖红证据。

<!-- ev AC-3.3 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-3.3 green 18:29 -->
<!-- ev AC-3.3 mutation 18:38 -->

## 最终绿跑结果

- Test Files 1 passed (1)
- Tests 3 passed (3)
- 原版哈希核对：`src/`、`server/`、`public/`、`index.html`、`vite.config.js` 与基线差异 0
