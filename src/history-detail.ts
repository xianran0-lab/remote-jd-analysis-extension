import type { AnalysisResult } from "./analysis.js";
import { buildAnalysisReportHtml } from "./render-analysis-html.js";
import { getEvaluationById } from "./evaluation-db.js";

const errEl = document.getElementById("err")!;
const metaEl = document.getElementById("meta")!;
const outEl = document.getElementById("out")!;
const jdWrap = document.getElementById("jdWrap") as HTMLDetailsElement;
const jdExcerptEl = document.getElementById("jdExcerpt")!;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, "&#39;");
}

function showError(msg: string) {
  errEl.style.display = "block";
  errEl.textContent = msg;
}

async function main() {
  const id = new URLSearchParams(location.search).get("id")?.trim();
  if (!id) {
    showError("缺少参数 id。请从评估历史列表点击「详情」打开。");
    return;
  }

  const rec = await getEvaluationById(id);
  if (!rec) {
    showError(`未找到记录 id=${id}。可能已清除数据或 id 无效。`);
    return;
  }

  document.title = `${rec.companyName ?? rec.jobTitle ?? "评估"} · 详情`;

  metaEl.style.display = "block";
  metaEl.innerHTML = `
    <div><strong>时间</strong>：${escapeHtml(new Date(rec.createdAt).toLocaleString())}</div>
    <div><strong>触发</strong>：${escapeHtml(rec.trigger === "manual" ? "手动" : "自动")}</div>
    <div><strong>公司</strong>：${escapeHtml(rec.companyName ?? "—")}</div>
    <div><strong>岗位</strong>：${escapeHtml(rec.jobTitle ?? "—")}</div>
    <div><strong>Provider</strong>：${escapeHtml(rec.provider || "—")}</div>
    <div><strong>模型</strong>：${escapeHtml(rec.model)}</div>
    <div><strong>职位页</strong>：<a href="${escapeAttr(rec.pageUrl)}" target="_blank" rel="noreferrer">${escapeHtml(rec.pageUrl)}</a></div>
    <div class="muted">JD 原始长度：${rec.jdCharCount} 字符</div>
  `;

  if (rec.jdExcerpt?.trim()) {
    jdWrap.style.display = "block";
    jdExcerptEl.textContent = rec.jdExcerpt;
  }

  if (rec.errorMessage) {
    showError(`分析失败：${rec.errorMessage}`);
  }

  if (rec.resultJson) {
    try {
      const result = JSON.parse(rec.resultJson) as AnalysisResult;
      outEl.innerHTML = buildAnalysisReportHtml(result, rec.model, rec.provider);
    } catch {
      outEl.innerHTML =
        "<p class=\"muted\">无法解析已保存的分析结果 JSON。</p>";
    }
  } else if (!rec.errorMessage) {
    outEl.innerHTML = "<p class=\"muted\">本条无分析结果。</p>";
  }
}

void main();
