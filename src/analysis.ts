import { ANALYSIS_JSON_SCHEMA_HINT, buildUserPrompt } from "./prompt.js";
import {
  DEFAULT_REASONING_EFFORT,
  DEFAULT_THINKING_LEVEL,
  DEFAULT_VERBOSITY,
  DEFAULT_WEB_SEARCH,
} from "./defaults.js";

export type LlmProvider = "poe" | "deepseek";

/** 单条金字塔支撑维度：标题内嵌结论，下挂要点 */
export type AnalysisDimension = {
  heading: string;
  /** 多数维度使用 */
  points?: string[];
  /** 仅「技能与差距」：与用户背景匹配的要点 */
  matchedPoints?: string[];
  /** 仅「技能与差距」：不匹配或需补齐的要点 */
  gapPoints?: string[];
};

/** 东八区（UTC+8）base 候选人是否可能被该岗位考虑 */
export type EastEightBaseZoneAssessment = {
  likelihood: "high" | "medium" | "low" | "unclear";
  headline: string;
  points?: string[];
};

export type AnalysisResult = {
  matchScorePercent?: number;
  recommendApply?: boolean;
  /** 金字塔顶：一句话，与 recommendApply 一致 */
  conclusionLine?: string;
  /** 可选：比 conclusionLine 略展开的补充理由 */
  recommendReason?: string;
  /** 从 JD 抽取的公司名称（写入历史/拍平） */
  employerName?: string;
  /** 从 JD 抽取的岗位名称（写入历史/拍平） */
  roleTitle?: string;
  /** 东八区 base / 驻地适配（独立区块，与 dimensions 并列） */
  eastEightBaseZone?: EastEightBaseZoneAssessment;
  dimensions?: AnalysisDimension[];

  /** 旧版平面字段（兼容历史缓存/旧模型输出） */
  companyIndustry?: string;
  roleAndCollaboration?: string;
  skillsAndGap?: string;
  salaryAssessment?: string;
  glassdoorSummary?: string;
  extra?: Record<string, unknown>;
};

export type PoeChatOptions = {
  webSearch?: boolean;
  reasoningEffort?: string;
  verbosity?: string;
  /** Gemini 3.1：`extra_body.thinking_level`，与 `reasoning_effort` 二选一路径 */
  thinkingLevel?: string;
};

/** Poe `/v1/models` 里 gemini-3.1-pro 使用 `thinking_level`，不用 reasoning_effort/verbosity */
function modelUsesThinkingLevel(model: string): boolean {
  const m = model.trim().toLowerCase().replace(/_/g, "-");
  return m.includes("gemini-3.1");
}

/** Poe / DeepSeek OpenAI 兼容接口：自定义参数放在 extra_body */
function buildRequestBody(params: {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature: number;
  provider: LlmProvider;
  poe: PoeChatOptions;
}): Record<string, unknown> {
  const extra_body: Record<string, unknown> = {};

  if (params.provider === "deepseek") {
    extra_body.thinking = { type: "enabled" };
    const effort = params.poe.reasoningEffort ?? DEFAULT_REASONING_EFFORT;
    if (effort) extra_body.reasoning_effort = effort;
  } else {
    const webSearch = params.poe.webSearch ?? DEFAULT_WEB_SEARCH;
    const reasoningEffort =
      params.poe.reasoningEffort ?? DEFAULT_REASONING_EFFORT;
    const verbosity = params.poe.verbosity ?? DEFAULT_VERBOSITY;
    const thinkingLevel =
      params.poe.thinkingLevel ?? DEFAULT_THINKING_LEVEL;

    if (modelUsesThinkingLevel(params.model)) {
      if (webSearch) extra_body.web_search = true;
      extra_body.thinking_level =
        thinkingLevel === "low" || thinkingLevel === "high"
          ? thinkingLevel
          : DEFAULT_THINKING_LEVEL;
    } else {
      if (webSearch) extra_body.web_search = true;
      if (reasoningEffort) extra_body.reasoning_effort = reasoningEffort;
      if (verbosity) extra_body.verbosity = verbosity;
    }
  }

  const body: Record<string, unknown> = {
    model: params.model,
    temperature: params.temperature,
    messages: params.messages,
  };
  if (Object.keys(extra_body).length) {
    body.extra_body = extra_body;
  }
  return body;
}

export async function callPoeChat(
  params: {
    apiKey: string;
    model: string;
    profile: string;
    url: string;
    title: string;
    jdText: string;
    provider: LlmProvider;
  } & PoeChatOptions,
): Promise<AnalysisResult> {
  const messages = [
    {
      role: "system",
      content: `你是资深职业顾问，回答用于扩展侧栏展示。${ANALYSIS_JSON_SCHEMA_HINT}`,
    },
    { role: "user", content: buildUserPrompt(params) },
  ];

  const body = buildRequestBody({
    model: params.model,
    messages,
    temperature: 0.3,
    provider: params.provider,
    poe: {
      webSearch: params.webSearch,
      reasoningEffort: params.reasoningEffort,
      verbosity: params.verbosity,
      thinkingLevel: params.thinkingLevel,
    },
  });

  const endpoint =
    params.provider === "poe"
      ? "https://api.poe.com/v1/chat/completions"
      : "https://api.deepseek.com/chat/completions";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text();
    const label = params.provider === "poe" ? "Poe" : "DeepSeek";
    throw new Error(`${label} API ${res.status}: ${t.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  const raw = typeof content === "string" ? content : "";
  // #region agent log
  fetch("http://127.0.0.1:7327/ingest/b9ffcaa8-9ba0-4938-9677-28bbb1223439", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "5c89f7",
    },
    body: JSON.stringify({
      sessionId: "5c89f7",
      runId: "pre-fix",
      hypothesisId: "C",
      location: "analysis.ts:callPoeChat:afterJson",
      message: "Poe choices[0].message.content shape",
      data: {
        choicesLen: data.choices?.length ?? 0,
        contentType:
          content === null || content === undefined ? "nullish" : typeof content,
        isArray: Array.isArray(content),
        strLen: raw.length,
        strHead: raw.slice(0, 160),
        strTail: raw.slice(-160),
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
  return parseAnalysisJson(raw);
}

/** 从首个 `{` 起截取花括号平衡的片段（忽略字符串内的括号），用于剥离尾部 Related searches 等杂质 */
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
  const fenceHit = Boolean(fence);
  // #region agent log
  fetch("http://127.0.0.1:7327/ingest/b9ffcaa8-9ba0-4938-9677-28bbb1223439", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "5c89f7",
    },
    body: JSON.stringify({
      sessionId: "5c89f7",
      runId: "pre-fix",
      hypothesisId: "A",
      location: "analysis.ts:parseAnalysisJson:preParse",
      message: "Before JSON.parse",
      data: {
        fenceHit,
        sLen: s.length,
        firstBrace: s.indexOf("{"),
        lastBrace: s.lastIndexOf("}"),
        head: s.slice(0, 200),
        tail: s.slice(-200),
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
  if (fence) s = fence[1].trim();
  try {
    return JSON.parse(s) as AnalysisResult;
  } catch (e) {
    const sliced = sliceFirstBalancedJsonObject(s);
    if (sliced) {
      try {
        const parsed = JSON.parse(sliced) as AnalysisResult;
        // #region agent log
        fetch("http://127.0.0.1:7327/ingest/b9ffcaa8-9ba0-4938-9677-28bbb1223439", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "5c89f7",
          },
          body: JSON.stringify({
            sessionId: "5c89f7",
            runId: "post-fix",
            hypothesisId: "B",
            location: "analysis.ts:parseAnalysisJson:balancedSliceOk",
            message: "JSON.parse ok after balanced-object slice (trailing junk stripped)",
            data: {
              firstParseErr: e instanceof Error ? e.message : String(e),
              slicedLen: sliced.length,
              droppedTailChars: s.length - sliced.length,
            },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion
        return parsed;
      } catch {
        /* fall through to error path */
      }
    }
    // #region agent log
    fetch("http://127.0.0.1:7327/ingest/b9ffcaa8-9ba0-4938-9677-28bbb1223439", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "5c89f7",
      },
      body: JSON.stringify({
        sessionId: "5c89f7",
        runId: "pre-fix",
        hypothesisId: "B",
        location: "analysis.ts:parseAnalysisJson:catch",
        message: "JSON.parse failed",
        data: {
          err: e instanceof Error ? e.message : String(e),
          afterFenceLen: s.length,
          firstBrace: s.indexOf("{"),
          lastBrace: s.lastIndexOf("}"),
          head: s.slice(0, 240),
          tail: s.slice(-240),
          hadBalancedSlice: Boolean(sliced),
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
    return {
      conclusionLine: "模型未返回合法 JSON。",
      recommendApply: false,
      extra: { rawModelOutput: raw },
    };
  }
}
