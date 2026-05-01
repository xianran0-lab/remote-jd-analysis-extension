# JD Analysis（Chrome + Poe）

## 构建

```bash
npm install
npm run build
```

在 Chrome「扩展程序」中加载 **已解压的扩展程序**，选择本仓库下的 `dist/` 目录。

### 构建时注入默认个人背景（可选）

扩展无法在运行时读取本机任意路径；默认简历在 **`npm run build`** 时由 Node 读入并写入 [`src/bundled-default-profile.ts`](src/bundled-default-profile.ts)（脚本自动生成，可含隐私，**请勿把含真实简历的该文件提交到 Git**）。

1. 复制 [`profile-sources.example.json`](profile-sources.example.json) 为 **`profile-sources.local.json`**（已被 `.gitignore` 忽略）。
2. 将其中路径改为你本机的 Markdown / JSON 文件列表（UTF-8，按顺序拼接）。
3. 执行 `npm run build`。若缺少清单或文件读失败，构建会告警，且内置默认为空字符串。

运行时规则：**选项页「个人背景」若留空或仅空白**，分析与选项展示均回退到本次构建打入的 `BUNDLED_DEFAULT_PROFILE`。

## 配置

1. **API Key（二选一或同时用）**
   - 选项页保存（推荐，不写进源码）。
   - 或填在源码 [`src/private-api-key.ts`](src/private-api-key.ts) 的 `PRIVATE_POE_API_KEY` 里，然后 `npm run build`；**选项里保存的 Key 优先**。若会 push 仓库，勿提交真实 Key，可使用 `git update-index --skip-worktree src/private-api-key.ts` 降低误提交概率。
2. 打开扩展选项页，填写个人背景等（Key 可留空若已写在 `private-api-key.ts`）；留空则使用构建时默认简历（见上节）。
3. **首次安装默认**：模型 `gemini-3.1-pro`（Poe [`/v1/models`](https://api.poe.com/v1/models) 中的 `id`，对应展示名 Gemini-3.1-Pro）、**扩展内「仅 Poe 代理」默认关闭**（Poe 与网页均走 **Chrome / 系统代理**）、**Web Search** 开启、`extra_body.thinking_level=high`；若仅需让 `*.poe.com` 走本地代理而其它站点直连，再在选项里勾选代理并填写 `PROXY host:port`。GPT 系模型仍可在选项里用 `reasoning_effort` / `verbosity`（经 `extra_body` 传给 Poe；若某模型报 400 请对照 `/v1/models` 里该模型的 `parameters` 调整）。
4. 可选：自定义招聘站 hostname 白名单（每行一个）；留空则使用内置列表。

## 使用

- 侧栏顶部展示**匹配度 %**、**是否建议申请**、一句话结论，以及**本次分析使用的 Poe 模型 id**；下方为带要点列表的维度（含亚洲驻地风险、时区工时等）；旧版缓存可能仍为平面字段，重新分析即可。
- 点击工具栏图标打开侧栏，在职位页点击「分析当前标签页」。
- 白名单内站点在页面加载完成后会自动分析（同一 URL 约 5 分钟内不重复）；结果会写入侧栏，并保留最近一次结果供下次打开查看。
- **评估历史**：扩展选项页内链接打开 `history.html`，使用本机 **IndexedDB** 记录每次分析（含失败，在已抓到页面时）。支持按匹配度 **Top X 勾选**、**复制 URL**、**导出 CSV**（含拍平字段 `resultFlatJson` 列）；列表「打开」可在**新标签**查看与侧栏一致的 **`history-detail.html?id=…`** 详情（可收藏该 URL）。**同一职位 URL** 若已有成功评估记录，侧栏再次分析会**直接读本地结果**，不重复调用 Poe。

## 隐私

JD 正文与个人背景会发送至 **Poe API** 处理；请阅读 Poe 相关条款。API Key 可存在本机 `chrome.storage.local`，若使用 `private-api-key.ts` 则会打进 `dist/` 打包文件，请勿分发该目录。

若你使用 `profile-sources.local.json` 构建，`src/bundled-default-profile.ts` 会含有简历正文；**勿将其 push 到公开仓库**，可在该文件上使用 `git update-index --skip-worktree src/bundled-default-profile.ts`，或提交前恢复仓库中的空占位并仅在本地重新 `npm run build`。
