import type { ProviderDefinition } from "./types.js";

/** 硅基流动 — 聚合平台，OpenAI 兼容，一个 Key 通吃 DeepSeek/Qwen/GLM 等 */
export const siliconflowProvider: ProviderDefinition = {
  id: "siliconflow",
  label: "硅基流动 (聚合平台)",
  apiEndpoint: "https://api.siliconflow.cn/v1/chat/completions",
  defaultModel: "deepseek-ai/DeepSeek-V3",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
