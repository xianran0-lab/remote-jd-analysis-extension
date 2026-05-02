import type { ProviderDefinition } from "./types.js";
import { DEFAULT_REASONING_EFFORT } from "../defaults.js";

export const deepseekProvider: ProviderDefinition = {
  id: "deepseek",
  label: "DeepSeek",
  apiEndpoint: "https://api.deepseek.com/chat/completions",
  defaultModel: "deepseek-v4-flash",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature, paramValues }) {
    const extra_body: Record<string, unknown> = { thinking: { type: "enabled" } };
    const effort = (paramValues.reasoningEffort as string) ?? DEFAULT_REASONING_EFFORT;
    if (effort) extra_body.reasoning_effort = effort;
    const body: Record<string, unknown> = { model, temperature, messages };
    if (Object.keys(extra_body).length) body.extra_body = extra_body;
    return body;
  },

  paramDefinitions: [
    {
      id: "reasoningEffort",
      label: "Reasoning effort",
      type: "select",
      defaultValue: "high",
      options: [
        { value: "minimal", label: "minimal" },
        { value: "low", label: "low" },
        { value: "medium", label: "medium" },
        { value: "high", label: "high" },
      ],
    },
  ],
};
