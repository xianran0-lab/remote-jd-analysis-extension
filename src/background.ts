import { callPoeChat, type AnalysisResult, type LlmProvider } from "./analysis.js";
import {
  addEvaluation,
  getLatestSuccessfulEvaluationByNormalizedUrl,
  type EvaluationRecord,
} from "./evaluation-db.js";
import { normalizePageUrl } from "./evaluation-page-url.js";
import { flattenAnalysisResult } from "./flatten-result.js";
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
import { applyPoeProxy, clearExtensionProxy } from "./proxy.js";

const COOLDOWN_MS = 5 * 60 * 1000;
const JD_EXCERPT_MAX = 8000;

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

async function saveEvaluationSuccess(params: {
  trigger: "manual" | "auto";
  extracted: { url: string; title: string; text: string };
  model: string;
  result: AnalysisResult;
}): Promise<void> {
  const { trigger, extracted, model, result } = params;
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
  errorMessage: string;
}): Promise<void> {
  const { trigger, extracted, model, errorMessage } = params;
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

type Stored = {
  whitelist?: string[];
  llmProvider?: LlmProvider;
  poeApiKey?: string;
  poeModel?: string;
  deepseekApiKey?: string;
  deepseekModel?: string;
  profile?: string;
  proxyEnabled?: boolean;
  proxyRule?: string;
  poeWebSearch?: boolean;
  poeReasoningEffort?: string;
  poeVerbosity?: string;
  poeThinkingLevel?: string;
};

/** 解析后的 Poe / 代理相关字段必有默认值 */
type EffectiveStored = Stored & {
  llmProvider: LlmProvider;
  apiKey: string | undefined;
  model: string;
  proxyEnabled: boolean;
  proxyRule: string;
  poeWebSearch: boolean;
  poeReasoningEffort: string;
  poeVerbosity: string;
  poeThinkingLevel: string;
};

function resolveStored(s: Stored): EffectiveStored {
  const provider = s.llmProvider ?? "poe";
  let apiKey: string | undefined;
  let model: string;

  if (provider === "deepseek") {
    apiKey =
      (s.deepseekApiKey && s.deepseekApiKey.trim()) ||
      PRIVATE_DEEPSEEK_API_KEY.trim() ||
      undefined;
    model = (s.deepseekModel && s.deepseekModel.trim()) || DEFAULT_DEEPSEEK_MODEL;
  } else {
    apiKey =
      (s.poeApiKey && s.poeApiKey.trim()) ||
      PRIVATE_POE_API_KEY.trim() ||
      undefined;
    model = (s.poeModel && s.poeModel.trim()) || DEFAULT_POE_MODEL;
  }

  return {
    ...s,
    llmProvider: provider,
    apiKey,
    model,
    proxyEnabled: s.proxyEnabled ?? DEFAULT_PROXY_ENABLED,
    proxyRule: (s.proxyRule && s.proxyRule.trim()) || DEFAULT_PROXY_RULE,
    poeWebSearch: s.poeWebSearch ?? DEFAULT_WEB_SEARCH,
    poeReasoningEffort:
      (s.poeReasoningEffort && s.poeReasoningEffort.trim()) ||
      DEFAULT_REASONING_EFFORT,
    poeVerbosity:
      (s.poeVerbosity && s.poeVerbosity.trim()) || DEFAULT_VERBOSITY,
    poeThinkingLevel:
      (s.poeThinkingLevel && s.poeThinkingLevel.trim()) ||
      DEFAULT_THINKING_LEVEL,
  };
}

function hostMatches(host: string, patterns: string[]): boolean {
  const h = host.toLowerCase();
  return patterns.some(
    (p) => p.toLowerCase() === h || h.endsWith("." + p.toLowerCase()),
  );
}

async function loadStored(): Promise<Stored> {
  return chrome.storage.local.get([
    "whitelist",
    "llmProvider",
    "poeApiKey",
    "poeModel",
    "deepseekApiKey",
    "deepseekModel",
    "profile",
    "proxyEnabled",
    "proxyRule",
    "poeWebSearch",
    "poeReasoningEffort",
    "poeVerbosity",
    "poeThinkingLevel",
  ]) as Promise<Stored>;
}

async function ensureProxyFromStorage(): Promise<void> {
  const s = resolveStored(await loadStored());
  if (s.llmProvider === "poe" && s.proxyEnabled && s.proxyRule) {
    await applyPoeProxy(s.proxyRule);
  } else {
    await clearExtensionProxy();
  }
}

async function shouldCooldownSkip(url: string): Promise<boolean> {
  const key = "cd_" + url;
  const bag = await chrome.storage.session.get(key);
  const t = bag[key] as number | undefined;
  if (t && Date.now() - t < COOLDOWN_MS) return true;
  await chrome.storage.session.set({ [key]: Date.now() });
  return false;
}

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

async function broadcast(
  msg: Record<string, unknown>,
): Promise<void> {
  await new Promise<void>((resolve) => {
    chrome.runtime.sendMessage(msg, () => {
      void chrome.runtime.lastError;
      resolve();
    });
  });
}

async function analyzeTab(tabId: number, reason: "manual" | "auto") {
  const s = resolveStored(await loadStored());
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
    const list = s.whitelist?.length ? s.whitelist : DEFAULT_WHITELIST;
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
        },
      });
      await broadcast({
        type: "ANALYSIS_DONE",
        result,
        url: cached.pageUrl,
        model: cached.model,
        fromCache: true,
      });
      return;
    } catch {
      /* resultJson 损坏则走 LLM */
    }
  }

  if (reason === "auto" && (await shouldCooldownSkip(url))) return;

  const apiKey = s.apiKey?.trim();
  if (!apiKey) {
    const providerLabel = s.llmProvider === "deepseek" ? "DeepSeek" : "Poe";
    await broadcast({
      type: "ANALYSIS_ERROR",
      error: `请先在选项页填写 ${providerLabel} API Key。`,
    });
    return;
  }

  await broadcast({ type: "ANALYSIS_START", url, providerLabel: s.llmProvider === "deepseek" ? "DeepSeek" : "Poe" });

  let extracted: { url: string; title: string; text: string } | undefined;
  try {
    await ensureProxyFromStorage();
    extracted = await extractTab(tabId);
    if (!extracted?.text || extracted.text.length < 80) {
      throw new Error("正文过短，可能需登录或页面非职位详情。");
    }
    const profileForApi =
      (s.profile && s.profile.trim()) || BUNDLED_DEFAULT_PROFILE;
    const result = await callPoeChat({
      apiKey,
      model: s.model,
      profile: profileForApi,
      url: extracted.url,
      title: extracted.title,
      jdText: extracted.text,
      provider: s.llmProvider,
      webSearch: s.poeWebSearch,
      reasoningEffort: s.poeReasoningEffort,
      verbosity: s.poeVerbosity,
      thinkingLevel: s.poeThinkingLevel,
    });
    await saveEvaluationSuccess({
      trigger: reason,
      extracted,
      model: s.model,
      result,
    });
    await chrome.storage.local.set({
      lastAnalysis: {
        result,
        url: extracted.url,
        at: Date.now(),
        model: s.model,
      },
    });
    await broadcast({
      type: "ANALYSIS_DONE",
      result,
      url: extracted.url,
      model: s.model,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (extracted?.url) {
      void saveEvaluationFailure({
        trigger: reason,
        extracted,
        model: s.model,
        errorMessage: msg,
      }).catch(() => {});
    }
    await broadcast({ type: "ANALYSIS_ERROR", error: msg });
  }
}

const PROXY_DEFAULT_OFF_MIGRATION_KEY = "migratedProxyDefaultOff_v021";

chrome.runtime.onInstalled.addListener((d) => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(
    () => {},
  );
  void (async () => {
    try {
      if (d.reason === "install") {
        await chrome.storage.local.set({
          llmProvider: "poe",
          poeModel: DEFAULT_POE_MODEL,
          deepseekModel: DEFAULT_DEEPSEEK_MODEL,
          proxyEnabled: DEFAULT_PROXY_ENABLED,
          proxyRule: DEFAULT_PROXY_RULE,
          poeWebSearch: DEFAULT_WEB_SEARCH,
          poeReasoningEffort: DEFAULT_REASONING_EFFORT,
          poeVerbosity: DEFAULT_VERBOSITY,
          poeThinkingLevel: DEFAULT_THINKING_LEVEL,
        });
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
