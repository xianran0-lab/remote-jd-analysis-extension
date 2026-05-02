# JD Analysis — Chrome 扩展

AI 驱动的职位分析工具。在 Chrome 侧栏中即时评估岗位与个人背景的匹配度。

**支持 14 个 AI Provider**：DeepSeek、通义千问、智谱 GLM、Kimi、豆包、百川、MiniMax、零一万物、硅基流动、OpenAI、Anthropic、Google Gemini、Poe…

👉 [Landing Page](https://github.com/xianran0-lab/remote-jd-analysis-extension/tree/main/landing)

## 快速开始

```bash
npm install
npm run build
```

在 Chrome `chrome://extensions` 中开启「开发者模式」，点击「加载已解压的扩展程序」，选择 `dist/` 目录。

## 配置

1. 打开扩展选项页（右键扩展图标 → 选项）

2. 选择 LLM Provider，填入 API Key

3. （可选）填写「个人背景」——简历摘要、技能栈等。留空则使用构建时注入的默认简历

4. （可选）配置站点白名单和代理

5. 点击「保存」

## 使用

- 打开任意招聘页面（LinkedIn、Boss 直聘、拉勾、51job 等），点击扩展图标打开侧栏
- 点击「分析当前页」，AI 将评估匹配度并生成结构化报告
- 分析结果包含：匹配度 %、建议申请与否、东八区基地适配评估、7 个维度要点
- 评估历史自动保存在本机 IndexedDB，可导出 CSV

### 自动分析

白名单内的站点（默认含 LinkedIn、Boss 直聘、拉勾等）在页面加载完成后会自动触发分析，同一 URL 约 5 分钟内不重复。

### 支持的 Provider

| ID | 名称 | 默认模型 |
|---|---|---|
| poe | Poe | gemini-3.1-pro |
| openai | OpenAI | gpt-4o |
| anthropic | Anthropic | claude-sonnet-4-20250514 |
| gemini | Google Gemini | gemini-2.5-flash |
| deepseek | DeepSeek | deepseek-v4-flash |
| qwen | 通义千问 (阿里) | qwen-plus |
| zhipu | 智谱 GLM | glm-4-plus |
| moonshot | Kimi | moonshot-v1-8k |
| doubao | 豆包 (字节) | doubao-1.5-pro-32k |
| baichuan | 百川 | baichuan4 |
| minimax | MiniMax | minimax-m2.7 |
| yi | 零一万物 | yi-large |
| siliconflow | 硅基流动 (聚合) | deepseek-ai/DeepSeek-V3 |

Provider 通过 `src/providers/` 目录下的适配器实现，可轻松扩展。详见 `src/providers/types.ts`。

## 构建时注入默认简历（可选）

1. 复制 `profile-sources.example.json` 为 `profile-sources.local.json`
2. 填入你的 Markdown / JSON 文件路径列表
3. 执行 `npm run build`，简历内容将嵌入 `src/bundled-default-profile.ts`

**注意**：`profile-sources.local.json` 和 `src/bundled-default-profile.ts` 已被 `.gitignore` 忽略，请勿提交含真实简历的文件。

## 隐私

- JD 正文与个人背景仅发送给你选择的 LLM Provider API
- API Key 保存在 `chrome.storage.local` 中，不离开浏览器
- 所有评估历史仅存于本机 IndexedDB
- 无遥测、无第三方分析、无服务器中转

## 技术栈

- TypeScript + esbuild
- Chrome Extension Manifest V3
- Mozilla Readability（页面正文提取）
- 纯内联 CSS，无外部依赖

## License

MIT
