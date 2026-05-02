import type { AnalysisResult } from "./analysis.js";
import { buildAnalysisReportHtml } from "./render-analysis-html.js";

const statusEl = document.getElementById("status")!;
const outEl = document.getElementById("out")!;

function render(r: AnalysisResult, modelUsed?: string, providerUsed?: string) {
  outEl.innerHTML = buildAnalysisReportHtml(r, modelUsed, providerUsed);
}

document.getElementById("run")!.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    statusEl.textContent = "找不到当前标签页";
    statusEl.className = "status-text err";
    return;
  }
  statusEl.textContent = "请求分析…";
  statusEl.className = "status-text";
  outEl.innerHTML = "";
  chrome.runtime.sendMessage({ type: "ANALYZE_TAB", tabId: tab.id });
});

document.getElementById("btnSettings")!.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "ANALYSIS_START") {
    const label = typeof msg.providerLabel === "string" ? msg.providerLabel : "LLM";
    statusEl.textContent = msg.fromCache ? "读取本地历史…" : `正在抓取正文并调用 ${label}…`;
    statusEl.className = "status-text";
  }
  if (msg?.type === "ANALYSIS_DONE") {
    statusEl.textContent = msg.fromCache ? "完成（本地历史）" : "完成";
    statusEl.className = "status-text";
    render(
      msg.result as AnalysisResult,
      typeof msg.model === "string" ? msg.model : undefined,
      typeof msg.provider === "string" ? msg.provider : undefined,
    );
  }
  if (msg?.type === "ANALYSIS_ERROR") {
    statusEl.textContent = String(msg.error);
    statusEl.className = "status-text err";
  }
});

void chrome.storage.local.get("lastAnalysis").then((bag) => {
  const la = bag.lastAnalysis as
    | { result: AnalysisResult; url: string; at: number; model?: string; provider?: string }
    | undefined;
  if (la?.result) {
    statusEl.textContent = `上次分析 · ${new Date(la.at).toLocaleString()}`;
    statusEl.className = "status-text";
    render(la.result, la.model, la.provider);
  }
});
