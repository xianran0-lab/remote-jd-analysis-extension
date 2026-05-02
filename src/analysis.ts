import { ANALYSIS_JSON_SCHEMA_HINT, buildUserPrompt } from "./prompt.js";
import type { ProviderDefinition } from "./providers/types.js";

/** 单条金字塔支撑维度 */
export type AnalysisDimension = {
  heading: string;
  points?: string[];
  matchedPoints?: string[];
  gapPoints?: string[];
};

export type EastEightBaseZoneAssessment = {
  likelihood: "high" | "medium" | "low" | "unclear";
  headline: string;
  points?: string[];
};

export type AnalysisResult = {
  matchScorePercent?: number;
  recommendApply?: boolean;
  conclusionLine?: string;
  recommendReason?: string;
  employerName?: string;
  roleTitle?: string;
  eastEightBaseZone?: EastEightBaseZoneAssessment;
  dimensions?: AnalysisDimension[];
  companyIndustry?: string;
  roleAndCollaboration?: string;
  skillsAndGap?: string;
  salaryAssessment?: string;
  glassdoorSummary?: string;
  extra?: Record<string, unknown>;
};

export async function callLlmChat(params: {
  apiKey: string;
  model: string;
  profile: string;
  url: string;
  title: string;
  jdText: string;
  provider: ProviderDefinition;
  paramValues: Record<string, unknown>;
}): Promise<AnalysisResult> {
  const messages = [
    {
      role: "system",
      content: `你是资深职业顾问，回答用于扩展侧栏展示。${ANALYSIS_JSON_SCHEMA_HINT}`,
    },
    { role: "user", content: buildUserPrompt(params) },
  ];

  const body = params.provider.buildRequestBody({
    model: params.model,
    messages,
    temperature: 0.3,
    paramValues: params.paramValues,
  });

  const endpoint = params.provider.apiEndpoint;

  const customOpts = params.provider.customFetchOptions?.(params.apiKey);
  const customHeaders = customOpts?.headers ?? {};

  // If the provider sets its own auth header (x-api-key, x-goog-api-key), skip default Bearer
  const hasCustomAuth = "x-api-key" in customHeaders || "x-goog-api-key" in customHeaders;
  const headers: Record<string, string> = { "Content-Type": "application/json", ...customHeaders };
  if (!hasCustomAuth) {
    headers["Authorization"] = `Bearer ${params.apiKey}`;
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${params.provider.label} API ${res.status}: ${t.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  const raw = typeof content === "string" ? content : "";
  return parseAnalysisJson(raw);
}

function sliceFirstBalancedJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString) {
      if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function parseAnalysisJson(raw: string): AnalysisResult {
  let s = raw.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(s);
  if (fence) s = fence[1].trim();
  try {
    return JSON.parse(s) as AnalysisResult;
  } catch {
    const sliced = sliceFirstBalancedJsonObject(s);
    if (sliced) {
      try {
        return JSON.parse(sliced) as AnalysisResult;
      } catch {
        /* fall through */
      }
    }
    return {
      conclusionLine: "模型未返回合法 JSON。",
      recommendApply: false,
      extra: { rawModelOutput: raw },
    };
  }
}
