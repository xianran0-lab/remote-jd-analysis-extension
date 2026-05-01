/** 首次使用或未保存过选项时的默认值（与 Poe API / PAC 约定一致） */

/** Poe `/v1/models` 中 id 为 `gemini-3.1-pro`（display_name: Gemini-3.1-Pro） */
export const DEFAULT_POE_MODEL = "gemini-3.1-pro";

/** PAC 中应使用 PROXY host:port，勿带 http:// 前缀 */
export const DEFAULT_PROXY_RULE = "PROXY 127.0.0.1:4780";

/** 默认关闭：由 Chrome 使用系统代理；开启后扩展会安装 PAC（仅 *.poe.com 走下方规则，其余直连）。 */
export const DEFAULT_PROXY_ENABLED = false;

export const DEFAULT_WEB_SEARCH = true;

/** Poe / GPT-5 系常用 extra 参数，放在请求体 extra_body 中 */
export const DEFAULT_REASONING_EFFORT = "high";

export const DEFAULT_VERBOSITY = "low";

/** Gemini 3.1 系：`extra_body.thinking_level`（见 /v1/models 中 gemini-3.1-pro.parameters） */
export const DEFAULT_THINKING_LEVEL = "high";

/** DeepSeek 默认模型 */
export const DEFAULT_DEEPSEEK_MODEL = "deepseek-v4-flash";
