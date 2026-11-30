/* NOMO Project 3 - M3 Data Vault
 * Export, preview, restore and safely clear NOMO-owned localStorage data.
 * Only keys listed in NOMO_KEYS are ever read, written or removed.
 */
(function () {
  "use strict";

  const SCHEMA_VERSION = 1;
  const FILE_NAME = "nomo-backup.json";

  // Every persistent key the inherited app (apps/web/js/app.js) stores, with its expected type.
  // "nomo_welcome" is left out on purpose: it is a one-time toast message, not user data.
  const NOMO_KEYS = {
    nomo_users: "object",
    nomo_rests: "object",
    nomo_res: "array",
    nomo_cart: "object",
    nomo_me: "stringOrNull",
    nomo_rme: "stringOrNull",
    nomo_posts: "array",
    nomo_theme: "theme"
  };

  const LABELS = {
    nomo_users: "customer accounts",
    nomo_rests: "restaurant accounts",
    nomo_res: "reservations",
    nomo_cart: "cart",
    nomo_me: "logged-in customer",
    nomo_rme: "logged-in restaurant",
    nomo_posts: "community posts",
    nomo_theme: "theme"
  };

  const isPlainObject = v => v !== null && typeof v === "object" && !Array.isArray(v);

  function typeOk(kind, v) {
    switch (kind) {
      case "object": return isPlainObject(v);
      case "array": return Array.isArray(v);
      case "stringOrNull": return v === null || typeof v === "string";
      case "theme": return v === "light" || v === "dark";
      default: return false;
    }
  }

  /** Build the backup object from current NOMO data only. */
  function buildBackup() {
    const data = {};
    for (const key of Object.keys(NOMO_KEYS)) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      try { data[key] = JSON.parse(raw); } catch (e) { /* skip unreadable value */ }
    }
    return { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data };
  }

  /** Validate backup text WITHOUT touching storage. Returns {ok, backup} or {ok:false, error}. */
  function validateBackup(text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) {
      return { ok: false, error: "This file is not valid JSON. Nothing was changed." };
    }
    if (!isPlainObject(parsed)) {
      return { ok: false, error: "This file is not a NOMO backup. Nothing was changed." };
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      return { ok: false, error: `Unsupported backup version (${String(parsed.schemaVersion)}). Expected version ${SCHEMA_VERSION}. Nothing was changed.` };
    }
    if (!isPlainObject(parsed.data)) {
      return { ok: false, error: "Backup is missing its data section. Nothing was changed." };
    }
    for (const [key, value] of Object.entries(parsed.data)) {
      if (!(key in NOMO_KEYS)) {
        return { ok: false, error: `Backup contains an unknown key "${key}". Nothing was changed.` };
      }
      if (!typeOk(NOMO_KEYS[key], value)) {
        return { ok: false, error: `Backup value for "${key}" has the wrong format. Nothing was changed.` };
      }
    }
    if (Object.keys(parsed.data).length === 0) {
      return { ok: false, error: "Backup contains no NOMO data. Nothing was changed." };
    }
    return { ok: true, backup: parsed };
  }

  function describe(key, value) {
    if (Array.isArray(value)) return `${value.length} ${LABELS[key]}`;
    if (key === "nomo_cart") return `cart with ${Object.keys(value.items || {}).length} item type(s)`;
    if (isPlainObject(value)) return `${Object.keys(value).length} ${LABELS[key]}`;
    if (value === null) return `${LABELS[key]}: none`;
    return `${LABELS[key]}: ${value}`;
  }

  function restore(backup) {
    for (const [key, value] of Object.entries(backup.data)) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }

  function clearNomo() {
    for (const key of Object.keys(NOMO_KEYS)) localStorage.removeItem(key);
    localStorage.removeItem("nomo_welcome");
  }

  // Expose pure logic for testing/debugging.
  window.NomoVault = { SCHEMA_VERSION, NOMO_KEYS, buildBackup, validateBackup, restore, clearNomo };

  /* ---------- UI wiring ---------- */
  const el = id => document.getElementById(id);
  if (!el("v-vault")) return;

  let pending = null; // validated backup waiting for confirmation (memory only)

  function status(msg, kind) {
    const s = el("dv-status");
    s.textContent = msg;
    s.className = kind || "";
  }

  function hidePreview() {
    pending = null;
    el("dv-preview").hidden = true;
    el("dv-preview-list").innerHTML = "";
    el("dv-file").value = "";
  }

  el("dv-export").addEventListener("click", () => {
    const backup = buildBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = FILE_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status(`Exported ${Object.keys(backup.data).length} NOMO item(s) to ${FILE_NAME}.`, "ok");
  });

  el("dv-file").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0];
    pending = null;
    el("dv-preview").hidden = true;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackup(String(reader.result));
      if (!result.ok) {
        el("dv-file").value = "";
        status(result.error, "bad");
        return;
      }
      pending = result.backup;
      const keys = Object.keys(pending.data);
      el("dv-preview-summary").textContent =
        `${keys.length} NOMO item(s) will be restored from a backup made ${pending.exportedAt || "at an unknown time"}.`;
      el("dv-preview-list").innerHTML = "";
      for (const k of keys) {
        const li = document.createElement("li");
        li.dataset.key = k;
        li.textContent = `${k} — ${describe(k, pending.data[k])}`;
        el("dv-preview-list").appendChild(li);
      }
      el("dv-preview").hidden = false;
      status("Check the preview, then confirm the restore.", "");
    };
    reader.onerror = () => status("Could not read that file. Nothing was changed.", "bad");
    reader.readAsText(file);
  });

  el("dv-restore").addEventListener("click", () => {
    if (!pending) return;
    const n = Object.keys(pending.data).length;
    restore(pending);
    hidePreview();
    status(`Restore complete: ${n} NOMO item(s) restored. Reloading…`, "ok");
    // app.js keeps its own copy of the data in memory, so reload to pick up the restored values.
    setTimeout(() => { sessionStorage.setItem("nomo_vault_msg", `Restore complete: ${n} NOMO item(s) restored.`); location.reload(); }, 600);
  });

  el("dv-cancel").addEventListener("click", () => {
    hidePreview();
    status("Restore cancelled. Nothing was changed.", "");
  });

  el("dv-clear").addEventListener("click", () => {
    el("dv-clear-confirm").hidden = false;
    status("Confirm below to clear NOMO data.", "");
  });

  el("dv-clear-no").addEventListener("click", () => {
    el("dv-clear-confirm").hidden = true;
    status("Clear cancelled. Nothing was changed.", "");
  });

  el("dv-clear-yes").addEventListener("click", () => {
    clearNomo();
    el("dv-clear-confirm").hidden = true;
    status("NOMO data cleared from this browser.", "ok");
  });

  const carried = sessionStorage.getItem("nomo_vault_msg");
  if (carried) { sessionStorage.removeItem("nomo_vault_msg"); status(carried, "ok"); }
})();
