import type { ProviderDefinition } from "./types.js";

/** MiniMax 稀宇科技 — OpenAI 兼容 */
export const minimaxProvider: ProviderDefinition = {
  id: "minimax",
  label: "MiniMax",
  apiEndpoint: "https://api.minimax.chat/v1/text/chatcompletion_v2",
  defaultModel: "minimax-m2.7",
  proxyHostnames: [],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
