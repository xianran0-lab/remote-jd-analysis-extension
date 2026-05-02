import type { ProviderDefinition } from "./types.js";
import { poeProvider } from "./poe.js";
import { deepseekProvider } from "./deepseek.js";
import { openaiProvider } from "./openai.js";
import { anthropicProvider } from "./anthropic.js";
import { geminiProvider } from "./gemini.js";
import { qwenProvider } from "./qwen.js";
import { zhipuProvider } from "./zhipu.js";
import { moonshotProvider } from "./moonshot.js";
import { doubaoProvider } from "./doubao.js";
import { baichuanProvider } from "./baichuan.js";
import { minimaxProvider } from "./minimax.js";
import { yiProvider } from "./yi.js";
import { siliconflowProvider } from "./siliconflow.js";

export const PROVIDER_REGISTRY: ReadonlyMap<string, ProviderDefinition> = new Map([
  ["poe", poeProvider],
  ["deepseek", deepseekProvider],
  ["openai", openaiProvider],
  ["anthropic", anthropicProvider],
  ["gemini", geminiProvider],
  ["qwen", qwenProvider],
  ["zhipu", zhipuProvider],
  ["moonshot", moonshotProvider],
  ["doubao", doubaoProvider],
  ["baichuan", baichuanProvider],
  ["minimax", minimaxProvider],
  ["yi", yiProvider],
  ["siliconflow", siliconflowProvider],
]);

export function getProvider(id: string): ProviderDefinition | undefined {
  return PROVIDER_REGISTRY.get(id);
}

export function getAllProviders(): ProviderDefinition[] {
  return [...PROVIDER_REGISTRY.values()];
}
