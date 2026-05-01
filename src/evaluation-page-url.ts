/** 用于比较「是否同一职位页」的 URL 规范化（不修改库里原始 pageUrl）。 */

export function normalizePageUrl(url: string): string {
  const trimmed = url.trim();
  try {
    const u = new URL(trimmed);
    u.hash = "";
    let path = u.pathname;
    if (path.length > 1 && path.endsWith("/")) {
      path = path.slice(0, -1);
    }
    u.pathname = path || "/";
    const host = u.hostname.toLowerCase();
    return `${u.protocol}//${host}${u.pathname}${u.search}`;
  } catch {
    return trimmed;
  }
}
