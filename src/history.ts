import type { EvaluationRecord } from "./evaluation-db.js";
import {
  deleteEvaluationsByIds,
  getAllEvaluations,
} from "./evaluation-db.js";
import { normalizePageUrl } from "./evaluation-page-url.js";

const tbody = document.getElementById("tbody")!;
const statusEl = document.getElementById("status")!;
const filterRecommend = document.getElementById(
  "filterRecommend",
) as HTMLInputElement;
const topXInput = document.getElementById("topX") as HTMLInputElement;
const btnRefresh = document.getElementById("refresh")!;
const btnSelectTopX = document.getElementById("selectTopX")!;
const btnCopyUrls = document.getElementById("copyUrls")!;
const btnExportCsv = document.getElementById("exportCsv")!;
const btnDeleteSelected = document.getElementById("deleteSelected")!;
const btnSelectAll = document.getElementById("selectAll")!;
const btnSelectNone = document.getElementById("selectNone")!;

let rows: EvaluationRecord[] = [];

function fmtTime(t: number): string {
  return new Date(t).toLocaleString();
}

function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function flatKeysFromRecord(rec: EvaluationRecord): Record<string, string> {
  const base: Record<string, string> = {
    id: rec.id,
    createdAt: String(rec.createdAt),
    trigger: rec.trigger,
    pageUrl: rec.pageUrl,
    pageTitle: rec.pageTitle,
    hostname: rec.hostname,
    companyName: rec.companyName ?? "",
    jobTitle: rec.jobTitle ?? "",
    model: rec.model,
    provider: rec.provider ?? "",
    matchScorePercent:
      rec.matchScorePercent === null ? "" : String(rec.matchScorePercent),
    recommendApply:
      rec.recommendApply === null ? "" : String(rec.recommendApply),
    conclusionLine: rec.conclusionLine ?? "",
    eastEightLikelihood: rec.eastEightLikelihood ?? "",
    jdCharCount: String(rec.jdCharCount),
    errorMessage: rec.errorMessage ?? "",
  };
  if (rec.resultFlatJson) {
    try {
      const flat = JSON.parse(rec.resultFlatJson) as Record<
        string,
        string | number | boolean | null
      >;
      for (const [k, v] of Object.entries(flat)) {
        if (v === null || v === undefined) base[k] = "";
        else base[k] = String(v);
      }
    } catch {
      /* ignore */
    }
  }
  return base;
}

function scoreBadge(s: number | null): string {
  if (s === null || s === undefined) return `<span class="empty-cell">—</span>`;
  const tier = s >= 70 ? "high" : s >= 40 ? "mid" : "low";
  return `<span class="score-badge ${tier}">${s}</span>`;
}

function recBadge(v: boolean | null): string {
  if (v === true) return `<span class="rec-badge yes">建议</span>`;
  if (v === false) return `<span class="rec-badge no">不建</span>`;
  return `<span class="empty-cell">—</span>`;
}

function likBadge(lik: string | null): string {
  if (!lik) return `<span class="empty-cell">—</span>`;
  const t = lik.toLowerCase();
  const label = lik === "high" ? "高" : lik === "medium" ? "中" : lik === "low" ? "低" : "—";
  return `<span class="lik-badge ${t}">${label}</span>`;
}

function render() {
  tbody.innerHTML = "";
  let list = [...rows].sort((a, b) => b.createdAt - a.createdAt);
  if (filterRecommend.checked) {
    list = list.filter((r) => r.recommendApply === true && !r.errorMessage);
  }
  for (const r of list) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="pick" data-id="${escapeAttr(r.id)}" /></td>
      <td>${escapeHtml(fmtTime(r.createdAt))}</td>
      <td>${escapeHtml(r.companyName ?? "—")}</td>
      <td>${escapeHtml((r.jobTitle ?? "—").slice(0, 80))}</td>
      <td>${scoreBadge(r.matchScorePercent)}</td>
      <td>${recBadge(r.recommendApply)}</td>
      <td>${escapeHtml(r.provider || "—")}</td>
      <td>${likBadge(r.eastEightLikelihood)}</td>
      <td class="url"><a href="${escapeAttr(r.pageUrl)}" target="_blank" rel="noreferrer">${escapeHtml(r.pageUrl.slice(0, 48))}${r.pageUrl.length > 48 ? "…" : ""}</a></td>
      <td><a href="history-detail.html?id=${escapeAttr(r.id)}" target="_blank" rel="noopener noreferrer">打开</a></td>
      <td class="err">${escapeHtml((r.errorMessage ?? "").slice(0, 120))}</td>
    `;
    tbody.appendChild(tr);
  }
  statusEl.textContent = `共 ${list.length} 条（库内总计 ${rows.length}）`;
}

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

function getCheckedIds(): Set<string> {
  const set = new Set<string>();
  for (const el of tbody.querySelectorAll<HTMLInputElement>("input.pick:checked")) {
    set.add(el.dataset.id ?? "");
  }
  set.delete("");
  return set;
}

function recordsById(): Map<string, EvaluationRecord> {
  return new Map(rows.map((r) => [r.id, r]));
}

async function clearLastAnalysisIfMatchesPageUrls(urls: string[]): Promise<void> {
  const norm = new Set(urls.map((u) => normalizePageUrl(u)));
  const bag = await chrome.storage.local.get("lastAnalysis");
  const la = bag.lastAnalysis as { url?: string } | undefined;
  if (la?.url && norm.has(normalizePageUrl(la.url))) {
    await chrome.storage.local.remove("lastAnalysis");
  }
}

async function refresh() {
  statusEl.textContent = "加载中…";
  try {
    rows = await getAllEvaluations();
    render();
  } catch (e) {
    statusEl.textContent =
      e instanceof Error ? e.message : "加载失败";
  }
}

btnRefresh.addEventListener("click", () => void refresh());

filterRecommend.addEventListener("change", () => render());

btnSelectAll.addEventListener("click", () => {
  for (const el of tbody.querySelectorAll<HTMLInputElement>("input.pick")) {
    el.checked = true;
  }
});

btnSelectNone.addEventListener("click", () => {
  for (const el of tbody.querySelectorAll<HTMLInputElement>("input.pick")) {
    el.checked = false;
  }
});

btnSelectTopX.addEventListener("click", () => {
  const x = Math.max(1, parseInt(topXInput.value, 10) || 10);
  const candidates = rows
    .filter(
      (r) =>
        !r.errorMessage &&
        typeof r.matchScorePercent === "number",
    )
    .sort(
      (a, b) =>
        (b.matchScorePercent ?? 0) - (a.matchScorePercent ?? 0),
    )
    .slice(0, x);
  const idSet = new Set(candidates.map((r) => r.id));
  for (const el of tbody.querySelectorAll<HTMLInputElement>("input.pick")) {
    el.checked = idSet.has(el.dataset.id ?? "");
  }
  statusEl.textContent = `已勾选匹配度 Top ${x}（有分数且无错误）`;
});

btnCopyUrls.addEventListener("click", async () => {
  const ids = getCheckedIds();
  const map = recordsById();
  const urls = [...ids]
    .map((id) => map.get(id)?.pageUrl)
    .filter((u): u is string => Boolean(u));
  if (!urls.length) {
    statusEl.textContent = "未勾选任何行";
    return;
  }
  await navigator.clipboard.writeText(urls.join("\n"));
  statusEl.textContent = `已复制 ${urls.length} 个 URL`;
});

btnExportCsv.addEventListener("click", () => {
  const ids = getCheckedIds();
  const map = recordsById();
  const exportRows =
    ids.size > 0
      ? [...ids].map((id) => map.get(id)).filter(Boolean) as EvaluationRecord[]
      : [...rows].sort((a, b) => b.createdAt - a.createdAt);

  const wide = exportRows.map(flatKeysFromRecord);
  const keySet = new Set<string>();
  for (const w of wide) for (const k of Object.keys(w)) keySet.add(k);
  const keys = [...keySet].sort();
  const header = keys.map(csvCell).join(",");
  const lines = [header];
  for (const w of wide) {
    lines.push(keys.map((k) => csvCell(w[k] ?? "")).join(","));
  }
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `jd-evaluations-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  statusEl.textContent = `已导出 ${exportRows.length} 行 CSV`;
});

btnDeleteSelected.addEventListener("click", async () => {
  const ids = getCheckedIds();
  if (!ids.size) {
    statusEl.textContent = "未勾选任何行";
    return;
  }
  if (
    !confirm(
      `确定删除选中的 ${ids.size} 条记录？删除后对该页再次分析将重新请求 Poe（不再用本地缓存）。`,
    )
  ) {
    return;
  }
  const map = recordsById();
  const urls: string[] = [];
  for (const id of ids) {
    const r = map.get(id);
    if (r?.pageUrl) urls.push(r.pageUrl);
  }
  try {
    await deleteEvaluationsByIds([...ids]);
    await clearLastAnalysisIfMatchesPageUrls(urls);
    statusEl.textContent = `已删除 ${ids.size} 条`;
    await refresh();
  } catch (e) {
    statusEl.textContent =
      e instanceof Error ? e.message : "删除失败";
  }
});

void refresh();
