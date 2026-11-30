// Project 3 - M3 NOMO Data Vault tests
const { test, expect } = require("./fixtures");
const { cleanPage } = require("./helpers");
const fs = require("fs");

const PAGE = "/data-vault.html";

async function openVault(page, seed = {}) {
  await cleanPage(page, PAGE);
  await page.evaluate(seed => {
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, seed);
  await page.reload();
}

async function exportBackup(page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#dv-export").click()
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), json: JSON.parse(fs.readFileSync(path, "utf8")) };
}

async function upload(page, text) {
  await page.locator("#dv-file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(text)
  });
}

const storage = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    o[k] = localStorage.getItem(k);
  }
  return o;
});

const validBackup = data => JSON.stringify({ schemaVersion: 1, exportedAt: "2026-11-30T10:00:00.000Z", data });

const SAMPLE_RES = [{ id: 1, rn: "Tiffin Trails", user: "a@b.com", name: "Test User", date: "Mon", t: "7:00 PM", sz: 2 }];

test("1. data vault page loads", async ({ page }) => {
  await openVault(page);
  await expect(page).toHaveTitle(/Data Vault/);
  await expect(page.getByRole("heading", { name: "NOMO Data Vault" })).toBeVisible();
});

test("2. export control exists", async ({ page }) => {
  await openVault(page);
  await expect(page.getByRole("button", { name: "Export backup" })).toBeVisible();
});

test("3. export contains schema version and recognizable filename", async ({ page }) => {
  await openVault(page);
  const { name, json } = await exportBackup(page);
  expect(name).toBe("nomo-backup.json");
  expect(json.schemaVersion).toBe(1);
});

test("4. export contains a valid timestamp", async ({ page }) => {
  await openVault(page);
  const { json } = await exportBackup(page);
  expect(typeof json.exportedAt).toBe("string");
  expect(Number.isNaN(Date.parse(json.exportedAt))).toBe(false);
});

test("5. export includes NOMO keys", async ({ page }) => {
  await openVault(page, { nomo_res: JSON.stringify(SAMPLE_RES), nomo_me: JSON.stringify("a@b.com") });
  const { json } = await exportBackup(page);
  expect(json.data.nomo_res).toEqual(SAMPLE_RES);
  expect(json.data.nomo_me).toBe("a@b.com");
  expect(json.data).toHaveProperty("nomo_theme");
});

test("6. unrelated localStorage is excluded from export", async ({ page }) => {
  await openVault(page, { other_app: "secret", nomo_welcome: JSON.stringify("Hi!") });
  const { json } = await exportBackup(page);
  expect(json.data).not.toHaveProperty("other_app");
  expect(json.data).not.toHaveProperty("nomo_welcome");
  for (const k of Object.keys(json.data)) expect(k.startsWith("nomo_")).toBe(true);
});

test("7. valid backup shows a preview before restoring", async ({ page }) => {
  await openVault(page);
  await upload(page, validBackup({ nomo_res: SAMPLE_RES, nomo_theme: "dark" }));
  await expect(page.locator("#dv-preview")).toBeVisible();
  await expect(page.locator("#dv-preview-summary")).toContainText("2 NOMO item(s)");
  await expect(page.locator('#dv-preview-list li[data-key="nomo_res"]')).toContainText("1 reservations");
  // Nothing written yet
  expect(await page.evaluate(() => localStorage.getItem("nomo_res"))).toBeNull();
});

test("8. confirmed restore reproduces stored NOMO state", async ({ page }) => {
  await openVault(page);
  await upload(page, validBackup({ nomo_res: SAMPLE_RES, nomo_theme: "dark" }));
  await page.locator("#dv-restore").click();
  await expect(page.locator("#dv-status")).toContainText("Restore complete");
  await page.waitForLoadState("load");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("nomo_res"))).toBe(JSON.stringify(SAMPLE_RES));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("9. malformed JSON is rejected", async ({ page }) => {
  await openVault(page);
  await upload(page, "{ this is not json");
  await expect(page.locator("#dv-status")).toContainText("not valid JSON");
  await expect(page.locator("#dv-preview")).toBeHidden();
});

test("10. unsupported schema version is rejected", async ({ page }) => {
  await openVault(page);
  await upload(page, JSON.stringify({ schemaVersion: 99, exportedAt: "x", data: { nomo_res: [] } }));
  await expect(page.locator("#dv-status")).toContainText("Unsupported backup version");
  await expect(page.locator("#dv-preview")).toBeHidden();
});

test("11. backup missing data section is rejected", async ({ page }) => {
  await openVault(page);
  await upload(page, JSON.stringify({ schemaVersion: 1, exportedAt: "x" }));
  await expect(page.locator("#dv-status")).toContainText("missing its data");
  await expect(page.locator("#dv-preview")).toBeHidden();
});

test("12. failed import changes nothing in storage", async ({ page }) => {
  await openVault(page, { nomo_res: JSON.stringify(SAMPLE_RES), other_app: "keep" });
  const before = await storage(page);
  await upload(page, JSON.stringify({ schemaVersion: 1, data: { nomo_res: "not-an-array" } }));
  await expect(page.locator("#dv-status")).toContainText("wrong format");
  expect(await storage(page)).toEqual(before);
});

test("13. clear requires confirmation", async ({ page }) => {
  await openVault(page, { nomo_res: JSON.stringify(SAMPLE_RES) });
  await page.locator("#dv-clear").click();
  await expect(page.locator("#dv-clear-confirm")).toBeVisible();
  // Not cleared yet
  expect(await page.evaluate(() => localStorage.getItem("nomo_res"))).not.toBeNull();
  await page.locator("#dv-clear-no").click();
  await expect(page.locator("#dv-clear-confirm")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("nomo_res"))).not.toBeNull();
});

test("14. confirmed clear removes NOMO keys", async ({ page }) => {
  await openVault(page, { nomo_res: JSON.stringify(SAMPLE_RES), nomo_me: JSON.stringify("a@b.com") });
  await page.locator("#dv-clear").click();
  await page.locator("#dv-clear-yes").click();
  await expect(page.locator("#dv-status")).toContainText("cleared");
  const after = await storage(page);
  for (const k of Object.keys(after)) expect(k.startsWith("nomo_")).toBe(false);
});

test("15. clear preserves unrelated localStorage", async ({ page }) => {
  await openVault(page, { other_app: "keep-me", nomo_res: JSON.stringify(SAMPLE_RES) });
  await page.locator("#dv-clear").click();
  await page.locator("#dv-clear-yes").click();
  expect(await page.evaluate(() => localStorage.getItem("other_app"))).toBe("keep-me");
});

test("16. cancelling a restore changes nothing", async ({ page }) => {
  await openVault(page, { other_app: "keep" });
  const before = await storage(page);
  await upload(page, validBackup({ nomo_res: SAMPLE_RES }));
  await expect(page.locator("#dv-preview")).toBeVisible();
  await page.locator("#dv-cancel").click();
  await expect(page.locator("#dv-preview")).toBeHidden();
  await expect(page.locator("#dv-status")).toContainText("cancelled");
  expect(await storage(page)).toEqual(before);
});

test("17. backup with unknown keys is rejected", async ({ page }) => {
  await openVault(page);
  await upload(page, validBackup({ nomo_res: [], evil_key: "x" }));
  await expect(page.locator("#dv-status")).toContainText("unknown key");
  expect(await page.evaluate(() => localStorage.getItem("evil_key"))).toBeNull();
});

test("18. export then clear then restore round-trips a logged-in customer", async ({ page }) => {
  const users = { "a@b.com": { fn: "Nam", ln: "Rata", ag: 22, gn: "F", co: "US", email: "a@b.com", h: "x", st: [], no: "NM1234567", iss: "1/1/2026" } };
  await openVault(page, { nomo_users: JSON.stringify(users), nomo_me: JSON.stringify("a@b.com") });
  const { json } = await exportBackup(page);
  await page.locator("#dv-clear").click();
  await page.locator("#dv-clear-yes").click();
  expect(await page.evaluate(() => localStorage.getItem("nomo_me"))).toBeNull();
  await upload(page, JSON.stringify(json));
  await page.locator("#dv-restore").click();
  await page.waitForLoadState("load");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("nomo_me")))).toBe("a@b.com");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("nomo_users")))).toEqual(users);
});
