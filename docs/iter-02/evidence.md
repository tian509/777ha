# 迭代 2 · 验收证据（原版重做版）

## 本轮范围

- AC-2.1 发布图书成功（正常 L2）
- AC-2.2 未登录或未开通卖家不能发布（异常 L2）
- AC-2.3 发布字段越界被拒且不落库（边界 L3）
- AC-2.4 越权编辑或上下架他人图书被拒（异常 L2）

运行环境：Node 22、原版 Express 5 + node:sqlite；测试走原版真实 HTTP 入口（`tests/iter-02-seller.test.js`，独立端口 3411 起原版进程、每轮先 `server/reset.js` 重置种子库）；`src/`、`server/` 与基线逐文件哈希一致（零改造）。

测试命令：`pnpm exec vitest run tests/iter-02-seller.test.js`

> 红证据口径同迭代 1：原版代码先于测试存在，首次运行即绿，无真实先红阶段，如实写 `red waived` 豁免，用变异反向验证证明断言有效。

## 证据记录

### AC-2.1 发布图书成功

- 绿（18:12）：通过，201、`status='on_sale'`，列表与 `/api/me/books` 均可查到。

<!-- ev AC-2.1 red waived 原版代码先于测试存在，无真实先红阶段，改由同轮其他变异与发布校验断言覆盖 -->
<!-- ev AC-2.1 green 18:12 -->

### AC-2.2 未登录或未开通卖家不能发布

- 绿（18:12）：游客 401、买家 403 `not_seller`、库中无新增。
- 变异（18:33）：把 `server/helpers.js` 第 81 行 `if (!req.user.can_sell) throw ...` 的条件改成 `if (false)` 后重跑，AC-2.2 变红：`AssertionError: expected 201 to be 403`。
- 还原（18:33）：写回原文件，SHA256 与基线一致，`git status` 对 `server/` 无改动。

<!-- ev AC-2.2 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-2.2 green 18:12 -->
<!-- ev AC-2.2 mutation 18:33 -->

### AC-2.3 发布字段越界被拒且不落库

- 绿（18:12）：五种越界字段逐一 400，库中无该书名。
- 变异（18:33）：把 `server/routes/books.js` 第 359 行 `stock < 1` 改成 `stock < 0`，AC-2.3 变红：`AssertionError: {"stock":0}: expected 201 to be 400`。
- 还原（18:33）：哈希一致，`server/` 无改动。

<!-- ev AC-2.3 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-2.3 green 18:12 -->
<!-- ev AC-2.3 mutation 18:33 -->

### AC-2.4 越权编辑或上下架他人图书被拒

- 绿（18:12）：PATCH/off-shelf/relist 均 403，书名与状态不变。
- 变异（18:34）：把 `server/routes/books.js` 第 406 行 `if (existingRow.seller_id !== req.user.id) throw ...` 的条件改成 `if (false)`，AC-2.4 变红：`AssertionError: expected 200 to be 403`。
- 还原（18:34）：哈希一致，`server/` 无改动。

<!-- ev AC-2.4 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-2.4 green 18:12 -->
<!-- ev AC-2.4 mutation 18:34 -->

## 最终绿跑结果

- Test Files 1 passed (1)
- Tests 4 passed (4)
- 原版哈希核对：`src/`、`server/`、`public/`、`index.html`、`vite.config.js` 与基线差异 0
