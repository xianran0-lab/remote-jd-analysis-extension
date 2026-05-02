import type { ProviderDefinition } from "./types.js";

/** 零一万物 Yi — 标准 OpenAI 兼容 */
export const yiProvider: ProviderDefinition = {
  id: "yi",
  label: "零一万物 Yi",
  apiEndpoint: "https://api.lingyiwanwu.com/v1/chat/completions",
  defaultModel: "yi-large",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
