import type { ProviderDefinition } from "./types.js";
import {
  DEFAULT_REASONING_EFFORT,
  DEFAULT_THINKING_LEVEL,
  DEFAULT_VERBOSITY,
  DEFAULT_WEB_SEARCH,
} from "../defaults.js";

export const poeProvider: ProviderDefinition = {
  id: "poe",
  label: "Poe",
  apiEndpoint: "https://api.poe.com/v1/chat/completions",
  defaultModel: "gemini-3.1-pro",
  proxyHostnames: ["api.poe.com", "poe.com"],

  buildRequestBody({ model, messages, temperature, paramValues }) {
    const extra_body: Record<string, unknown> = {};
    const webSearch = paramValues.webSearch ?? DEFAULT_WEB_SEARCH;
    const reasoningEffort = paramValues.reasoningEffort ?? DEFAULT_REASONING_EFFORT;
    const verbosity = paramValues.verbosity ?? DEFAULT_VERBOSITY;
    const thinkingLevel = paramValues.thinkingLevel ?? DEFAULT_THINKING_LEVEL;

    if (/gemini-3\.1/i.test(model)) {
      if (webSearch) extra_body.web_search = true;
      extra_body.thinking_level =
        thinkingLevel === "low" || thinkingLevel === "high" ? thinkingLevel : DEFAULT_THINKING_LEVEL;
    } else {
      if (webSearch) extra_body.web_search = true;
      if (reasoningEffort) extra_body.reasoning_effort = reasoningEffort;
      if (verbosity) extra_body.verbosity = verbosity;
    }

    const body: Record<string, unknown> = { model, temperature, messages };
    if (Object.keys(extra_body).length) body.extra_body = extra_body;
    return body;
  },

  paramDefinitions: [
    {
      id: "webSearch",
      label: "Web Search",
      type: "checkbox",
      defaultValue: true,
      hint: "extra_body.web_search",
    },
    {
      id: "reasoningEffort",
      label: "Reasoning effort (GPT 系)",
      type: "select",
      defaultValue: "high",
      options: [
        { value: "minimal", label: "minimal" },
        { value: "low", label: "low" },
        { value: "medium", label: "medium" },
        { value: "high", label: "high" },
      ],
      modelFilter: "^(?!.*gemini-3\\.1)",
    },
    {
      id: "verbosity",
      label: "Verbosity (GPT 系)",
      type: "select",
      defaultValue: "low",
      options: [
        { value: "low", label: "low" },
        { value: "medium", label: "medium" },
        { value: "high", label: "high" },
      ],
      modelFilter: "^(?!.*gemini-3\\.1)",
    },
    {
      id: "thinkingLevel",
      label: "Thinking level (Gemini 3.1)",
      type: "select",
      defaultValue: "high",
      options: [
        { value: "low", label: "low" },
        { value: "high", label: "high" },
      ],
      modelFilter: "gemini-3\\.1",
    },
  ],
};
