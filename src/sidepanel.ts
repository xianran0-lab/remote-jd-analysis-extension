import type { AnalysisResult } from "./analysis.js";
import { buildAnalysisReportHtml } from "./render-analysis-html.js";

const statusEl = document.getElementById("status")!;
const outEl = document.getElementById("out")!;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function render(r: AnalysisResult, modelUsed?: string) {
  outEl.innerHTML = buildAnalysisReportHtml(r, modelUsed);
}

document.getElementById("run")!.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    statusEl.textContent = "找不到当前标签页";
    return;
  }
  statusEl.textContent = "请求分析…";
  outEl.innerHTML = "";
  chrome.runtime.sendMessage({ type: "ANALYZE_TAB", tabId: tab.id });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "ANALYSIS_START") {
    const label = typeof msg.providerLabel === "string" ? msg.providerLabel : "LLM";
    statusEl.textContent = msg.fromCache
      ? "读取本地历史…"
      : `正在抓取正文并调用 ${label}…`;
  }
  if (msg?.type === "ANALYSIS_DONE") {
    statusEl.textContent = msg.fromCache ? "完成（本地历史）" : "完成";
    render(
      msg.result as AnalysisResult,
      typeof msg.model === "string" ? msg.model : undefined,
    );
  }
  if (msg?.type === "ANALYSIS_ERROR") {
    statusEl.innerHTML = `<span class="err">${escapeHtml(String(msg.error))}</span>`;
  }
});

void chrome.storage.local.get("lastAnalysis").then((bag) => {
  const la = bag.lastAnalysis as
    | { result: AnalysisResult; url: string; at: number; model?: string }
    | undefined;
  if (la?.result) {
    statusEl.textContent = `上次分析 · ${new Date(la.at).toLocaleString()}`;
    render(la.result, la.model);
  }
});
