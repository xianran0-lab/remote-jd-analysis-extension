import type { ProviderDefinition } from "./types.js";

/** 豆包 (字节跳动/火山引擎) — OpenAI 兼容 */
export const doubaoProvider: ProviderDefinition = {
  id: "doubao",
  label: "豆包 (字节跳动)",
  apiEndpoint: "https://ark.cn-beijing.volces.com/api/v3/chat/completions",
  defaultModel: "doubao-1.5-pro-32k",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
