# 答辩现场 · 变异反向验证一键演示说明

> 对应报告 9.2 与 `docs/iter-01..05/evidence.md`。目的：教师抽到任一 `red waived` 轮次时，3 分钟内现场证明「把原版判定改坏，测试真的会变红；写回后原版哈希不变、测试恢复全绿」。

## 命令

```bash
node tools/mutation-demo.mjs              # 列出 5 个案例（每轮 1 个）
node tools/mutation-demo.mjs --case 1-1   # 演示指定案例，约 9 秒
node tools/mutation-demo.mjs --all        # 依次演示全部 5 个，约 43 秒
```

脚本每一步都会打印：① 改坏哪一行（改前/改后）→ ② 跑对应测试文件的实际失败输出 → ③ 写回原文件并核对 SHA256 与运行前一致 → ④ 再跑一次恢复全绿。脚本用 `try/finally` 保证异常中断也会写回原文件。

## 5 个案例（2027-01-02 实跑全部按预期变红并恢复全绿）

| 案例 | 轮次 | 改坏的判定（原版文件） | 改坏方式 | 变红的测试 |
|---|---|---|---|---|
| 1-1 | 迭代 1 · AC-1.1 | `server/routes/books.js` 在售过滤 `b.status = 'on_sale'` | 改成 `b.status IS NOT NULL` | `iter-01-browse.test.js`（AC-1.1、AC-1.2 连带红：已下架书出现在列表） |
| 2-2 | 迭代 2 · AC-2.2 | `server/helpers.js` `if (!req.user.can_sell)` | 改成 `if (false)` | `iter-02-seller.test.js`（未开通卖家发布返回 201 而非 403） |
| 3-3 | 迭代 3 · AC-3.3 | `server/routes/trade.js` 扣库存 `stock = stock - ?` | 改成 `stock = stock - ? * 0` | `iter-03-cart-orders.test.js`（并发抢最后一本出现超卖，AC-3.1/3.2 连带红） |
| 4-3 | 迭代 4 · AC-4.3 | `server/routes/trade.js` `if (order.status !== 'completed')` | 改成 `if (false)` | `iter-04-orders.test.js`（待付款订单也能评价，201 而非 400） |
| 5-1 | 迭代 5 · AC-5.1 | `server/routes/chat.js` 会话参与者校验 | 改成 `if (false)` | `iter-05-aftersales-chat.test.js`（第三人读会话返回 200 而非 403） |

## 3 分钟现场话术

1. 「原版代码先于测试存在，没有真实的『先红后绿』，我们如实写 `red waived`，用变异反向验证替代——不是口头说测试有效，是当场改坏给你看。」（15 秒）
2. 跑 `node tools/mutation-demo.mjs --case 3-3`：「这是并发抢最后一本，把扣库存改成减 0，测试立刻抓到超卖。」（约 10 秒）
3. 指屏幕 ③④ 两行：「脚本已经写回原文件，SHA256 与运行前一致；再跑一次恢复全绿。`git status` 对 `server/` 无改动。」（20 秒）
4. 「5 轮各有一个案例，`--all` 43 秒可全部演完；完整变异输出在 `docs/iter-01..05/evidence.md`。」（10 秒）

## 注意

- 演示前确保没有别的进程在同时跑测试（测试固定用独立端口与种子库重置）。
- 只演示 `--case`/`--all`，不要手工留着改坏的 `server/` 文件；脚本结束会打印 SHA256 一致性，必要时用 `git status` 复核 `server/` 无改动。
