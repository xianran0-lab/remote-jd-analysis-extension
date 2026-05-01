function buildPac(proxyReturn: string): string {
  // 仅将 Poe 相关域名导向用户代理，其余直连
  return `function FindProxyForURL(url, host) {
    if (host === "api.poe.com" || host === "poe.com") return "${proxyReturn}";
    if (dnsDomainIs(host, "poe.com")) return "${proxyReturn}";
    return "DIRECT";
  }`;
}

export async function applyPoeProxy(rule: string): Promise<void> {
  const pac = buildPac(rule);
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
