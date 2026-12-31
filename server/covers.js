// 自动书封生成器：所有种子书与未上传实拍图的新书都使用这里的矢量封面。
// 纯函数、无外部依赖，输出 600x840 的 SVG。

export const COVER_THEMES = {
  forest: { label: '松林', bg: '#1F4638', bg2: '#153328', ink: '#F4EBD8', accent: '#E0A458', soft: '#9FB7A4' },
  clay: { label: '陶土', bg: '#C25A38', bg2: '#9E4226', ink: '#FBF0DF', accent: '#26382F', soft: '#E9B38D' },
  cream: { label: '米纸', bg: '#EFE5CF', bg2: '#E3D5B9', ink: '#28302A', accent: '#B8532F', soft: '#8C7A5C' },
  navy: { label: '夜航', bg: '#22344D', bg2: '#17263A', ink: '#F5EEDF', accent: '#E0A458', soft: '#8FA3BA' },
  mustard: { label: '芥末', bg: '#D9A441', bg2: '#C08B2B', ink: '#23281F', accent: '#7E2F22', soft: '#5F5326' },
  sage: { label: '鼠尾草', bg: '#A7B694', bg2: '#8FA07B', ink: '#1F2A24', accent: '#F4E8D2', soft: '#4F6248' },
  plum: { label: '梅子', bg: '#5B2E44', bg2: '#432031', ink: '#F6E7D8', accent: '#E4B363', soft: '#B58AA0' },
  sky: { label: '雾蓝', bg: '#DCE6EA', bg2: '#C7D7DE', ink: '#1E3440', accent: '#C7563A', soft: '#5C7684' },
  rose: { label: '豆沙', bg: '#E9C8C1', bg2: '#DDB2A9', ink: '#3E2B2A', accent: '#7A3B3B', soft: '#8C5E59' },
  ink: { label: '墨黑', bg: '#202422', bg2: '#141715', ink: '#F2ECDD', accent: '#C9A227', soft: '#9E9A8F' },
  olive: { label: '橄榄', bg: '#5A6440', bg2: '#434C2E', ink: '#F4EDDD', accent: '#E8C27A', soft: '#B8BE9E' },
  sand: { label: '沙丘', bg: '#E7D8C3', bg2: '#D8C5A9', ink: '#3A3228', accent: '#1F4D3E', soft: '#8A7A63' },
}

export const COVER_STYLES = [
  { id: 'frame', label: '典藏边框' },
  { id: 'geometry', label: '几何构成' },
  { id: 'arch', label: '拱廊' },
  { id: 'waves', label: '层叠波浪' },
  { id: 'grid', label: '网格手记' },
  { id: 'monogram', label: '大字水印' },
]

const FONT = "'Noto Serif SC','Source Han Serif SC','Songti SC','STSong','SimSun',serif"
const SANS = "'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif"

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function hashStr(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function cleanText(value, max = 60) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

export function splitCoverTitle(rawTitle) {
  let title = cleanText(rawTitle, 48) || '无题'
  let subtitle = ''
  const m = title.match(/^(.*?)[（(]([^（）()]+)[)）]\s*$/)
  if (m && m[1].trim().length >= 2) {
    title = m[1].trim()
    subtitle = m[2].trim()
  }
  const len = title.length
  let lineCount = 1
  if (len > 15) lineCount = 3
  else if (len > 6) lineCount = 2
  const perLine = Math.ceil(len / lineCount)
  const lines = []
  for (let i = 0; i < len; i += perLine) lines.push(title.slice(i, i + perLine))
  // 避免最后一行只剩一个字
  if (lines.length > 1) {
    const last = lines[lines.length - 1]
    const prev = lines[lines.length - 2]
    if (last.length === 1 && prev.length > 2) {
      lines[lines.length - 2] = prev.slice(0, -1)
      lines[lines.length - 1] = prev.slice(-1) + last
    }
  }
  if (lines.length === 3 && lines[2].length <= 1) {
    lines[1] += lines[2]
    lines.pop()
  }
  return { lines, subtitle: cleanText(subtitle, 18) }
}

function fitFont(lines, maxWidth, baseByCount) {
  const longest = Math.max(...lines.map((l) => l.length), 1)
  const base = baseByCount[Math.min(lines.length, 3)]
  return Math.max(38, Math.min(base, Math.floor(maxWidth / longest)))
}

function textBlock({ lines, fs, x, firstY, anchor = 'start', fill, lineHeight = 1.16, weight = 700, spacing = 0 }) {
  const step = Math.round(fs * lineHeight)
  return lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${firstY + i * step}" text-anchor="${anchor}" font-family="${FONT}" font-size="${fs}" font-weight="${weight}" letter-spacing="${spacing}" fill="${fill}">${esc(line)}</text>`
    )
    .join('')
}

function seal(x, y, p, size = 54) {
  const pad = Math.round(size * 0.16)
  return `
    <g transform="translate(${x} ${y})">
      <rect width="${size}" height="${size}" rx="${Math.round(size * 0.16)}" fill="${p.accent}"/>
      <rect x="${pad / 1.5}" y="${pad / 1.5}" width="${size - pad * 1.33}" height="${size - pad * 1.33}" rx="${Math.round(size * 0.1)}" fill="none" stroke="${p.bg}" stroke-width="1.5" opacity="0.55"/>
      <text x="${size / 2}" y="${size * 0.67}" text-anchor="middle" font-family="${FONT}" font-size="${Math.round(size * 0.5)}" font-weight="700" fill="${p.bg}">拾</text>
    </g>`
}

function frameSvg(p, data) {
  const { lines, fs, sub, author, publisher, seed, index } = data
  const totalH = (lines.length - 1) * fs * 1.16
  const firstY = Math.round(392 - totalH / 2 + fs * 0.34)
  const tailY = Math.round(firstY + totalH + fs * 0.58)
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="82%" cy="14%" r="75%">
      <stop offset="0" stop-color="${p.accent}" stop-opacity="0.26"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="840" fill="url(#bg)"/>
  <rect width="600" height="840" fill="url(#glow)"/>
  <circle cx="${450 + (seed % 30)}" cy="${208 + (seed % 40)}" r="146" fill="none" stroke="${p.soft}" stroke-width="1.2" opacity="0.55"/>
  <circle cx="${450 + (seed % 30)}" cy="${208 + (seed % 40)}" r="110" fill="${p.accent}" opacity="0.12"/>
  <circle cx="${450 + (seed % 30)}" cy="${208 + (seed % 40)}" r="4" fill="${p.accent}"/>
  <rect x="32" y="32" width="536" height="776" fill="none" stroke="${p.ink}" stroke-width="1.2" opacity="0.42"/>
  <rect x="43" y="43" width="514" height="754" fill="none" stroke="${p.ink}" stroke-width="0.8" opacity="0.22"/>
  <text x="68" y="94" font-family="${SANS}" font-size="16" letter-spacing="4.5" fill="${p.soft}">拾卷 · 旧书新知</text>
  <text x="532" y="94" text-anchor="end" font-family="${FONT}" font-size="18" fill="${p.soft}">No.${String(index).padStart(2, '0')}</text>
  <line x1="68" y1="120" x2="176" y2="120" stroke="${p.accent}" stroke-width="2.5"/>
  ${textBlock({ lines, fs, x: 68, firstY, fill: p.ink })}
  ${sub ? `<text x="70" y="${tailY}" font-family="${SANS}" font-size="21" letter-spacing="1.5" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <text x="70" y="${sub ? tailY + 46 : tailY + 12}" font-family="${FONT}" font-size="25" fill="${p.ink}" opacity="0.9">${esc(author)} 著</text>
  <line x1="68" y1="726" x2="252" y2="726" stroke="${p.ink}" stroke-width="0.8" opacity="0.3"/>
  <text x="68" y="762" font-family="${SANS}" font-size="17" letter-spacing="1.5" fill="${p.soft}">${esc(publisher)}</text>
  ${seal(482, 714, p, 56)}
  `
}

function geometrySvg(p, data) {
  const { lines, fs, sub, author, publisher, seed, index } = data
  const totalH = (lines.length - 1) * fs * 1.14
  const firstY = Math.round(486 - totalH / 2)
  const tailY = Math.round(firstY + totalH + fs * 0.5)
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="840" fill="url(#bg)"/>
  <circle cx="${418 + (seed % 24)}" cy="${232 + (seed % 18)}" r="132" fill="${p.accent}"/>
  <circle cx="${418 + (seed % 24)}" cy="${232 + (seed % 18)}" r="132" fill="none" stroke="${p.ink}" stroke-width="1" opacity="0.25" transform="translate(14 14)"/>
  <path d="M0 640 L0 540 A100 100 0 0 1 100 640 Z" fill="${p.ink}" opacity="0.12"/>
  <rect x="48" y="78" width="62" height="9" fill="${p.ink}"/>
  <text x="122" y="87" font-family="${SANS}" font-size="16" letter-spacing="4" fill="${p.soft}">SHIJUAN BOOKS / ${String(index).padStart(2, '0')}</text>
  <g opacity="0.7">
    <line x1="470" y1="430" x2="548" y2="430" stroke="${p.ink}" stroke-width="1.2"/>
    <line x1="500" y1="408" x2="500" y2="452" stroke="${p.ink}" stroke-width="1.2"/>
    <circle cx="520" cy="486" r="18" fill="none" stroke="${p.ink}" stroke-width="1.2"/>
  </g>
  <rect x="48" y="446" width="8" height="${Math.max(130, totalH + 74)}" fill="${p.accent}"/>
  ${textBlock({ lines, fs, x: 78, firstY, fill: p.ink })}
  ${sub ? `<text x="80" y="${tailY + 22}" font-family="${SANS}" font-size="20" letter-spacing="1.5" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <text x="80" y="${tailY + (sub ? 62 : 34)}" font-family="${FONT}" font-size="25" fill="${p.ink}" opacity="0.9">${esc(author)} 著</text>
  <line x1="48" y1="748" x2="552" y2="748" stroke="${p.ink}" stroke-width="0.8" opacity="0.28"/>
  <text x="48" y="784" font-family="${SANS}" font-size="17" letter-spacing="1.5" fill="${p.soft}">${esc(publisher)}</text>
  ${seal(496, 704, p, 56)}
  `
}

function archSvg(p, data) {
  const { lines, fs, sub, author, publisher } = data
  const totalH = (lines.length - 1) * fs * 1.14
  const firstY = Math.round(414 - totalH / 2)
  const tailY = Math.round(firstY + totalH + fs * 0.56)
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/>
    </linearGradient>
    <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.accent}" stop-opacity="0.36"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0.08"/>
    </linearGradient>
  </defs>
  <rect width="600" height="840" fill="url(#bg)"/>
  <circle cx="300" cy="162" r="34" fill="${p.accent}"/>
  <path d="M118 730 L118 372 A182 182 0 0 1 482 372 L482 730 Z" fill="url(#arch)" stroke="${p.soft}" stroke-width="1.5" opacity="0.9"/>
  <path d="M164 730 L164 384 A136 136 0 0 1 436 384 L436 730 Z" fill="none" stroke="${p.ink}" stroke-width="0.8" opacity="0.32"/>
  <path d="M82 730 L82 366 A218 218 0 0 1 518 366 L518 730" fill="none" stroke="${p.ink}" stroke-width="0.8" opacity="0.2"/>
  ${lines
    .map(
      (line, i) =>
        `<text x="300" y="${firstY + i * Math.round(fs * 1.14)}" text-anchor="middle" font-family="${FONT}" font-size="${fs}" font-weight="700" fill="${p.ink}">${esc(line)}</text>`
    )
    .join('')}
  ${sub ? `<text x="300" y="${tailY}" text-anchor="middle" font-family="${SANS}" font-size="20" letter-spacing="2" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <line x1="262" y1="${tailY + (sub ? 34 : 24)}" x2="338" y2="${tailY + (sub ? 34 : 24)}" stroke="${p.accent}" stroke-width="2"/>
  <text x="300" y="${tailY + (sub ? 76 : 66)}" text-anchor="middle" font-family="${FONT}" font-size="25" fill="${p.ink}" opacity="0.9">${esc(author)} 著</text>
  <text x="44" y="784" font-family="${SANS}" font-size="16" letter-spacing="2" fill="${p.soft}">${esc(publisher)}</text>
  ${seal(500, 734, p, 52)}
  `
}

function wavesSvg(p, data) {
  const { lines, fs, sub, author, publisher } = data
  const totalH = (lines.length - 1) * fs * 1.14
  const firstY = Math.round(256 - totalH / 2 + fs * 0.2)
  const tailY = Math.round(firstY + totalH + fs * 0.58)
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="840" fill="url(#bg)"/>
  <circle cx="480" cy="130" r="58" fill="${p.accent}" opacity="0.95"/>
  <circle cx="480" cy="130" r="82" fill="none" stroke="${p.ink}" stroke-width="1" opacity="0.25"/>
  <text x="52" y="84" font-family="${SANS}" font-size="16" letter-spacing="4" fill="${p.soft}">拾卷 · 旧书新知</text>
  <line x1="52" y1="106" x2="132" y2="106" stroke="${p.accent}" stroke-width="2.5"/>
  ${textBlock({ lines, fs, x: 52, firstY, fill: p.ink })}
  ${sub ? `<text x="54" y="${tailY}" font-family="${SANS}" font-size="20" letter-spacing="2" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <text x="54" y="${tailY + (sub ? 44 : 26)}" font-family="${FONT}" font-size="25" fill="${p.ink}" opacity="0.9">${esc(author)} 著</text>
  <path d="M0 628 C120 584 200 676 320 632 C430 592 512 648 600 604 L600 840 L0 840 Z" fill="${p.accent}" opacity="0.26"/>
  <path d="M0 676 C130 630 220 724 350 678 C460 640 540 694 600 664 L600 840 L0 840 Z" fill="${p.accent}" opacity="0.5"/>
  <path d="M0 734 C140 690 240 780 370 736 C470 702 550 750 600 724 L600 840 L0 840 Z" fill="${p.accent}"/>
  <text x="52" y="790" font-family="${SANS}" font-size="17" letter-spacing="1.5" fill="${p.bg}">${esc(publisher)}</text>
  <g transform="translate(506 742)">
    <rect width="48" height="48" rx="10" fill="${p.ink}" opacity="0.92"/>
    <text x="24" y="33" text-anchor="middle" font-family="${FONT}" font-size="25" font-weight="700" fill="${p.bg}">拾</text>
  </g>
  `
}

function gridSvg(p, data) {
  const { lines, fs, sub, author, publisher, seed } = data
  const totalH = (lines.length - 1) * fs * 1.12
  const firstY = Math.round(470 - totalH / 2)
  const tailY = Math.round(firstY + totalH + fs * 0.56)
  const num = String((seed % 89) + 10)
  let grid = ''
  for (let x = 60; x < 600; x += 48) grid += `<line x1="${x}" y1="0" x2="${x}" y2="840" stroke="${p.ink}" stroke-width="0.6" opacity="0.1"/>`
  for (let y = 24; y < 840; y += 48) grid += `<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="${p.ink}" stroke-width="0.6" opacity="0.1"/>`
  return `
  <rect width="600" height="840" fill="${p.bg}"/>
  ${grid}
  <text x="486" y="212" text-anchor="end" font-family="${SANS}" font-size="150" font-weight="800" fill="${p.accent}" opacity="0.9">${num}</text>
  <text x="52" y="86" font-family="${SANS}" font-size="15" letter-spacing="4" fill="${p.soft}">READING NOTES / 拾卷</text>
  <rect x="52" y="118" width="54" height="54" fill="${p.ink}"/>
  <text x="79" y="158" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="700" fill="${p.bg}">书</text>
  <line x1="52" y1="252" x2="548" y2="252" stroke="${p.ink}" stroke-width="1.5" opacity="0.65"/>
  ${textBlock({ lines, fs, x: 52, firstY, fill: p.ink })}
  ${sub ? `<text x="54" y="${tailY}" font-family="${SANS}" font-size="20" letter-spacing="1.5" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <text x="54" y="${tailY + (sub ? 42 : 26)}" font-family="${FONT}" font-size="25" fill="${p.ink}">${esc(author)} 著</text>
  <line x1="52" y1="742" x2="548" y2="742" stroke="${p.ink}" stroke-width="1.5" opacity="0.65"/>
  <text x="52" y="782" font-family="${SANS}" font-size="17" letter-spacing="1.5" fill="${p.soft}">${esc(publisher)}</text>
  <rect x="494" y="762" width="22" height="22" fill="${p.accent}"/>
  <rect x="522" y="762" width="22" height="22" fill="${p.ink}" opacity="0.75"/>
  `
}

function monogramSvg(p, data) {
  const { lines, fs, sub, author, publisher, index } = data
  const { lines: allLines } = data
  const firstChar = (allLines[0] || '书')[0]
  const totalH = (lines.length - 1) * fs * 1.14
  const firstY = Math.round(524 - totalH / 2)
  const tailY = Math.round(firstY + totalH + fs * 0.56)
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="840" fill="url(#bg)"/>
  <text x="584" y="376" text-anchor="end" font-family="${FONT}" font-size="360" font-weight="700" fill="${p.accent}" opacity="0.24">${esc(firstChar)}</text>
  <text x="52" y="88" font-family="${SANS}" font-size="16" letter-spacing="4" fill="${p.soft}">SHIJUAN · ${String(index).padStart(2, '0')}</text>
  <rect x="52" y="120" width="236" height="1.5" fill="${p.ink}" opacity="0.45"/>
  <text x="52" y="166" font-family="${FONT}" font-size="22" fill="${p.soft}">把好书，再读一次</text>
  <circle cx="486" cy="540" r="70" fill="none" stroke="${p.ink}" stroke-width="1" opacity="0.25"/>
  <circle cx="486" cy="540" r="46" fill="${p.accent}" opacity="0.9"/>
  ${textBlock({ lines, fs, x: 52, firstY, fill: p.ink })}
  ${sub ? `<text x="54" y="${tailY}" font-family="${SANS}" font-size="20" letter-spacing="1.5" fill="${p.soft}">${esc(sub)}</text>` : ''}
  <text x="54" y="${tailY + (sub ? 44 : 28)}" font-family="${FONT}" font-size="25" fill="${p.ink}">${esc(author)} 著</text>
  <text x="52" y="788" font-family="${SANS}" font-size="17" letter-spacing="1.5" fill="${p.soft}">${esc(publisher)}</text>
  ${seal(500, 740, p, 52)}
  `
}

const STYLE_RENDERERS = {
  frame: frameSvg,
  geometry: geometrySvg,
  arch: archSvg,
  waves: wavesSvg,
  grid: gridSvg,
  monogram: monogramSvg,
}

export function resolveCoverOptions({ title, author, theme, style, publisher }) {
  const cleanTitle = cleanText(title, 40) || '无题'
  const cleanAuthor = cleanText(author, 24) || '佚名'
  const cleanPublisher = cleanText(publisher, 22) || '拾卷旧书'
  const themeKey = COVER_THEMES[theme] ? theme : 'forest'
  const styleKey = STYLE_RENDERERS[style] ? style : 'frame'
  return { title: cleanTitle, author: cleanAuthor, publisher: cleanPublisher, theme: themeKey, style: styleKey }
}

export function buildCoverUrl(opts) {
  const o = resolveCoverOptions(opts || {})
  const params = new URLSearchParams({
    title: o.title,
    author: o.author,
    theme: o.theme,
    style: o.style,
    publisher: o.publisher,
  })
  return `/api/covers/auto.svg?${params.toString()}`
}

export function renderCoverSvg(opts) {
  const o = resolveCoverOptions(opts || {})
  const p = COVER_THEMES[o.theme]
  const { lines, subtitle } = splitCoverTitle(o.title)
  const fs = fitFont(lines, 452, { 1: 100, 2: 78, 3: 54 })
  const seed = hashStr(o.title + o.author)
  const data = {
    lines,
    fs,
    sub: subtitle,
    author: o.author,
    publisher: o.publisher,
    seed,
    index: (seed % 90) + 10,
  }
  const body = STYLE_RENDERERS[o.style](p, data)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 840" width="600" height="840" role="img" aria-label="${esc(o.title)} 封面">${body}</svg>`
}
