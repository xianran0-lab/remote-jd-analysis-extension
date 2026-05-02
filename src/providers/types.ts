/** UI form field definition rendered dynamically on the options page */
export interface ProviderParamDef {
  id: string;
  label: string;
  type: "select" | "checkbox" | "text" | "password";
  defaultValue: unknown;
  options?: Array<{ value: string; label: string }>;
  hint?: string;
  /** Regex tested against model name; param only shown when it matches */
  modelFilter?: string;
}

export interface ProviderDefinition {
  id: string;
  label: string;
  apiEndpoint: string;
  defaultModel: string;
  proxyHostnames: string[];
  buildRequestBody(params: {
    model: string;
    messages: Array<{ role: string; content: string }>;
    temperature: number;
    paramValues: Record<string, unknown>;
  }): Record<string, unknown>;
  /** Return extra fetch() init fields beyond Authorization + Content-Type.
   *  If headers include "Authorization" or "x-api-key", the default Bearer is skipped. */
  customFetchOptions?(apiKey: string): { headers?: Record<string, string> };
  paramDefinitions: ProviderParamDef[];
}
