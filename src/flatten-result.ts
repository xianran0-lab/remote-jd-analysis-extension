import type { AnalysisDimension, AnalysisResult } from "./analysis.js";

export type FlatResult = Record<string, string | number | boolean | null>;

function joinPipe(pts: string[] | undefined): string | null {
  if (!pts?.length) return null;
  const s = pts.map((p) => p.trim()).filter(Boolean).join(" | ");
  return s || null;
}

function dimensionBlock(d: AnalysisDimension | undefined): string | null {
  if (!d) return null;
  const lines: string[] = [];
  if (d.heading?.trim()) lines.push(d.heading.trim());
  if (d.points?.length) {
    for (const p of d.points) {
      const t = p.trim();
      if (t) lines.push("- " + t);
    }
  }
  return lines.length ? lines.join("\n") : null;
}

export function flattenAnalysisResult(r: AnalysisResult): FlatResult {
  const out: FlatResult = {
    matchScorePercent:
      typeof r.matchScorePercent === "number" ? r.matchScorePercent : null,
    recommendApply:
      typeof r.recommendApply === "boolean" ? r.recommendApply : null,
    conclusionLine: r.conclusionLine?.trim() || null,
    recommendReason: r.recommendReason?.trim() || null,
    employerName: r.employerName?.trim() || null,
    roleTitle: r.roleTitle?.trim() || null,
    eastEight_likelihood: r.eastEightBaseZone?.likelihood ?? null,
    eastEight_headline: r.eastEightBaseZone?.headline?.trim() || null,
    eastEight_points: joinPipe(r.eastEightBaseZone?.points),
    dim_01_industry: null,
    dim_02_role: null,
    dim_03_skills_matched: null,
    dim_03_skills_gap: null,
    dim_04_salary: null,
    dim_05_reputation: null,
    dim_06_asia_risk: null,
    dim_07_timezone: null,
  };

  const dims = r.dimensions ?? [];
  if (dims.length >= 1) out.dim_01_industry = dimensionBlock(dims[0]);
  if (dims.length >= 2) out.dim_02_role = dimensionBlock(dims[1]);
  if (dims.length >= 3) {
    const d = dims[2];
    const m = joinPipe(d.matchedPoints);
    const g = joinPipe(d.gapPoints);
    if (m || g) {
      out.dim_03_skills_matched = m;
      out.dim_03_skills_gap = g;
    } else {
      out.dim_03_skills_matched = dimensionBlock(d);
    }
  }
  if (dims.length >= 4) out.dim_04_salary = dimensionBlock(dims[3]);
  if (dims.length >= 5) out.dim_05_reputation = dimensionBlock(dims[4]);
  if (dims.length >= 6) out.dim_06_asia_risk = dimensionBlock(dims[5]);
  if (dims.length >= 7) out.dim_07_timezone = dimensionBlock(dims[6]);

  if (!dims.length) {
    if (r.companyIndustry?.trim())
      out.dim_01_industry = r.companyIndustry.trim();
    if (r.roleAndCollaboration?.trim())
      out.dim_02_role = r.roleAndCollaboration.trim();
    if (r.skillsAndGap?.trim())
      out.dim_03_skills_matched = r.skillsAndGap.trim();
    if (r.salaryAssessment?.trim())
      out.dim_04_salary = r.salaryAssessment.trim();
    if (r.glassdoorSummary?.trim())
      out.dim_05_reputation = r.glassdoorSummary.trim();
  }

  return out;
}
