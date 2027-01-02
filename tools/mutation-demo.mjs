#!/usr/bin/env node
/**
 * 答辩现场「变异反向验证」一键演示：
 * 把原版里的一处判定改坏 → 对应验收测试应变红 → 立刻写回原文件 → 核对 SHA256 → 再跑一次应变绿。
 *
 * 只做临时改坏与还原，不修改任何原版业务代码；每次运行结束都会校验被改文件与运行前逐字节一致。
 *
 * 用法：
 *   node tools/mutation-demo.mjs              # 列出 5 个演示案例（每轮 1 个）
 *   node tools/mutation-demo.mjs --case 1-1   # 演示指定案例
 *   node tools/mutation-demo.mjs --all        # 依次演示全部案例
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vitestBin = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')

const CASES = [
  {
    id: '1-1',
    iter: 1,
    ac: 'AC-1.1 列表只返回在售且有库存的图书',
    file: 'server/routes/books.js',
    from: `const where = ["b.status = 'on_sale'", 'b.stock > 0']`,
    to: `const where = ["b.status IS NOT NULL", 'b.stock > 0']`,
    test: 'tests/iter-01-browse.test.js',
    why: '把「只看在售」放宽成「状态非空」，已下架的书会出现在列表里',
  },
  {
    id: '2-2',
    iter: 2,
    ac: 'AC-2.2 未登录或未开通卖家不能发布',
    file: 'server/helpers.js',
    from: `if (!req.user.can_sell) throw new ApiError(403, '开通卖家身份后才能发布图书', 'not_seller')`,
    to: `if (false) throw new ApiError(403, '开通卖家身份后才能发布图书', 'not_seller')`,
    test: 'tests/iter-02-seller.test.js',
    why: '绕过「必须有卖家身份」校验，未开通卖家的买家也能发布图书',
  },
  {
    id: '3-3',
    iter: 3,
    ac: 'AC-3.3 并发抢最后一本只有一单成功',
    file: 'server/routes/trade.js',
    from: `run('UPDATE books SET stock = stock - ?, updated_at = ? WHERE id = ?', [item.quantity, now, item.bookId])`,
    to: `run('UPDATE books SET stock = stock - ? * 0, updated_at = ? WHERE id = ?', [item.quantity, now, item.bookId])`,
    test: 'tests/iter-03-cart-orders.test.js',
    why: '让扣库存失效（减 0），两个并发请求都成功下单，直接暴露超卖',
  },
  {
    id: '4-3',
    iter: 4,
    ac: 'AC-4.3 评价必须已完成且一单一评',
    file: 'server/routes/trade.js',
    from: `if (order.status !== 'completed') throw new ApiError(400, '确认收货后才能评价')`,
    to: `if (false) throw new ApiError(400, '确认收货后才能评价')`,
    test: 'tests/iter-04-orders.test.js',
    why: '去掉「必须已完成」判断，待付款订单也能被评价',
  },
  {
    id: '5-1',
    iter: 5,
    ac: 'AC-5.1 非会话参与者与游客不能读会话消息',
    file: 'server/routes/chat.js',
    from: `if (conv.buyer_id !== userId && conv.seller_id !== userId) throw new ApiError(403, '无权访问这个会话')`,
    to: `if (false) throw new ApiError(403, '无权访问这个会话')`,
    test: 'tests/iter-05-aftersales-chat.test.js',
    why: '去掉会话参与者校验，任何登录用户拿到会话 id 都能读私信',
  },
]

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

function runTest(testFile) {
  const r = spawnSync(process.execPath, [vitestBin, 'run', testFile], {
    cwd: root,
    encoding: 'utf8',
    timeout: 180000,
  })
  const out = `${r.stdout || ''}\n${r.stderr || ''}`
  const status = r.status
  const summary = out
    .split(/\r?\n/)
    .filter((l) => /Test Files|Tests\s+\d|AssertionError|expected |FAIL\s/.test(l))
    .slice(0, 16)
    .join('\n')
  return { status, out, summary }
}

function listCases() {
  console.log('可演示的变异案例（每轮 1 个，共 5 个）：')
  for (const c of CASES) {
    console.log(`\n  --case ${c.id}   迭代 ${c.iter} · ${c.ac}`)
    console.log(`    改坏 ${c.file}`)
    console.log(`    预期：${c.test} 变红（${c.why}）`)
  }
  console.log('\n用法：node tools/mutation-demo.mjs --case 1-1    或    --all')
}

function demo(c) {
  const abs = path.join(root, c.file)
  const original = fs.readFileSync(abs)
  const before = sha256(original)
  const text = original.toString('utf8')
  const hits = text.split(c.from).length - 1
  if (hits !== 1) {
    console.error(`✗ 案例 ${c.id} 无法执行：在 ${c.file} 中匹配到 ${hits} 处目标代码（应为 1 处）`)
    process.exitCode = 1
    return
  }

  console.log(`\n━━━ 案例 ${c.id} · 迭代 ${c.iter} · ${c.ac} ━━━`)
  console.log(`① 改坏：${c.file}`)
  console.log(`   ${c.from}`)
  console.log(` → ${c.to}`)
  console.log(`   原因：${c.why}`)

  let red
  try {
    fs.writeFileSync(abs, text.replace(c.from, c.to), 'utf8')
    red = runTest(c.test)
  } finally {
    fs.writeFileSync(abs, original) // 无论测试成功与否都先写回原文件
  }

  const restored = sha256(fs.readFileSync(abs))
  console.log(`② 跑测试：${c.test}`)
  console.log(red.summary || '(无摘要输出)')
  const isRed = red.status !== 0
  console.log(`   结果：${isRed ? '✅ 按预期变红（测试抓到了这处改坏）' : '❌ 没有变红，案例失效'}`)
  console.log(`③ 已写回原文件，SHA256 ${restored === before ? '与运行前一致 ✓' : '不一致 ✗'}（${restored.slice(0, 16)}…）`)

  const green = isRed ? runTest(c.test) : null
  if (green) {
    console.log(`④ 再跑一次：${green.status === 0 ? '✅ 恢复全绿' : '❌ 恢复后未通过'}`)
  }

  if (!isRed || restored !== before || (green && green.status !== 0)) process.exitCode = 1
}

const args = process.argv.slice(2)
if (args.length === 0) {
  listCases()
} else if (args[0] === '--all') {
  for (const c of CASES) demo(c)
} else if (args[0] === '--case' && args[1]) {
  const c = CASES.find((x) => x.id === args[1])
  if (!c) {
    console.error(`找不到案例 ${args[1]}，可用案例：${CASES.map((x) => x.id).join('、')}`)
    process.exitCode = 1
  } else demo(c)
} else {
  listCases()
  process.exitCode = 1
}
