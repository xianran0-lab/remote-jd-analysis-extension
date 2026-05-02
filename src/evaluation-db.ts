import { normalizePageUrl } from "./evaluation-page-url.js";

export type EvaluationRecord = {
  id: string;
  createdAt: number;
  trigger: "manual" | "auto";
  pageUrl: string;
  pageTitle: string;
  hostname: string;
  companyName: string | null;
  jobTitle: string | null;
  model: string;
  provider: string;
  matchScorePercent: number | null;
  recommendApply: boolean | null;
  conclusionLine: string | null;
  eastEightLikelihood: string | null;
  jdExcerpt: string;
  jdCharCount: number;
  resultJson: string | null;
  resultFlatJson: string | null;
  errorMessage: string | null;
};

const DB_NAME = "jd_analysis_evaluations";
const DB_VERSION = 2;
const STORE = "evaluations";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error("indexedDB.open failed"));
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (ev) => {
      const db = (ev.target as IDBOpenDBRequest).result;
      const oldVersion = ev.oldVersion;
      if (!db.objectStoreNames.contains(STORE)) {
        const os = db.createObjectStore(STORE, { keyPath: "id" });
        os.createIndex("createdAt", "createdAt", { unique: false });
        os.createIndex("matchScorePercent", "matchScorePercent", { unique: false });
        os.createIndex("hostname", "hostname", { unique: false });
      } else if (oldVersion < 2) {
        const tx = (ev.target as IDBOpenDBRequest).transaction!;
        const os = tx.objectStore(STORE);
        if (!os.indexNames.contains("provider")) {
          os.createIndex("provider", "provider", { unique: false });
        }
      }
    };
  });
}

export async function addEvaluation(rec: EvaluationRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("transaction failed"));
    tx.objectStore(STORE).put(rec);
  });
  db.close();
}

export async function getAllEvaluations(): Promise<EvaluationRecord[]> {
  const db = await openDb();
  const rows = await new Promise<EvaluationRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () =>
      resolve((req.result as EvaluationRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error("getAll failed"));
  });
  db.close();
  return rows;
}

export async function getLatestSuccessfulEvaluationByNormalizedUrl(
  normalizedUrl: string,
): Promise<EvaluationRecord | undefined> {
  const all = await getAllEvaluations();
  let best: EvaluationRecord | undefined;
  for (const r of all) {
    if (!r.resultJson || r.errorMessage) continue;
    if (normalizePageUrl(r.pageUrl) !== normalizedUrl) continue;
    if (!best || r.createdAt > best.createdAt) best = r;
  }
  return best;
}

export async function deleteEvaluationsByIds(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("transaction failed"));
    const store = tx.objectStore(STORE);
    for (const id of ids) store.delete(id);
  });
  db.close();
}

export async function getEvaluationById(
  id: string,
): Promise<EvaluationRecord | undefined> {
  const db = await openDb();
  const row = await new Promise<EvaluationRecord | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () =>
        resolve(req.result as EvaluationRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error("get failed"));
    },
  );
  db.close();
  return row;
}
