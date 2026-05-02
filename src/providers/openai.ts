import type { ProviderDefinition } from "./types.js";

export const openaiProvider: ProviderDefinition = {
  id: "openai",
  label: "OpenAI",
  apiEndpoint: "https://api.openai.com/v1/chat/completions",
  defaultModel: "gpt-4o",
  proxyHostnames: ["api.openai.com"],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  paramDefinitions: [],
};
