import { callLlmChat, type AnalysisResult } from "./analysis.js";
import {
  addEvaluation,
  getLatestSuccessfulEvaluationByNormalizedUrl,
  type EvaluationRecord,
} from "./evaluation-db.js";
import { normalizePageUrl } from "./evaluation-page-url.js";
import { flattenAnalysisResult } from "./flatten-result.js";
import { DEFAULT_PROXY_ENABLED, DEFAULT_PROXY_RULE } from "./defaults.js";
import { BUNDLED_DEFAULT_PROFILE } from "./bundled-default-profile.js";
import { PRIVATE_API_KEYS } from "./private-api-key.js";
import { applyProviderProxy, clearExtensionProxy } from "./proxy.js";
import { getProvider, getAllProviders } from "./providers/registry.js";
import type { ProviderDefinition } from "./providers/types.js";

const COOLDOWN_MS = 5 * 60 * 1000;
const JD_EXCERPT_MAX = 8000;
const STORAGE_MIGRATED_V1 = "migratedToProviderV1";

function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function makeJdExcerpt(text: string): string {
  if (text.length <= JD_EXCERPT_MAX) return text;
  return text.slice(0, JD_EXCERPT_MAX) + "\n…(摘要截断)";
}

// ---- Storage types ----

type Stored = {
  llmProvider?: string;
  whitelist?: string[];
  profile?: string;
  proxyEnabled?: boolean;
  proxyRule?: string;
  [key: string]: unknown; // dynamic provider keys
};

type EffectiveStored = {
  provider: ProviderDefinition;
  apiKey: string | undefined;
  model: string;
  profile: string;
  whitelist: string[];
  proxyEnabled: boolean;
  proxyRule: string;
  paramValues: Record<string, unknown>;
};

// ---- Storage migration (legacy flat keys → namespaced) ----

async function migrateStorageV1(all: Record<string, unknown>): Promise<Record<string, unknown>> {
  const newKeys: Record<string, unknown> = {};
  const addIf = (k: string, v: unknown) => { if (v != null && v !== "") newKeys[k] = v; };

  // Poe
  addIf("apiKey_poe", all.poeApiKey);
  addIf("model_poe", all.poeModel);
  if (all.poeWebSearch !== undefined) newKeys["param_poe_webSearch"] = all.poeWebSearch;
  if (all.poeReasoningEffort !== undefined) newKeys["param_poe_reasoningEffort"] = all.poeReasoningEffort;
  if (all.poeVerbosity !== undefined) newKeys["param_poe_verbosity"] = all.poeVerbosity;
  if (all.poeThinkingLevel !== undefined) newKeys["param_poe_thinkingLevel"] = all.poeThinkingLevel;

  // DeepSeek
  addIf("apiKey_deepseek", all.deepseekApiKey);
  addIf("model_deepseek", all.deepseekModel);

  if (Object.keys(newKeys).length) {
    await chrome.storage.local.set(newKeys);
  }
  return newKeys;
}

// ---- Provider-aware stored resolution ----

async function resolveStored(): Promise<EffectiveStored> {
  const all = (await chrome.storage.local.get(null)) as Record<string, unknown>;

  // Lazy migration
  if (!all[STORAGE_MIGRATED_V1]) {
    await migrateStorageV1(all);
    // Re-read after migration
    const fresh = (await chrome.storage.local.get(null)) as Record<string, unknown>;
    await chrome.storage.local.set({ [STORAGE_MIGRATED_V1]: true });
    return resolveFromAll(fresh);
  }
  return resolveFromAll(all);
}

function resolveFromAll(all: Record<string, unknown>): EffectiveStored {
  const providerId = (all.llmProvider as string) ?? "poe";
  const provider = getProvider(providerId) ?? getProvider("poe")!;

  // API key: stored > private-api-key.ts > undefined
  const storedKey = (all[`apiKey_${provider.id}`] as string)?.trim();
  const privateKey = PRIVATE_API_KEYS[provider.id]?.trim();
  const apiKey = storedKey || privateKey || undefined;

  // Model: stored > provider.defaultModel
  const model = ((all[`model_${provider.id}`] as string)?.trim()) || provider.defaultModel;

  // Resolve param values from storage with provider defaults
  const paramValues: Record<string, unknown> = {};
  for (const param of provider.paramDefinitions) {
    const storedVal = all[`param_${provider.id}_${param.id}`];
    paramValues[param.id] = storedVal !== undefined ? storedVal : param.defaultValue;
  }

  return {
    provider,
    apiKey,
    model,
    profile: (all.profile as string) ?? "",
    whitelist: (all.whitelist as string[]) ?? [],
    proxyEnabled: (all.proxyEnabled as boolean) ?? DEFAULT_PROXY_ENABLED,
    proxyRule: ((all.proxyRule as string)?.trim()) || DEFAULT_PROXY_RULE,
    paramValues,
  };
}

// ---- Proxy ----

async function ensureProxyFromStorage(): Promise<void> {
  const s = await resolveStored();
  if (s.proxyEnabled && s.proxyRule && s.provider.proxyHostnames.length > 0) {
    await applyProviderProxy(s.proxyRule, s.provider.proxyHostnames);
  } else {
    await clearExtensionProxy();
  }
}

// ---- Cooldown ----

async function shouldCooldownSkip(url: string): Promise<boolean> {
  const key = "cd_" + url;
  const bag = await chrome.storage.session.get(key);
  const t = bag[key] as number | undefined;
  if (t && Date.now() - t < COOLDOWN_MS) return true;
  await chrome.storage.session.set({ [key]: Date.now() });
  return false;
}

// ---- Extract ----

async function extractTab(tabId: number) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
  const [inj] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () =>
      (globalThis as unknown as { __jdExtractJDPage?: () => unknown })
        .__jdExtractJDPage?.(),
  });
  return inj.result as
    | { url: string; title: string; text: string }
    | undefined;
}

// ---- Broadcast ----

async function broadcast(msg: Record<string, unknown>): Promise<void> {
  await new Promise<void>((resolve) => {
    chrome.runtime.sendMessage(msg, () => {
      void chrome.runtime.lastError;
      resolve();
    });
  });
}

// ---- Evaluation persistence ----

async function saveEvaluationSuccess(params: {
  trigger: "manual" | "auto";
  extracted: { url: string; title: string; text: string };
  model: string;
  provider: string;
  result: AnalysisResult;
}): Promise<void> {
  const { trigger, extracted, model, provider, result } = params;
  const flat = flattenAnalysisResult(result);
  const rec: EvaluationRecord = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    trigger,
    pageUrl: extracted.url,
    pageTitle: extracted.title,
    hostname: hostnameFromUrl(extracted.url),
    companyName: result.employerName?.trim() || null,
    jobTitle:
      result.roleTitle?.trim() ||
      extracted.title?.trim().slice(0, 300) ||
      null,
    model,
    provider,
    matchScorePercent:
      typeof result.matchScorePercent === "number"
        ? result.matchScorePercent
        : null,
    recommendApply:
      typeof result.recommendApply === "boolean"
        ? result.recommendApply
        : null,
    conclusionLine: result.conclusionLine?.trim() || null,
    eastEightLikelihood: result.eastEightBaseZone?.likelihood ?? null,
    jdExcerpt: makeJdExcerpt(extracted.text),
    jdCharCount: extracted.text.length,
    resultJson: JSON.stringify(result),
    resultFlatJson: JSON.stringify(flat),
    errorMessage: null,
  };
  await addEvaluation(rec);
}

async function saveEvaluationFailure(params: {
  trigger: "manual" | "auto";
  extracted: { url: string; title: string; text: string };
  model: string;
  provider: string;
  errorMessage: string;
}): Promise<void> {
  const { trigger, extracted, model, provider, errorMessage } = params;
  const rec: EvaluationRecord = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    trigger,
    pageUrl: extracted.url,
    pageTitle: extracted.title,
    hostname: hostnameFromUrl(extracted.url),
    companyName: null,
    jobTitle: extracted.title?.trim().slice(0, 300) || null,
    model,
    provider,
    matchScorePercent: null,
    recommendApply: null,
    conclusionLine: null,
    eastEightLikelihood: null,
    jdExcerpt: makeJdExcerpt(extracted.text),
    jdCharCount: extracted.text.length,
    resultJson: null,
    resultFlatJson: null,
    errorMessage,
  };
  await addEvaluation(rec);
}

// ---- Whitelist ----

const DEFAULT_WHITELIST = [
  "www.linkedin.com",
  "linkedin.com",
  "www.zhipin.com",
  "zhipin.com",
  "www.lagou.com",
  "lagou.com",
  "www.51job.com",
  "jobs.51job.com",
  "51job.com",
  "www.zhaopin.com",
  "zhaopin.com",
  "www.nowcoder.com",
  "nowcoder.com",
];

function hostMatches(host: string, patterns: string[]): boolean {
  const h = host.toLowerCase();
  return patterns.some(
    (p) => p.toLowerCase() === h || h.endsWith("." + p.toLowerCase()),
  );
}

// ---- Main analysis flow ----

async function analyzeTab(tabId: number, reason: "manual" | "auto") {
  const s = await resolveStored();
  const tab = await chrome.tabs.get(tabId);
  const url = tab.url ?? "";
  if (!url.startsWith("http")) return;

  if (reason === "auto") {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return;
    }
    const list = s.whitelist.length ? s.whitelist : DEFAULT_WHITELIST;
    if (!hostMatches(u.hostname, list)) return;
  }

  const normalized = normalizePageUrl(url);
  const cached = await getLatestSuccessfulEvaluationByNormalizedUrl(normalized);
  if (cached?.resultJson) {
    try {
      const result = JSON.parse(cached.resultJson) as AnalysisResult;
      await broadcast({ type: "ANALYSIS_START", url, fromCache: true });
      await chrome.storage.local.set({
        lastAnalysis: {
          result,
          url: cached.pageUrl,
          at: Date.now(),
          model: cached.model,
          provider: cached.provider ?? "",
        },
      });
      await broadcast({
        type: "ANALYSIS_DONE",
        result,
        url: cached.pageUrl,
        model: cached.model,
        provider: cached.provider ?? "",
        fromCache: true,
      });
      return;
    } catch {
      /* corrupted → re-analyze */
    }
  }

  if (reason === "auto" && (await shouldCooldownSkip(url))) return;

  const apiKey = s.apiKey?.trim();
  if (!apiKey) {
    await broadcast({
      type: "ANALYSIS_ERROR",
      error: `请先在选项页填写 ${s.provider.label} API Key。`,
    });
    return;
  }

  await broadcast({ type: "ANALYSIS_START", url, providerLabel: s.provider.label });

  let extracted: { url: string; title: string; text: string } | undefined;
  try {
    await ensureProxyFromStorage();
    extracted = await extractTab(tabId);
    if (!extracted?.text || extracted.text.length < 80) {
      throw new Error("正文过短，可能需登录或页面非职位详情。");
    }
    const profileForApi =
      (s.profile && s.profile.trim()) || BUNDLED_DEFAULT_PROFILE;
    const result = await callLlmChat({
      apiKey,
      model: s.model,
      profile: profileForApi,
      url: extracted.url,
      title: extracted.title,
      jdText: extracted.text,
      provider: s.provider,
      paramValues: s.paramValues,
    });
    await saveEvaluationSuccess({
      trigger: reason,
      extracted,
      model: s.model,
      provider: s.provider.id,
      result,
    });
    await chrome.storage.local.set({
      lastAnalysis: {
        result,
        url: extracted.url,
        at: Date.now(),
        model: s.model,
        provider: s.provider.id,
      },
    });
    await broadcast({
      type: "ANALYSIS_DONE",
      result,
      url: extracted.url,
      model: s.model,
      provider: s.provider.id,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (extracted?.url) {
      void saveEvaluationFailure({
        trigger: reason,
        extracted,
        model: s.model,
        provider: s.provider.id,
        errorMessage: msg,
      }).catch(() => {});
    }
    await broadcast({ type: "ANALYSIS_ERROR", error: msg });
  }
}

// ---- Install / startup ----

const PROXY_DEFAULT_OFF_MIGRATION_KEY = "migratedProxyDefaultOff_v021";

chrome.runtime.onInstalled.addListener((d) => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(
    () => {},
  );
  void (async () => {
    try {
      if (d.reason === "install") {
        const defaults: Record<string, unknown> = {
          llmProvider: "poe",
          model_poe: getProvider("poe")?.defaultModel,
          model_deepseek: getProvider("deepseek")?.defaultModel,
          proxyEnabled: DEFAULT_PROXY_ENABLED,
          proxyRule: DEFAULT_PROXY_RULE,
          [STORAGE_MIGRATED_V1]: true,
        };
        // Write default param values for Poe
        const poe = getProvider("poe");
        if (poe) {
          for (const param of poe.paramDefinitions) {
            defaults[`param_poe_${param.id}`] = param.defaultValue;
          }
        }
        await chrome.storage.local.set(defaults);
      } else if (d.reason === "update") {
        const bag = await chrome.storage.local.get(PROXY_DEFAULT_OFF_MIGRATION_KEY);
        if (!bag[PROXY_DEFAULT_OFF_MIGRATION_KEY]) {
          await chrome.storage.local.set({
            proxyEnabled: false,
            [PROXY_DEFAULT_OFF_MIGRATION_KEY]: true,
          });
        }
      }
    } finally {
      await ensureProxyFromStorage();
    }
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void ensureProxyFromStorage();
});

chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg?.type === "REAPPLY_PROXY") {
    void ensureProxyFromStorage().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg?.type === "ANALYZE_TAB") {
    const tabId = msg.tabId as number;
    void analyzeTab(tabId, "manual").then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== "complete" || !tab.url?.startsWith("http")) return;
  void analyzeTab(tabId, "auto");
});
