# 第 12 组 · 组间互验交接单（交给验收组填写用）

> 本单只说明书与命令，**判定、对抗条目、建议、签名由验收组填写**，第 12 组不代签。
> 仓库：https://github.com/tian509/777ha （main 分支）　被验组：第 12 组　验收组：第 ___ 组　验收员：________

## 1. 怎么复跑（约 2 分钟）

```bash
git clone https://github.com/tian509/777ha.git
cd 777ha
pnpm install                       # Node 22
node tools/plan-check.mjs          # 期望：✅ 通过（PRD 15 条 = 计划 15 条，砍 0 条）
node tools/gate-check.mjs          # 期望：✅ 通过（5 轮闸门均已批准）
node tools/ac-coverage.mjs --iter 1   # 1..5 逐轮执行，期望「全过」
pnpm test                          # 期望：5 个测试文件、15 条全部通过（约 10 秒）
```

- 说明：`ac-coverage` 每次运行会往 `docs/trace/iter-0N.jsonl` 追加一条核验记录，属课程留痕设计，不是异常。
- 想现场看「判定被改坏后测试会不会变红」：`node tools/mutation-demo.mjs --case 1-1`（自动改坏→跑红→写回→校验 SHA256→再跑绿；`--all` 演示全部 5 个案例）。

## 2. 逐条判定对照

| 迭代 | 验收标准 | 对应测试文件（全走真实 HTTP 入口） | 本轮变异演示 |
|---|---|---|---|
| 1 | AC-1.1 / AC-1.2 / AC-1.3 | `tests/iter-01-browse.test.js`（3 条） | `node tools/mutation-demo.mjs --case 1-1` |
| 2 | AC-2.1 / AC-2.2 / AC-2.3 / AC-2.4 | `tests/iter-02-seller.test.js`（4 条） | `--case 2-2` |
| 3 | AC-3.1 / AC-3.2 / AC-3.3 | `tests/iter-03-cart-orders.test.js`（3 条） | `--case 3-3` |
| 4 | AC-4.1 / AC-4.2 / AC-4.3 | `tests/iter-04-orders.test.js`（3 条） | `--case 4-3` |
| 5 | AC-4.4 / AC-5.1 | `tests/iter-05-aftersales-chat.test.js`（2 条） | `--case 5-1` |

每条 AC 的 Given/When/Then 见 `docs/iter-0N/gate.md` A1；实测输出与变异证据见 `docs/iter-0N/evidence.md`。

## 3. 要填的两处文件（每轮各 2 份，共 10 份）

### 3.1 `docs/iter-0N/peer-review.md`（由验收组填）

1. 抬头：**验收组**第 ___ 组、**验收员**签名；
2. 第 1 节逐条判定：每条 AC 勾 `□通过` 或 `□不通过`，并写依据（跑了什么命令 / 看了哪行）；
3. 第 2 节对抗条目（必填至少 1 条）：填争议点 / 我为什么不通过 / 对方为什么坚持 / 最后怎么收场；确实无分歧也要写明「本轮无分歧，理由是……」；
4. 第 3 节一句话建议：指向文件 / 命令 / 场景。

### 3.2 `docs/iter-0N/acceptance-record.md`（由验收员回填两列）

- 「判定」列：`□通过 □未通过` 二选一勾选；
- 「验收员」列：填验收员姓名（与 peer-review 签名一致）。

## 4. 边界与提交

- 请勿改 `gate.md` 的 A 区与 `gate-approval` 哈希行（改动会使批准失效）；`gate.md` B 区由第 12 组学生本人填写。
- 填好的 10 份文件：可提 Pull Request 到 `main`，或把填好的文件发回第 12 组，由本组提交并在提交信息注明「验收组：第 X 组」。
