import type { ProviderDefinition } from "./types.js";

/** 通义千问 (阿里云 DashScope) — OpenAI 兼容 */
export const qwenProvider: ProviderDefinition = {
  id: "qwen",
  label: "通义千问 (阿里云)",
  apiEndpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
  defaultModel: "qwen-plus",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
