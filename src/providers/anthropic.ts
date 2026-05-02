import type { ProviderDefinition } from "./types.js";

/**
 * Anthropic Messages API — 不走 OpenAI 兼容格式。
 * 请求体用 {model, system, messages, max_tokens}；
 * 响应 normalization 在 callLlmChat 里统一处理。
 */
export const anthropicProvider: ProviderDefinition = {
  id: "anthropic",
  label: "Anthropic",
  apiEndpoint: "https://api.anthropic.com/v1/messages",
  defaultModel: "claude-sonnet-4-20250514",
  proxyHostnames: ["api.anthropic.com"],

  buildRequestBody({ model, messages, paramValues }) {
    const systemMsg = messages.find((m) => m.role === "system");
    const userMsgs = messages.filter((m) => m.role !== "system");
    const body: Record<string, unknown> = {
      model,
      max_tokens: 8192,
      messages: userMsgs.map((m) => ({ role: "user", content: m.content })),
    };
    if (systemMsg) body.system = systemMsg.content;
    const thinkingBudget = paramValues.thinkingBudget as number | undefined;
    if (thinkingBudget && thinkingBudget > 0) {
      body.thinking = { type: "enabled", budget_tokens: thinkingBudget };
    }
    // Anthropic requires at least one user message
    if ((body.messages as Array<unknown>).length === 0) {
      (body.messages as Array<unknown>).push({ role: "user", content: "." });
    }
    return body;
  },

  customFetchOptions(apiKey: string) {
    return {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
    };
  },

  paramDefinitions: [
    {
      id: "thinkingBudget",
      label: "Extended thinking budget (tokens, 0=off)",
      type: "text",
      defaultValue: 0,
      hint: "e.g. 4096。设为 0 则不启用 extended thinking",
    },
  ],
};
