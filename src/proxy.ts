function buildPac(proxyReturn: string, hostnames: string[]): string {
  if (!hostnames.length) return "function FindProxyForURL(url, host) { return 'DIRECT'; }";
  const conditions = hostnames
    .map((h) => `host === "${h}" || dnsDomainIs(host, "${h}")`)
    .join(" || ");
  return `function FindProxyForURL(url, host) {
    if (${conditions}) return "${proxyReturn}";
    return "DIRECT";
  }`;
}

export async function applyProviderProxy(rule: string, hostnames: string[]): Promise<void> {
  const pac = buildPac(rule, hostnames);
  await chrome.proxy.settings.set({
    value: { mode: "pac_script", pacScript: { data: pac } },
    scope: "regular",
  });
}

export async function clearExtensionProxy(): Promise<void> {
  await chrome.proxy.settings.set({
    value: { mode: "system" },
    scope: "regular",
  });
}
