import type { ProviderDefinition } from "./types.js";

/** 月之暗面 Kimi — 标准 OpenAI 兼容 */
export const moonshotProvider: ProviderDefinition = {
  id: "moonshot",
  label: "Moonshot Kimi",
  apiEndpoint: "https://api.moonshot.cn/v1/chat/completions",
  defaultModel: "moonshot-v1-8k",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
