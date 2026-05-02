/**
 * 本地开发用：将 API Key 填在下方对应 provider 的值里，重新 build / 加载扩展后即可默认使用。
 *
 * 优先级：选项页里保存的 Key > 本文件中的 Key。
 *
 * 安全：若仓库会 push 到远端，请勿提交真实 Key。可对本文件执行：
 *   git update-index --skip-worktree src/private-api-key.ts
 */
export const PRIVATE_API_KEYS: Record<string, string> = {
  poe: "",
  deepseek: "",
  openai: "",
  anthropic: "",
  gemini: "",
  qwen: "",
  zhipu: "",
  moonshot: "",
  doubao: "",
  baichuan: "",
  minimax: "",
  yi: "",
  siliconflow: "",
};
