import type { ProviderDefinition } from "./types.js";

/** 百川 — OpenAI 兼容 */
export const baichuanProvider: ProviderDefinition = {
  id: "baichuan",
  label: "百川",
  apiEndpoint: "https://api.baichuan-ai.com/v1/chat/completions",
  defaultModel: "baichuan4",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
