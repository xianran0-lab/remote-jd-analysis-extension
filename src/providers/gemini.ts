import type { ProviderDefinition } from "./types.js";

/** Google Gemini via OpenAI-compatible endpoint */
export const geminiProvider: ProviderDefinition = {
  id: "gemini",
  label: "Google Gemini",
  apiEndpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  defaultModel: "gemini-2.5-flash",
  proxyHostnames: ["generativelanguage.googleapis.com"],

  buildRequestBody({ model, messages, temperature }) {
    return { model, temperature, messages };
  },

  customFetchOptions(apiKey: string) {
    return {
      headers: { "x-goog-api-key": apiKey },
    };
  },

  paramDefinitions: [],
};
