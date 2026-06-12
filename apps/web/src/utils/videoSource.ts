/**
 * 视频源类型与检测工具
 *
 * 支持的源类型：
 * - direct: 可由 HTML5 <video> 直接播放的 URL
 * - bilibili: B 站视频，使用官方 iframe 播放
 * - local: 本地文件（blob: URL）
 * - cloud-drive: 网盘链接，无法直接播放
 * - unknown: 未识别
 */
export type VideoSourceType = 'direct' | 'bilibili' | 'local' | 'cloud-drive' | 'unknown';

export function detectVideoSourceType(url: string): VideoSourceType {
  if (!url) return 'unknown';
  if (url.startsWith('blob:')) return 'local';
  if (/bilibili\.com|b23\.tv/i.test(url)) return 'bilibili';
  if (/pan\.baidu\.com|aliyundrive\.com|alipan\.com/i.test(url)) return 'cloud-drive';
  if (/\.(mp4|webm|ogg|m3u8|mkv|avi|mov)(\?|$)/i.test(url)) return 'direct';
  // 默认尝试直接播放
  return 'direct';
}

/**
 * 从 bilibili URL 中提取 BV 号。
 * 支持形如 https://www.bilibili.com/video/BVxxxxxxx 的链接。
 * 短链接 https://b23.tv/xxxx 无法本地解析（需要服务端跳转），返回 null。
 */
export function extractBilibiliBV(url: string): string | null {
  const m = url.match(/\/(BV[0-9A-Za-z]+)/);
  return m && m[1] ? m[1] : null;
}

/**
 * 构建 bilibili 嵌入播放器 URL。
 */
export function buildBilibiliEmbedUrl(bvid: string): string {
  return `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvid)}&autoplay=0`;
}
