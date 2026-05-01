/** 约束模型输出：金字塔结构 + 固定 JSON 形态 */
export const ANALYSIS_JSON_SCHEMA_HINT = `
采用「麦肯锡金字塔」：结论先行，论据在后。

你必须只输出一个 JSON 对象（不要 markdown 代码块），不要输出任何其它文字。字段如下：

{
  "matchScorePercent": 0 到 100 的整数，表示该 JD 与用户背景的匹配度,
  "recommendApply": true 或 false,
  "conclusionLine": "一句话结论（与 recommendApply 一致；例如建议申请的原因或不建议的核心原因）",
  "recommendReason": "可选：比 conclusionLine 稍展开的补充理由，仍要简洁",
  "employerName": "从 JD 提取的公司/雇主名称，无法确定则写 null 或简短「JD 未明示」",
  "roleTitle": "从 JD 提取的岗位/职位名称（可与页面标题不一致，以 JD 为准），无法确定则写 null",
  "eastEightBaseZone": {
    "likelihood": "high 或 medium 或 low 或 unclear",
    "headline": "关于「是否考虑 base 在亚洲、东八区（UTC+8，如北京/上海/新加坡等常用办公时区）城市候选人」的一句话结论",
    "points": ["从 JD 提炼的简短依据1", "依据2"]
  },
  "dimensions": [
    {
      "heading": "序号. 维度名：该维度下的结论短语",
      "points": ["支撑论据1", "支撑论据2"]
    },
    ...
  ]
}

eastEightBaseZone 专评：该岗位/雇主**是否可能认真考虑**长期 **base 在东八区（UTC+8）** 的候选人（远程或混合办公但无需搬到欧美时区）。请综合 JD 中的地点、工签/公民要求、on-site/hybrid、时区同步要求（如必须 Pacific hours）、「仅限某区域申请」等判断：
- likelihood=high：JD 明确远程友好、或未限制时区/地点、或写明可在亚太区工作等。
- likelihood=medium：有部分不利信号但仍可能协商，或信息不足但无明显硬拒。
- likelihood=low：明确要求某时区办公（如 US hours）、仅限本地/某国公民、强 on-site 且地点不在亚太、明确不写全球远程等。**额外收紧规则**：
  1) 若 JD 提到美国、欧洲、加拿大等国家才有的专属福利（如当地医保、401k、ESPP 区域限制、仅限该国居民的退休计划等），或薪资货币明显为非 USD（如 EUR、GBP、CAD、AUD 等，JD 未做全球统一折算），大概率判为 low——这些信号通常暗示岗位主要面向该国/该地区本地雇员，对东八区 base 远程候选人不友好。
  2) 若 JD 正文中出现大量非中文且非英文的语言（如俄语、德语、法语、日语、韩语、阿拉伯语等），大概率判为 low——这强烈暗示该岗位需要精通该语言才能胜任，而该语言通常不是东八区 base 候选人的默认工作语言。
  3) 若公司主要 base 在印度（如 JD 明确提到 India office、Bangalore/Hyderabad/Mumbai/Pune/NCR 等印度城市为主要办公地、薪资以 INR 计价、或雇主为印度本土企业），判为 low——该类岗位通常不面向东八区候选人开放。
- likelihood=unclear：JD 几乎未提及地点与时区，无法判断。
**硬性写作规则**：若 likelihood 为 **low** 或 **medium**，headline **必须**直白写出对东八区 base 者的不利结论（例如明确写「可能性较低」「对东八区 base 不友好」「需谨慎」等），不得只用委婉或模糊表述；points 用短句列出 JD 依据。
若 likelihood 为 **high**，headline 应点明「较可能接受东八区 base」或等价清晰表述。

dimensions 必须按顺序包含且仅包含以下 7 项（heading 里必须把结论写在冒号后，勿只写「1. 行业」）：
1. 行业：仅用 points
2. 岗位与协作：仅用 points
3. 技能与差距：必须用 matchedPoints（匹配项）与 gapPoints（不匹配/差距项）两个数组，不要用 points；两组之间在 UI 会空行分隔
4. 薪酬：仅用 points（网页有则引用；无则估算并标明「估算」）
5. 口碑与雇主评价（若无法实时查 Glassdoor，须在 points 里说明信息来源有限、可能过时）
6. 亚洲驻地风险（评估该岗位是否大概率不通过或不利好「base/身在亚洲」的候选人：如仅限某国公民、需本地工签未赞助、明确 on-site 无时差远程等；无依据则写「JD 未体现」类结论）
7. 工作时间与时区（是否要求特定时区办公、是否写 Pacific/Eastern、是否 on-call；无则写明未提及）

写作要求：
- 语言极简，避免套话；每条 bullet 尽量一行说完，用短句。
- points / matchedPoints / gapPoints 只写论据，不要重复 heading 里已写的结论长段。
- 数字与事实尽量可回溯到 JD 原文；推断须标明「推断」。
`;

const JD_PROMPT_MAX = 24000;
const PROFILE_PROMPT_MAX = 24000;

export function buildUserPrompt(params: {
  url: string;
  title: string;
  jdText: string;
  profile: string;
}): string {
  const clipped =
    params.jdText.length > JD_PROMPT_MAX
      ? params.jdText.slice(0, JD_PROMPT_MAX) + "\n…(已截断)"
      : params.jdText;
  const prof = params.profile.trim();
  const profileBlock =
    prof.length > PROFILE_PROMPT_MAX
      ? prof.slice(0, PROFILE_PROMPT_MAX) + "\n…(背景摘要已截断)"
      : prof || "（用户未填写）";
  return `页面标题: ${params.title}
页面 URL: ${params.url}

【职位正文】
${clipped}

【我的背景摘要】
${profileBlock}
`;
}
