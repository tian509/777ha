# 迭代 1 · 验收证据（原版重做版）

## 本轮范围

- AC-1.1 列表只返回在售且有库存的图书（正常 L2）
- AC-1.2 组合筛选与价格升序（正常 L2）
- AC-1.3 关键词里的 % 与 _ 按字面匹配（边界 L3）

运行环境：Node 22、原版 Express 5 + node:sqlite；测试走原版真实 HTTP 入口，独立端口 3411 起原版进程、每轮先 `server/reset.js` 重置种子库；`src/`、`server/` 与基线逐文件哈希一致（零改造）。

测试命令：`pnpm exec vitest run tests/iter-01-browse.test.js`

> **关于红证据**：本轮围绕基线原版做验收，原版代码先于测试存在，三条判据首次运行即绿，不存在真实"先红后绿"起点。按诚实口径写 `red waived` 豁免，并用闸门 A3 的**变异反向验证**证明断言能抓住回归（下附实跑变红输出）。

## 证据记录

### AC-1.1 列表只返回在售且有库存的图书

- 绿（18:07）：3 条测试全过。
- 变异（18:25）：把 `server/routes/books.js` 第 120 行 `where` 里的 `b.status = 'on_sale'` 改成 `b.status IS NOT NULL` 后重跑，AC-1.1 变红：
  `AssertionError: expected [ '深入理解计算机系统（原书第3版）', …(31) ] to not include '已下架测试书'`（同一变异也连带让 AC-1.2 变红：`expected 'off_shelf' to be 'on_sale'`）。
- 还原（18:25）：写回原文件，SHA256 与基线一致，`git status` 对 `server/` 无改动。

<!-- ev AC-1.1 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-1.1 green 18:07 -->
<!-- ev AC-1.1 mutation 18:25 -->

### AC-1.2 组合筛选与价格升序

- 绿（18:07）：通过。
- 变异（18:27）：把 `server/routes/books.js` 第 161 行 `price_asc: 'b.price ASC, b.created_at DESC'` 改成 `b.price DESC, b.created_at DESC`，AC-1.2 变红：
  `AssertionError: expected [ 58, 30, 26.8, 26, 24, 20, 20, …(3) ] to deeply equal [ Array(10) ]`。
- 还原（18:27）：哈希一致，`server/` 无改动。

<!-- ev AC-1.2 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-1.2 green 18:07 -->
<!-- ev AC-1.2 mutation 18:27 -->

### AC-1.3 关键词里的 % 与 _ 按字面匹配

- 绿（18:07）：通过。
- 变异（18:26）：把 `server/routes/books.js` 第 25 行 `escapeLike` 的 `.replace(/[\\%_]/g, '\\$&')` 改成原样返回 `String(value)`，AC-1.3 变红：
  `AssertionError: expected [ '1000天纪念', '100%手作书' ] to not include '1000天纪念'`。
- 还原（18:26）：哈希一致，`server/` 无改动。

<!-- ev AC-1.3 red waived 原版代码先于测试存在，无真实先红阶段，改由 A3 变异反向验证替代 -->
<!-- ev AC-1.3 green 18:07 -->
<!-- ev AC-1.3 mutation 18:26 -->

## 最终绿跑结果

- Test Files 1 passed (1)
- Tests 3 passed (3)
- 原版哈希核对：`src/`、`server/`、`public/`、`index.html`、`vite.config.js` 与基线差异 0

## 说明

- 测试只调用 `/api/books`、`/api/books/:id`、`/api/books/:id/off-shelf`、`/api/auth/login`、`/api/meta` 等原版既有接口，不直接读数据库。
- 第 2 轮测试 `tests/iter-02-seller.test.js`（4 条）已提前写好并在原版上跑绿，待迭代 2 闸门签字后纳入验收。
