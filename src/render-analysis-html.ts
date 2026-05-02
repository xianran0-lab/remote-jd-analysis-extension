import type {
  AnalysisDimension,
  AnalysisResult,
  EastEightBaseZoneAssessment,
} from "./analysis.js";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPoints(points: string[] | undefined): string {
  if (!points?.length) return `<p class="muted">—</p>`;
  return `<ul>${points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`;
}

function splitSkillPoints(points: string[] | undefined): {
  matched: string[];
  gap: string[];
} | null {
  if (!points?.length) return null;
  const idx = points.findIndex((p) => {
    const t = p.trim();
    return t === "---" || t === "——" || t === "GAP";
  });
  if (idx === -1) return null;
  const matched = points.slice(0, idx).map((p) => p.trim()).filter(Boolean);
  const gap = points.slice(idx + 1).map((p) => p.trim()).filter(Boolean);
  return { matched, gap };
}

function renderSkillGapBody(d: AnalysisDimension): string {
  const hasPair =
    (d.matchedPoints?.length ?? 0) > 0 || (d.gapPoints?.length ?? 0) > 0;
  if (hasPair) {
    return `
<div class="skill-block">
  <div class="skill-label">匹配</div>
  ${renderPoints(d.matchedPoints)}
</div>
<div class="skill-gap-spacer" aria-hidden="true"></div>
<div class="skill-block">
  <div class="skill-label">差距</div>
  ${renderPoints(d.gapPoints)}
</div>`;
  }
  const split = splitSkillPoints(d.points);
  if (split && (split.matched.length || split.gap.length)) {
    return `
<div class="skill-block">
  <div class="skill-label">匹配</div>
  ${renderPoints(split.matched)}
</div>
<div class="skill-gap-spacer" aria-hidden="true"></div>
<div class="skill-block">
  <div class="skill-label">差距</div>
  ${renderPoints(split.gap)}
</div>`;
  }
  return renderPoints(d.points);
}

function isSkillGapDimension(d: AnalysisDimension): boolean {
  return /技能|差距/.test(d.heading);
}

function renderDimensionBody(d: AnalysisDimension): string {
  if (isSkillGapDimension(d)) return renderSkillGapBody(d);
  return renderPoints(d.points);
}

function renderSupplementalFlat(r: AnalysisResult): string {
  const rows: [string, string | undefined][] = [
    ["行业（补充）", r.companyIndustry],
    ["岗位与协作（补充）", r.roleAndCollaboration],
    ["技能与差距（补充）", r.skillsAndGap],
    ["薪酬（补充）", r.salaryAssessment],
    ["口碑（补充）", r.glassdoorSummary],
  ];
  const parts = rows
    .filter(([, v]) => typeof v === "string" && v.trim().length > 0)
    .map(
      ([label, v]) =>
        `<section class="dim supplemental"><h2>${escapeHtml(label)}</h2>${renderPoints([v!.trim()])}</section>`,
    );
  return parts.join("");
}

function renderEastEightBaseZone(
  z: EastEightBaseZoneAssessment | undefined,
): string {
  if (!z || typeof z.headline !== "string" || !z.headline.trim()) return "";
  const likRaw = z.likelihood;
  const lik =
    likRaw === "high" ||
    likRaw === "medium" ||
    likRaw === "low" ||
    likRaw === "unclear"
      ? likRaw
      : "unclear";
  const tier =
    lik === "low" || lik === "medium"
      ? "warn"
      : lik === "high"
        ? "ok"
        : "neutral";
  const badge =
    lik === "high"
      ? "可能性：较高"
      : lik === "medium"
        ? "可能性：中等"
        : lik === "low"
          ? "可能性：较低"
          : "可能性：不明确";
  return `<section class="east-eight-base ${tier}" aria-label="东八区 base 适配">
  <h2>东八区（UTC+8）base 候选人</h2>
  <p class="east-eight-badge">${escapeHtml(badge)}</p>
  <p class="east-eight-headline">${escapeHtml(z.headline.trim())}</p>
  ${renderPoints(z.points)}
</section>`;
}

function renderRecommendReason(r: AnalysisResult): string {
  const reason = r.recommendReason?.trim();
  if (!reason) return "";
  const line = r.conclusionLine?.trim();
  if (line && reason === line) return "";
  return `<section class="dim supplemental"><h2>补充理由</h2>${renderPoints([reason])}</section>`;
}

function renderExtraRest(r: AnalysisResult): string {
  if (!r.extra || !Object.keys(r.extra).length) return "";
  const { rawModelOutput: _raw, ...rest } = r.extra;
  if (!Object.keys(rest).length) return "";
  return `<section class="dim supplemental"><h2>其它字段</h2><pre>${escapeHtml(JSON.stringify(rest, null, 2))}</pre></section>`;
}

function renderRawDebug(r: AnalysisResult): string {
  const raw = r.extra?.rawModelOutput;
  if (typeof raw !== "string" || !raw.trim()) return "";
  return `<section class="dim debug"><h2>原始模型输出（调试）</h2><pre>${escapeHtml(raw)}</pre></section>`;
}

/** 顶部公司 + 岗位，便于多标签切换时辨认当前分析 */
export function renderJobContextBanner(r: AnalysisResult): string {
  const company = r.employerName?.trim();
  const role = r.roleTitle?.trim();
  if (!company && !role) return "";
  const lines: string[] = [];
  if (company) {
    lines.push(
      `<div class="job-context-line"><span class="label">公司</span> <span class="job-context-value">${escapeHtml(company)}</span></div>`,
    );
  }
  if (role) {
    lines.push(
      `<div class="job-context-line"><span class="label">岗位</span> <span class="job-context-value">${escapeHtml(role)}</span></div>`,
    );
  }
  return `<div class="job-context-banner" role="status" aria-label="本次分析职位">${lines.join("")}</div>`;
}

function renderLegacyDimensions(r: AnalysisResult): string {
  const rows: [string, string | boolean | undefined][] = [
    ["1. 行业", r.companyIndustry],
    ["2. 岗位与协作", r.roleAndCollaboration],
    ["3. 技能与差距", r.skillsAndGap],
    ["4. 薪酬", r.salaryAssessment],
    ["5. Glassdoor（参考）", r.glassdoorSummary],
    ["6. 是否建议申请", r.recommendApply],
  ];
  let html = `<p class="muted">以下为旧版字段展示（可重新分析以使用新结构）。</p>`;
  for (const [label, v] of rows) {
    const text =
      typeof v === "boolean" ? (v ? "建议申请" : "不建议申请") : (v ?? "—");
    html += `<section class="dim"><h2>${escapeHtml(label)}</h2><ul><li>${escapeHtml(String(text))}</li></ul></section>`;
  }
  if (r.recommendReason) {
    html += `<section class="dim"><h2>理由</h2><ul><li>${escapeHtml(r.recommendReason)}</li></ul></section>`;
  }
  return html;
}

/** 与侧栏一致的分析报告 HTML（不含外层 #out） */
export function buildAnalysisReportHtml(
  r: AnalysisResult,
  modelUsed?: string,
  providerUsed?: string,
): string {
  const pct =
    typeof r.matchScorePercent === "number"
      ? Math.max(0, Math.min(100, Math.round(r.matchScorePercent)))
      : null;
  const pctTier = pct !== null ? (pct >= 70 ? "high" : pct >= 40 ? "mid" : "low") : "";
  const verdict =
    r.recommendApply === true
      ? "建议申请"
      : r.recommendApply === false
        ? "不建议申请"
        : "结论未明";
  const verdictClass =
    r.recommendApply === true ? "yes" : r.recommendApply === false ? "no" : "unknown";
  const pctBlock =
    pct !== null
      ? `<div class="match-pct ${pctTier}">${pct}%</div>`
      : `<div class="match-pct">—</div>`;

  const modelLabel = modelUsed?.trim();
  const providerLabel = providerUsed?.trim();
  const tagLine = (modelLabel || providerLabel)
    ? `<div class="provider-tag">
        ${providerLabel ? escapeHtml(providerLabel) : ""}
        ${providerLabel && modelLabel ? " · " : ""}
        ${modelLabel ? escapeHtml(modelLabel) : ""}
       </div>`
    : "";

  let html = renderJobContextBanner(r);

  html += `
<section class="pyramid-top">
  <div class="pyramid-row">
    <div>
      <div class="label">岗位匹配度</div>
      ${pctBlock}
    </div>
    <div>
      <div class="label">结论</div>
      <div class="verdict ${verdictClass}">${escapeHtml(verdict)}</div>
    </div>
  </div>
  <p class="conclusion-line">${escapeHtml(r.conclusionLine ?? "—")}</p>
  ${tagLine}
</section>`;

  html += renderEastEightBaseZone(r.eastEightBaseZone);

  if (r.dimensions?.length) {
    for (const d of r.dimensions) {
      html += `<section class="dim"><h2>${escapeHtml(d.heading)}</h2>${renderDimensionBody(d)}</section>`;
    }
    html += renderSupplementalFlat(r);
    html += renderRecommendReason(r);
    html += renderExtraRest(r);
  } else {
    html += renderLegacyDimensions(r);
    html += renderExtraRest(r);
  }

  html += renderRawDebug(r);
  return html;
}
