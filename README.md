# 拾卷 · 校园二手书交易平台（第 12 组）

> 《软件开发项目实训》第 12 组课程项目。已围绕基线原版完成 5 轮 ATDD 验收，15 条验收标准全绿，**业务代码零改动**：`src/`、`server/`、`public/` 与基线逐文件哈希一致，本版只新增验收测试与过程材料。

## 成员

| 姓名 | 学号 | GitHub |
|---|---|---|
| 唐浩泉 | 2024010940117 | tian509 |
| 简阳 | 2024010940217 | Jian-2353 |

## 功能范围（以 PRD `docs/需求文档.md` §5 为准）

本版按「只挑关键边界」验收，聚焦 7 项功能、15 条场景：

| 故事 | 功能 | 优先级 | 场景 |
|---|---|---|---|
| US-1 逛书与检索 | 在售过滤、组合筛选、关键词转义 | 应该 | AC-1.1 / 1.2 / 1.3 |
| US-2 卖家发布与管理 | 发布图书与发布校验 | 必须 | AC-2.1 / 2.2 / 2.3 |
| US-2 卖家发布与管理 | 编辑、下架、上架与越权拦截 | 必须 | AC-2.4 |
| US-3 购物车与下单 | 加购校验与下单库存扣减 | 必须 | AC-3.1 / 3.2 / 3.3 |
| US-4 订单状态机 | 支付 / 发货 / 确认收货 / 取消 | 必须 | AC-4.1 / 4.2 |
| US-4 订单状态机 | 评价与售后 | 必须 | AC-4.3 / 4.4 |
| US-5 站内私信 | 参与者鉴权 | 应该 | AC-5.1 |

> 原版还有收藏、地址簿、个人中心改资料/改密码/切换卖家身份、首页聚合、封面生成、图片上传、聊天未读计数等，**均已存在并可用**，只是不逐条单列验收标准；演示时照常可用。

## 技术栈

前端 React 19 + Vite 8；后端 Express 5；本地 SQLite（Node 内置 `node:sqlite`）；测试 Vitest；包管理 pnpm。

## 如何运行

```bash
pnpm install        # 安装依赖
pnpm dev            # 前端 Vite，默认 5173
pnpm dev:server     # 后端 Express，默认 3000
pnpm test           # Vitest 验收测试（5 个文件 15 条）
pnpm verify         # check + lint + 全部测试
```

也可双击 `启动网站.bat` 直接起后端并打开页面。

## 验收怎么复跑

```bash
node tools/plan-check.mjs              # PRD 与迭代计划一致性
node tools/gate-check.mjs              # 五轮闸门批准有效性
node tools/ac-coverage.mjs --iter 1    # 1..5 逐轮：AC ↔ 测试 ↔ 证据对齐
pnpm test                              # 5 个文件 15 条全绿
node tools/mutation-demo.mjs --case 1-1  # 答辩演示：改坏一处判定→测试变红→写回→SHA256 一致→再跑恢复绿（--all 演示 5 个案例）
```

> `ac-coverage` 每次运行会向 `docs/trace/iter-0N.jsonl` 追加一条核验记录（课程留痕设计），复跑后工作区会多出未提交行，属正常。

> 15 条 AC 的红证据写为 `red waived`：原版代码先于测试存在，没有真实「先红后绿」起点，改由每轮闸门 A3 的**变异反向验证**替代——把对应判定改坏、测试实跑变红、写回并核对哈希复原，记录见各轮 `evidence.md`。

## 材料索引

| 路径 | 内容 |
|---|---|
| `docs/需求文档.md` | PRD：5 个用户故事、15 条场景 |
| `docs/整体迭代计划.md` | 5 轮排期、分工与全课取舍 |
| `docs/iter-01…05/` | 每轮 `gate.md`（判据闸门，已批准）、`evidence.md`（绿与变异红证据）、`acceptance-record.md`、`peer-review.md`（组间互验，由另一组填写）、`retro.md` |
| `docs/trace/iter-01…05.jsonl` | 每轮门禁与验收轨迹 |
| `docs/defense/` | 答辩包：`group-12-packet.md` 答辩前置单、`demo-script.md` 演示脚本、`code-map.md` 代码与 AC 对照、`mutation-demo.md` 变异演示说明、`peer-review-handoff.md` 组间互验交接单、`qa-prep.md` 答辩问答口径 |
| `docs/grill/` | 需求盘问记录 |
| `tools/` | 课程门禁脚本：plan-check、gate-check、ac-coverage、approve、spot-check 等；`mutation-demo.mjs` 为答辩用一键变异演示 |
| `tests/` | 5 个验收测试文件，全部走原版真实 HTTP 入口，独立端口起原版进程并重置种子库 |

## 课程流程

选题 → 需求盘问（`/needs`）→ PRD/迭代计划 → 5 轮迭代（闸门签字 → 红→绿 → 轨迹 → 推送）→ 组间互验 → 答辩。
