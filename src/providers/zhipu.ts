import type { ProviderDefinition } from "./types.js";

/** 智谱 GLM (ChatGLM) — OpenAI 兼容 */
export const zhipuProvider: ProviderDefinition = {
  id: "zhipu",
  label: "智谱 GLM",
  apiEndpoint: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  defaultModel: "glm-4-plus",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
