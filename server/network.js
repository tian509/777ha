// 分发版网络配置：监听本机所有网卡，任意电脑/手机通过 localhost 或本机局域网 IP 都能打开。
export const HOTSPOT_HOST = process.env.SJ_HOST || '0.0.0.0'
export const PORT = Number(process.env.PORT || process.env.SJ_PORT) || 3000
export const DEV_PORT = Number(process.env.SJ_DEV_PORT) || 5173
export const PREVIEW_PORT = Number(process.env.SJ_PREVIEW_PORT) || 4173
export const PUBLIC_ORIGIN = `http://localhost:${PORT}`
