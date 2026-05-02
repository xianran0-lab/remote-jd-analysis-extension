import { DEFAULT_PROXY_ENABLED, DEFAULT_PROXY_RULE } from "./defaults.js";
import { BUNDLED_DEFAULT_PROFILE } from "./bundled-default-profile.js";
import { PRIVATE_API_KEYS } from "./private-api-key.js";
import { getProvider, getAllProviders } from "./providers/registry.js";
import type { ProviderDefinition } from "./providers/types.js";

// ---- DOM refs ----
const providerSelect = document.getElementById("llmProvider") as HTMLSelectElement;
const providerParams = document.getElementById("providerParams")!;
const profileTextarea = document.getElementById("profile") as HTMLTextAreaElement;
const whitelistTextarea = document.getElementById("whitelist") as HTMLTextAreaElement;
const proxyEnCheckbox = document.getElementById("proxyEn") as HTMLInputElement;
const proxyRuleInput = document.getElementById("proxyRule") as HTMLInputElement;
const saveBtn = document.getElementById("save") as HTMLButtonElement;
const msgEl = document.getElementById("msg")!;

// ---- Build provider dropdown ----
function buildProviderDropdown() {
  providerSelect.innerHTML = "";
  for (const p of getAllProviders()) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    providerSelect.appendChild(opt);
  }
}

// ---- Build dynamic param form for selected provider ----
function buildParamForm(provider: ProviderDefinition) {
  providerParams.innerHTML = "";

  // API Key
  const keyGroup = docEl("div", { className: "param-group" });
  keyGroup.appendChild(docEl("label", { textContent: `${provider.label} API Key` }));
  const keyInput = docEl("input", { id: "apiKey", type: "password", autocomplete: "off" });
  keyGroup.appendChild(keyInput);
  const keyHint = docEl("p", { className: "hint", textContent: `用于 ${provider.label} API 鉴权。` });
  keyGroup.appendChild(keyHint);
  providerParams.appendChild(keyGroup);

  // Model
  const modelGroup = docEl("div", { className: "param-group" });
  modelGroup.appendChild(docEl("label", { textContent: "Model / 模型名称" }));
  const modelInput = docEl("input", { id: "model", placeholder: provider.defaultModel });
  modelGroup.appendChild(modelInput);
  modelGroup.appendChild(docEl("p", { className: "hint", textContent: `默认：${provider.defaultModel}` }));
  providerParams.appendChild(modelGroup);

  // Custom endpoint (optional)
  const epGroup = docEl("div", { className: "param-group" });
  epGroup.appendChild(docEl("label", { textContent: "自定义端点（可选，留空则用默认）" }));
  const epInput = docEl("input", { id: "customEndpoint", placeholder: provider.apiEndpoint });
  epGroup.appendChild(epInput);
  epGroup.appendChild(docEl("p", { className: "hint", textContent: `默认：${provider.apiEndpoint}` }));
  providerParams.appendChild(epGroup);

  // Provider-defined params
  for (const param of provider.paramDefinitions) {
    const group = docEl("div", { className: "param-group", "data-model-filter": param.modelFilter ?? "" });
    const fieldId = `param_${param.id}`;

    if (param.type === "checkbox") {
      const lbl = docEl("label", {});
      const cb = docEl("input", { id: fieldId, type: "checkbox" });
      if (param.defaultValue) (cb as HTMLInputElement).checked = true;
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(` ${param.label}`));
      group.appendChild(lbl);
    } else if (param.type === "select") {
      group.appendChild(docEl("label", { textContent: param.label, htmlFor: fieldId }));
      const sel = docEl("select", { id: fieldId });
      for (const opt of param.options ?? []) {
        const o = docEl("option", { value: opt.value, textContent: opt.label }) as HTMLOptionElement;
        if (opt.value === param.defaultValue) o.selected = true;
        sel.appendChild(o);
      }
      group.appendChild(sel);
    } else {
      // text / password
      group.appendChild(docEl("label", { textContent: param.label, htmlFor: fieldId }));
      const inp = docEl("input", { id: fieldId, type: param.type, placeholder: String(param.defaultValue ?? "") });
      group.appendChild(inp);
    }

    if (param.hint) {
      group.appendChild(docEl("p", { className: "hint", textContent: param.hint }));
    }
    providerParams.appendChild(group);
  }
}

// ---- Collect current form values ----
function collectForm(s: ProviderDefinition): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  const keyEl = document.getElementById("apiKey") as HTMLInputElement;
  const modelEl = document.getElementById("model") as HTMLInputElement;
  const epEl = document.getElementById("customEndpoint") as HTMLInputElement;

  result[`apiKey_${s.id}`] = keyEl?.value.trim() || "";
  result[`model_${s.id}`] = modelEl?.value.trim() || "";
  if (epEl?.value.trim()) {
    result[`endpoint_${s.id}`] = epEl.value.trim();
  }

  for (const param of s.paramDefinitions) {
    const fieldId = `param_${param.id}`;
    const el = document.getElementById(fieldId);
    if (!el) continue;
    if (param.type === "checkbox") {
      result[`param_${s.id}_${param.id}`] = (el as HTMLInputElement).checked;
    } else {
      const val = (el as HTMLInputElement).value.trim();
      result[`param_${s.id}_${param.id}`] = val || param.defaultValue;
    }
  }

  return result;
}

// ---- Load & populate form ----
async function load() {
  buildProviderDropdown();

  const all = (await chrome.storage.local.get(null)) as Record<string, unknown>;
  const providerId = (all.llmProvider as string) ?? "poe";
  const provider = getProvider(providerId) ?? getProvider("poe")!;

  providerSelect.value = providerId;
  buildParamForm(provider);

  // Populate values
  setTimeout(() => {
    const storedKey = (all[`apiKey_${provider.id}`] as string)?.trim();
    const privateKey = PRIVATE_API_KEYS[provider.id]?.trim();
    const keyInput = document.getElementById("apiKey") as HTMLInputElement;
    if (keyInput) keyInput.value = storedKey || privateKey || "";

    const storedModel = (all[`model_${provider.id}`] as string)?.trim();
    const modelInput = document.getElementById("model") as HTMLInputElement;
    if (modelInput) modelInput.value = storedModel || "";

    const storedEp = (all[`endpoint_${provider.id}`] as string)?.trim();
    const epInput = document.getElementById("customEndpoint") as HTMLInputElement;
    if (epInput && storedEp) epInput.value = storedEp;

    for (const param of provider.paramDefinitions) {
      const fieldId = `param_${param.id}`;
      const el = document.getElementById(fieldId);
      if (!el) continue;
      const storedVal = all[`param_${provider.id}_${param.id}`];
      if (param.type === "checkbox") {
        (el as HTMLInputElement).checked = storedVal !== undefined ? Boolean(storedVal) : Boolean(param.defaultValue);
      } else {
        (el as HTMLInputElement).value = storedVal !== undefined ? String(storedVal) : "";
      }
    }
  }, 0);

  // Shared fields
  const stored = (all.profile as string) ?? "";
  profileTextarea.value = stored.trim() ? stored : BUNDLED_DEFAULT_PROFILE;

  whitelistTextarea.value = Array.isArray(all.whitelist) ? (all.whitelist as string[]).join("\n") : "";

  proxyEnCheckbox.checked = (all.proxyEnabled as boolean) ?? DEFAULT_PROXY_ENABLED;
  proxyRuleInput.value = (all.proxyRule as string) ?? DEFAULT_PROXY_RULE;
}

// ---- Events ----
providerSelect.addEventListener("change", () => {
  const provider = getProvider(providerSelect.value);
  if (!provider) return;
  buildParamForm(provider);
  // Reload values for this provider
  load();
});

saveBtn.addEventListener("click", async () => {
  const provider = getProvider(providerSelect.value) ?? getProvider("poe")!;
  const providerValues = collectForm(provider);

  const wlRaw = whitelistTextarea.value;
  const whitelist = wlRaw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  await chrome.storage.local.set({
    llmProvider: provider.id,
    ...providerValues,
    profile: profileTextarea.value,
    whitelist: whitelist.length ? whitelist : undefined,
    proxyEnabled: proxyEnCheckbox.checked,
    proxyRule: proxyRuleInput.value.trim() || DEFAULT_PROXY_RULE,
  });

  await chrome.runtime.sendMessage({ type: "REAPPLY_PROXY" });
  msgEl.textContent = "已保存";
});

// ---- Tiny DOM helper (no deps) ----
function docEl(tag: string, attrs: Record<string, unknown> = {}) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "className") (el as HTMLElement).className = v as string;
    else if (k === "textContent") el.textContent = v as string;
    else if (k === "htmlFor") (el as HTMLLabelElement).htmlFor = v as string;
    else if (k === "checked") (el as HTMLInputElement).checked = v as boolean;
    else if (k === "selected") (el as HTMLOptionElement).selected = v as boolean;
    else el.setAttribute(k, String(v));
  }
  return el;
}

void load();
