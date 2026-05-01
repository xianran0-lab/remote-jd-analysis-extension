import {
  DEFAULT_POE_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_PROXY_ENABLED,
  DEFAULT_PROXY_RULE,
  DEFAULT_REASONING_EFFORT,
  DEFAULT_THINKING_LEVEL,
  DEFAULT_VERBOSITY,
  DEFAULT_WEB_SEARCH,
} from "./defaults.js";
import { BUNDLED_DEFAULT_PROFILE } from "./bundled-default-profile.js";
import { PRIVATE_POE_API_KEY, PRIVATE_DEEPSEEK_API_KEY } from "./private-api-key.js";
import type { LlmProvider } from "./analysis.js";

const KEYS = [
  "llmProvider",
  "poeApiKey",
  "poeModel",
  "deepseekApiKey",
  "deepseekModel",
  "profile",
  "whitelist",
  "proxyEnabled",
  "proxyRule",
  "poeWebSearch",
  "poeReasoningEffort",
  "poeVerbosity",
  "poeThinkingLevel",
] as const;

function getProviderSections() {
  return {
    poe: document.getElementById("poeSection")!,
    deepseek: document.getElementById("deepseekSection")!,
  };
}

function updateProviderVisibility(provider: LlmProvider) {
  const sections = getProviderSections();
  Object.entries(sections).forEach(([k, el]) => {
    el.classList.toggle("active", k === provider);
  });
}

async function load() {
  const s = await chrome.storage.local.get([...KEYS]);
  const provider = (s.llmProvider as LlmProvider) ?? "poe";
  (document.getElementById("llmProvider") as HTMLSelectElement).value =
    provider;
  updateProviderVisibility(provider);

  // Poe
  (document.getElementById("key") as HTMLInputElement).value =
    (s.poeApiKey && (s.poeApiKey as string).trim()) ||
    PRIVATE_POE_API_KEY.trim();
  (document.getElementById("model") as HTMLInputElement).value =
    ((s.poeModel as string) || "").trim() || DEFAULT_POE_MODEL;
  {
    const stored = (s.profile as string) ?? "";
    (document.getElementById("profile") as HTMLTextAreaElement).value =
      stored.trim() ? stored : BUNDLED_DEFAULT_PROFILE;
  }
  (document.getElementById("whitelist") as HTMLTextAreaElement).value =
    Array.isArray(s.whitelist) ? (s.whitelist as string[]).join("\n") : "";
  (document.getElementById("proxyEn") as HTMLInputElement).checked =
    s.proxyEnabled ?? DEFAULT_PROXY_ENABLED;
  (document.getElementById("proxyRule") as HTMLInputElement).value =
    (s.proxyRule as string) ?? DEFAULT_PROXY_RULE;
  (document.getElementById("webSearch") as HTMLInputElement).checked =
    s.poeWebSearch ?? DEFAULT_WEB_SEARCH;
  (document.getElementById("reasoning") as HTMLSelectElement).value =
    (s.poeReasoningEffort as string) ?? DEFAULT_REASONING_EFFORT;
  (document.getElementById("verbosity") as HTMLSelectElement).value =
    (s.poeVerbosity as string) ?? DEFAULT_VERBOSITY;
  (document.getElementById("thinking") as HTMLSelectElement).value =
    (s.poeThinkingLevel as string) ?? DEFAULT_THINKING_LEVEL;

  // DeepSeek
  (document.getElementById("deepseekKey") as HTMLInputElement).value =
    (s.deepseekApiKey && (s.deepseekApiKey as string).trim()) ||
    PRIVATE_DEEPSEEK_API_KEY.trim();
  (document.getElementById("deepseekModel") as HTMLInputElement).value =
    ((s.deepseekModel as string) || "").trim() || DEFAULT_DEEPSEEK_MODEL;
}

document.getElementById("llmProvider")!.addEventListener("change", (e) => {
  const provider = (e.target as HTMLSelectElement).value as LlmProvider;
  updateProviderVisibility(provider);
});

document.getElementById("save")!.addEventListener("click", async () => {
  const provider = (document.getElementById("llmProvider") as HTMLSelectElement)
    .value as LlmProvider;
  const key = (document.getElementById("key") as HTMLInputElement).value.trim();
  const model = (
    document.getElementById("model") as HTMLInputElement
  ).value.trim();
  const profile = (document.getElementById("profile") as HTMLTextAreaElement)
    .value;
  const wlRaw = (document.getElementById("whitelist") as HTMLTextAreaElement)
    .value;
  const whitelist = wlRaw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const proxyEnabled = (document.getElementById("proxyEn") as HTMLInputElement)
    .checked;
  const proxyRule = (
    document.getElementById("proxyRule") as HTMLInputElement
  ).value.trim();
  const poeWebSearch = (document.getElementById("webSearch") as HTMLInputElement)
    .checked;
  const poeReasoningEffort = (
    document.getElementById("reasoning") as HTMLSelectElement
  ).value;
  const poeVerbosity = (
    document.getElementById("verbosity") as HTMLSelectElement
  ).value;
  const poeThinkingLevel = (
    document.getElementById("thinking") as HTMLSelectElement
  ).value;

  const deepseekKey = (
    document.getElementById("deepseekKey") as HTMLInputElement
  ).value.trim();
  const deepseekModel = (
    document.getElementById("deepseekModel") as HTMLInputElement
  ).value.trim();

  await chrome.storage.local.set({
    llmProvider: provider,
    poeApiKey: key,
    poeModel: model || DEFAULT_POE_MODEL,
    deepseekApiKey: deepseekKey,
    deepseekModel: deepseekModel || DEFAULT_DEEPSEEK_MODEL,
    profile,
    whitelist: whitelist.length ? whitelist : undefined,
    proxyEnabled,
    proxyRule: proxyRule || DEFAULT_PROXY_RULE,
    poeWebSearch,
    poeReasoningEffort,
    poeVerbosity,
    poeThinkingLevel,
  });
  await chrome.runtime.sendMessage({ type: "REAPPLY_PROXY" });
  document.getElementById("msg")!.textContent = "已保存";
});

void load();
