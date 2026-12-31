# 第 12 组 · AC ↔ 原版代码对照（code-map）

> 所有行号对应仓库内**原版代码** `C:\666\777ha`（与 `C:\666\baseline-tmp\shijuan-books` 逐文件哈希一致，未改造）。

| AC | 判据摘要 | 原版实现位置 |
|---|---|---|
| AC-1.1 | 列表只出在售且有库存 | `server/routes/books.js:120`（`where` 含 `status='on_sale'` 与 `stock > 0`）、`:177-180` |
| AC-1.2 | 分类+价格区间+价格升序 | `server/routes/books.js:128-156`（分类/价格过滤）、`:161`（`price_asc` 排序）、`:166-180` 分页 |
| AC-1.3 | `%` `_` 字面匹配 | `server/routes/books.js:23-26`（`escapeLike`）、`:124-126`（`LIKE ? ESCAPE '\'`） |
| AC-2.1 | 卖家发布成功 | `server/routes/books.js:384-400`（`POST /books`） |
| AC-2.2 | 未开通卖家 403 `not_seller` / 游客 401 | `server/helpers.js:74-83`（`requireAuth`、`requireSeller`）；`server/routes/books.js:384` |
| AC-2.3 | 发布字段越界 400 | `server/routes/books.js:345-361`（书名/作者/分类/品相/介绍/原价/售价/库存 1–99/运费/城市） |
| AC-2.4 | 越权编辑/上下架 403 | `server/routes/books.js:406`（编辑归属）、`:452`（下架归属）、`:462`（上架归属） |
| AC-3.1 | 下单扣库存、售罄转 sold | `server/routes/trade.js:70-93`（加购）、`:210-278`（结算预览）、`:295-354`（创建订单：`:333` 扣库存、`:335` 转 `sold`） |
| AC-3.2 | 加购自己书 400 / 下架售罄 409 / 超库存 409 | `server/routes/trade.js:70-78` |
| AC-3.3 | 并发抢最后一本只一单成功 | `server/routes/trade.js:305-346`（`tx` 事务内 `:310-314` 二次校验库存） |
| AC-4.1 | 支付→发货→确认收货 | `server/routes/trade.js:356-389`（pay）、`:494-519`（ship）、`:521-536`（confirm） |
| AC-4.2 | 越权与非法流转 403/400 | `server/routes/trade.js:368`（支付归属）、`:459`（订单详情归属）、`:486`（取消仅待付款）、`:503-504`（发货归属/状态）、`:526-527`（确认收货归属/状态） |
| AC-4.3 | 评价边界 | `server/routes/trade.js:538-561`（`:542` 评分 1–5、`:543` 内容 2–500、`:549` 买家本人、`:550` 须 completed、`:551` 一单一评 409） |
| AC-4.4 | 售后申请与处理 | `server/routes/trade.js:568-603`（`:582-583` 待付款 400、`:585-586` 重复 409）、`:636-684`（`:646` 非卖家 403、`:666-667` 退款+回补库存） |
| AC-5.1 | 私信参与者鉴权 | `server/routes/chat.js:8-13`（`getParticipantConversation` 403/404）、`:83-87`、`:110-113`；`server/helpers.js:74-77`（401） |

## 原版未改动自证命令（PowerShell，在 `C:\666\777ha` 执行）

```powershell
$diff=@(); foreach($dir in 'src','server','public'){ Get-ChildItem "C:\666\777ha\$dir" -Recurse -File | ForEach-Object { $rel=$_.FullName.Substring('C:\666\777ha\'.Length); $b='C:\666\baseline-tmp\shijuan-books\'+$rel; if(-not (Test-Path -LiteralPath $b)){ $diff+="多: $rel" } elseif((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $b -Algorithm SHA256).Hash){ $diff+="异: $rel" } } }; foreach($f in 'index.html','vite.config.js'){ if((Get-FileHash -LiteralPath "C:\666\777ha\$f").Hash -ne (Get-FileHash -LiteralPath "C:\666\baseline-tmp\shijuan-books\$f").Hash){ $diff+="异: $f" } }; "差异数=$($diff.Count)"
```

最后一次执行结果：`差异数=0`。

---

# 代码导览图（原版结构，文件均未改动）

```
浏览器（原版 React 前端 src/，构建产物 dist/，由 Express 静态托管）
        │ fetch /api/*（Cookie 会话）
        ▼
server/index.js（Express 5 入口，挂路由 /api/auth /api/books /api/cart /api/orders /api/after-sales /api/conversations 等）
        ├── routes/auth.js     注册/登录/登出/me/改资料/开通卖家/改密
        ├── routes/books.js    逛书列表/详情/卖家主页/我的图书/发布/编辑/上下架/元数据/首页/上传
        ├── routes/trade.js    收藏/购物车/地址/结算预览/订单/支付/取消/发货/确认收货/评价/售后
        ├── routes/chat.js     会话列表/建会话/消息列表/发消息/已读
        ├── helpers.js         requireAuth / requireSeller / 参数与归属校验
        ├── security.js        密码哈希（scrypt）/ 会话 token
        ├── chat-service.js    会话与系统消息辅助
        ├── covers.js          封面占位生成
        └── db.js              node:sqlite 数据库连接 + 建表 + 种子数据
        ▼
data/shijuan.db（SQLite 单文件库，WAL；server/reset.js 重置种子库）
```

## 目录分层

| 层 | 位置 | 说明 |
|---|---|---|
| 前端页面 | `src/pages/`、`src/components/` | 原版 React 页面与组件（首页、逛书、详情、卖家主页、卖家中心、发布/编辑、订单、私信、个人中心等） |
| 后端入口 | `server/index.js` | Express 5 应用，静态托管 `dist/`，提供 `/api/*` |
| 路由层 | `server/routes/*.js` | 全部接口与权限/状态校验 |
| 中间件与工具 | `server/helpers.js`、`security.js` | `requireAuth`、`requireSeller`、校验与哈希 |
| 数据层 | `server/db.js`（DataSource 配置） | `new DatabaseSync(DB_PATH)`，`DB_PATH = <repo>/data/shijuan.db`；`PRAGMA foreign_keys=ON; journal_mode=WAL`；导出 `all/get/run/tx`（`tx` 用 `BEGIN IMMEDIATE` 事务，并发下单防超卖依赖它） |
| 种子/重置 | `server/seed-data.js`、`server/reset.js` | 种子账号与样例数据；测试每文件启动前重置 |

## 表结构清单（13 张，建表语句见 `server/db.js:52` 起）

| 表 | 作用 | 关键字段 / 约束 |
|---|---|---|
| `users` | 用户 | `account` 唯一、`password_hash`、`role`（buyer/seller/both）、`can_sell` |
| `sessions` | 登录会话 | `token_hash` 主键、`user_id` FK、`expires_at` |
| `categories` | 图书分类（8 类） | 名称/排序 |
| `books` | 图书 | `seller_id`、`category_id`、`price/original_price`、`stock`、`status`（on_sale/sold/off_shelf） |
| `favorites` | 收藏 | 用户×图书 |
| `cart_items` | 购物车 | 用户×图书×数量 |
| `addresses` | 收货地址 | 买家地址簿 |
| `conversations` | 私信会话 | `buyer_id`、`seller_id`、`book_id` |
| `messages` | 私信消息 | `conversation_id`、发送者/系统消息、内容 |
| `orders` | 订单 | 状态 pending_payment/pending_shipment/shipped/completed/cancelled/refunded；金额元两位小数；物流字段 |
| `order_items` | 订单行 | 下单时图书快照（书名、价格、数量） |
| `reviews` | 评价 | 订单唯一评价、评分 1–5、内容 2–500 |
| `after_sales` | 售后申请 | 类型 refund/return_refund、状态 pending/approved/rejected |

## 关键文件一句话

- `server/routes/books.js`：列表过滤（`status='on_sale' AND stock>0`、分类、价格区间、`LIKE ESCAPE`、排序）、发布/编辑校验与卖家归属 403。
- `server/routes/trade.js`：加购校验、结算预览、事务下单（库存二次校验、扣减、售罄转 sold）、支付/取消/发货/确认收货状态机、评价、售后申请与处理（同意退款回补库存）。
- `server/routes/chat.js`：`getParticipantConversation` 对非买卖双方返回 403，游客由 `requireAuth` 返回 401。
- `server/helpers.js`：`requireAuth` / `requireSeller`（未开通卖家 403 `not_seller`）。
