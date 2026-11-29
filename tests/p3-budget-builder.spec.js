// Project 3 (Group 9) - M2 Smart Meal Budget Builder
const { test, expect } = require("./fixtures");
const { cleanPage } = require("./helpers");

const PAGE = "/budget-builder.html";

// Inherited restaurant ids (apps/web/js/app.js)
const NONNA_FORNACE = 0; // Raleigh, Italian, cheapest dish $7
const TIFFIN_TRAILS = 1; // Raleigh, Indian, cheapest dish $5 (Mango Lassi)
const BULL_CITY_KITCHEN = 10; // Durham, cheapest vegetarian dish $7

async function build(page, { restaurant, budget, veg = false }) {
  if (restaurant !== undefined) await page.getByLabel("Restaurant").selectOption(String(restaurant));
  await page.getByLabel("Budget (USD)").fill(String(budget));
  const box = page.getByLabel("Vegetarian dishes only");
  if ((await box.isChecked()) !== veg) await box.setChecked(veg);
  await page.getByRole("button", { name: "Build my meal" }).click();
}

async function mealItems(page) {
  return page.locator("#bb-items .bb-item").evaluateAll(items =>
    items.map(li => ({ name: li.dataset.bbName, cents: Number(li.dataset.bbPrice), veg: li.dataset.bbVeg === "true" }))
  );
}

const cents = (page, id) => page.locator(id).getAttribute("data-bb-cents").then(Number);

async function expectRejected(page, budget, message) {
  await build(page, { restaurant: NONNA_FORNACE, budget });
  await expect(page.locator("#bb-error")).toHaveText(message);
  await expect(page.locator("#bb-result")).toBeHidden();
  await expect(page.getByLabel("Budget (USD)")).toHaveAttribute("aria-invalid", "true");
}

test.describe("P3 M2 meal budget builder", () => {
  test.beforeEach(async ({ page }) => {
    await cleanPage(page, PAGE);
  });

  test("page loads with its controls and no script errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.reload();
    await expect(page).toHaveTitle(/Meal Budget Builder/);
    await expect(page.getByRole("heading", { name: "Meal Budget Builder." })).toBeVisible();
    await expect(page.getByLabel("Restaurant")).toBeVisible();
    await expect(page.getByLabel("Budget (USD)")).toBeVisible();
    await expect(page.getByLabel("Vegetarian dishes only")).not.toBeChecked();
    await expect(page.locator("#bb-placeholder")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("restaurant selector offers every inherited restaurant and accepts a choice", async ({ page }) => {
    const inherited = await page.evaluate(() => R.map(r => String(r.id)));
    const offered = await page.locator("#bb-restaurant option").evaluateAll(o => o.map(x => x.value).filter(Boolean));
    expect([...offered].sort()).toEqual([...inherited].sort());
    expect(new Set(offered).size).toBe(offered.length);
    const groups = await page.locator("#bb-restaurant optgroup").evaluateAll(g => g.map(x => x.label));
    expect(groups).toEqual(["Raleigh", "Durham", "Charlotte", "Cary", "Chapel Hill"]);
    await page.getByLabel("Restaurant").selectOption(String(TIFFIN_TRAILS));
    await expect(page.getByLabel("Restaurant")).toHaveValue(String(TIFFIN_TRAILS));
  });

  test("a restaurant must be chosen", async ({ page }) => {
    await build(page, { budget: 30 });
    await expect(page.locator("#bb-error")).toHaveText("Choose a restaurant first.");
    await expect(page.locator("#bb-result")).toBeHidden();
  });

  test("budget is required", async ({ page }) => {
    await expectRejected(page, "", "Enter a budget to build a meal.");
  });

  test("zero budget is rejected", async ({ page }) => {
    await expectRejected(page, "0", "Budget must be greater than $0.");
    await expectRejected(page, "0.00", "Budget must be greater than $0.");
  });

  test("negative budget is rejected", async ({ page }) => {
    await expectRejected(page, "-15", "Budget must be greater than $0.");
  });

  test("non-numeric budget is rejected", async ({ page }) => {
    await expectRejected(page, "twenty", "Budget must be a number, like 25 or 18.50.");
    await expectRejected(page, "12,50", "Budget must be a number, like 25 or 18.50.");
  });

  test("budgets with fractions of a cent are rejected", async ({ page }) => {
    await expectRejected(page, "12.345", "Use at most two decimal places (cents).");
  });

  test("a valid budget generates a meal from the inherited menu", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: 30 });
    await expect(page.locator("#bb-result")).toHaveAttribute("data-bb-status", "ok");
    expect((await mealItems(page)).map(i => i.name)).toEqual(["Beef Ragù Pappardelle", "Seasonal House Salad"]);
    await expect(page.locator("#bb-total")).toHaveText("$30.00");
    await expect(page.locator("#bb-remaining")).toHaveText("$0.00");
    await expect(page.locator("#bb-placeholder")).toBeHidden();
  });

  test("meal total never exceeds the budget", async ({ page }) => {
    for (const [restaurant, budget] of [[NONNA_FORNACE, "7"], [TIFFIN_TRAILS, "15.50"], [BULL_CITY_KITCHEN, "23"], [NONNA_FORNACE, "42.75"], [TIFFIN_TRAILS, "61.01"]]) {
      await build(page, { restaurant, budget });
      const items = await mealItems(page);
      const total = await cents(page, "#bb-total");
      expect(items.length).toBeGreaterThan(0);
      expect(total).toBe(items.reduce((sum, i) => sum + i.cents, 0));
      expect(total).toBeLessThanOrEqual(Math.round(Number(budget) * 100));
    }
  });

  test("remaining budget equals budget minus total", async ({ page }) => {
    await build(page, { restaurant: TIFFIN_TRAILS, budget: "25" });
    const [budget, total, remaining] = await Promise.all(["#bb-budget-echo", "#bb-total", "#bb-remaining"].map(id => cents(page, id)));
    expect(budget).toBe(2500);
    expect(remaining).toBe(budget - total);
    await expect(page.locator("#bb-total")).toHaveText("$21.00");
    await expect(page.locator("#bb-remaining")).toHaveText("$4.00");
  });

  test("a dish priced exactly at the budget is included, one cent less is not", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: "21" });
    expect((await mealItems(page)).map(i => i.name)).toEqual(["Beef Ragù Pappardelle"]);
    await expect(page.locator("#bb-remaining")).toHaveText("$0.00");
    await build(page, { restaurant: NONNA_FORNACE, budget: "20.99" });
    expect((await mealItems(page)).map(i => i.name)).not.toContain("Beef Ragù Pappardelle");
  });

  test("different restaurants build from their own inherited menus", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: 40 });
    const first = (await mealItems(page)).map(i => i.name);
    await build(page, { restaurant: BULL_CITY_KITCHEN, budget: 40 });
    const second = await mealItems(page);
    expect(second.map(i => i.name)).not.toEqual(first);
    const menu = await page.evaluate(id => R[id].m.map(m => [m[0], Math.round(m[1] * 100)]), BULL_CITY_KITCHEN);
    for (const item of second) expect(menu).toContainEqual([item.name, item.cents]);
    await expect(page.locator("#bb-menu-link")).toHaveAttribute("href", `menu.html?id=${BULL_CITY_KITCHEN}`);
  });

  test("vegetarian-only uses only dishes the inherited data marks vegetarian", async ({ page }) => {
    await build(page, { restaurant: TIFFIN_TRAILS, budget: 50, veg: true });
    const items = await mealItems(page);
    const vegNames = await page.evaluate(id => R[id].m.filter(m => m[3] === true).map(m => m[0]), TIFFIN_TRAILS);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.veg).toBe(true);
      expect(vegNames).toContain(item.name);
    }
    expect(items.map(i => i.name)).not.toContain("Lamb Rogan Josh");
    await expect(page.locator("#bb-menu-link")).toHaveAttribute("href", `menu.html?id=${TIFFIN_TRAILS}&veg=1`);
  });

  test("a budget too small for any dish shows a clear no-meal state", async ({ page }) => {
    await build(page, { restaurant: TIFFIN_TRAILS, budget: "4.99" });
    await expect(page.locator("#bb-result")).toHaveAttribute("data-bb-status", "too-small");
    await expect(page.locator("#bb-empty-message")).toHaveText("No dish at Tiffin Trails fits a $4.99 budget. The cheapest dish costs $5.00.");
    await expect(page.locator("#bb-items")).toHaveCount(0);
    await expect(page.locator("#bb-add-cart")).toHaveCount(0);
  });

  test("too-small message accounts for the vegetarian filter", async ({ page }) => {
    await build(page, { restaurant: BULL_CITY_KITCHEN, budget: "6", veg: true });
    await expect(page.locator("#bb-empty-message")).toHaveText("No vegetarian dish at Bull City Kitchen fits a $6.00 budget. The cheapest vegetarian dish costs $7.00.");
    await expect(page.locator("#bb-empty")).toContainText("turn off the vegetarian filter");
  });

  test("a large budget includes each menu dish exactly once", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: "10000" });
    const items = await mealItems(page);
    const menu = await page.evaluate(id => R[id].m.map(m => m[0]), NONNA_FORNACE);
    expect(items.map(i => i.name).sort()).toEqual([...menu].sort());
    expect(new Set(items.map(i => i.name)).size).toBe(items.length);
    const menuTotal = await page.evaluate(id => R[id].m.reduce((s, m) => s + Math.round(m[1] * 100), 0), NONNA_FORNACE);
    expect(await cents(page, "#bb-total")).toBe(menuTotal);
    await expectRejected(page, "10000.01", "Budget must be $10000.00 or less.");
  });

  test("same inputs always produce the same meal, including after reload", async ({ page }) => {
    const inputs = { restaurant: BULL_CITY_KITCHEN, budget: "37.25", veg: false };
    await build(page, inputs);
    const first = await mealItems(page);
    await build(page, inputs);
    expect(await mealItems(page)).toEqual(first);
    await page.reload();
    await build(page, inputs);
    expect(await mealItems(page)).toEqual(first);
  });

  test("builder invariants hold for every inherited restaurant", async ({ page }) => {
    const failures = await page.evaluate(() => {
      const bad = [];
      for (const r of R) for (let budget = 100; budget <= 12000; budget += 173) for (const vegOnly of [false, true]) {
        const meal = NomoBudgetBuilder.buildMeal(r.m, budget, { vegOnly });
        const used = new Set(meal.items.map(i => i.index));
        const fitsLeft = r.m.some((m, i) => !used.has(i) && (!vegOnly || m[3]) && Math.round(m[1] * 100) <= meal.remainingCents);
        if (meal.totalCents > budget || meal.remainingCents !== budget - meal.totalCents || used.size !== meal.items.length ||
            (vegOnly && meal.items.some(i => !i.veg)) || fitsLeft) bad.push(`${r.n} ${budget} ${vegOnly}`);
      }
      return bad;
    });
    expect(failures).toEqual([]);
  });

  test("changing an input clears a stale result", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: 30 });
    await expect(page.locator("#bb-result")).toBeVisible();
    await page.getByLabel("Vegetarian dishes only").check();
    await expect(page.locator("#bb-result")).toBeHidden();
    await expect(page.locator("#bb-placeholder")).toBeVisible();
  });

  test("reset clears the result, inputs and errors", async ({ page }) => {
    await expectRejected(page, "abc", "Budget must be a number, like 25 or 18.50.");
    await build(page, { restaurant: TIFFIN_TRAILS, budget: 30, veg: true });
    await expect(page.locator("#bb-result")).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.locator("#bb-result")).toBeHidden();
    await expect(page.locator("#bb-placeholder")).toBeVisible();
    await expect(page.getByLabel("Restaurant")).toHaveValue("");
    await expect(page.getByLabel("Budget (USD)")).toHaveValue("");
    await expect(page.getByLabel("Vegetarian dishes only")).not.toBeChecked();
    await expect(page.locator("#bb-error")).toBeEmpty();
    await expect(page.getByLabel("Budget (USD)")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("restaurant can be preselected from the URL", async ({ page }) => {
    await page.goto(`${PAGE}?id=${TIFFIN_TRAILS}`);
    await expect(page.getByLabel("Restaurant")).toHaveValue(String(TIFFIN_TRAILS));
    await page.goto(`${PAGE}?id=999`);
    await expect(page.getByLabel("Restaurant")).toHaveValue("");
  });

  test("built meal can be added to the inherited cart", async ({ page }) => {
    await build(page, { restaurant: NONNA_FORNACE, budget: 30 });
    await page.getByRole("button", { name: "Add meal to cart" }).click();
    await expect(page.locator("#cn")).toHaveText("2");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("nomo_cart")));
    expect(saved).toEqual({ rid: NONNA_FORNACE, items: { "Beef Ragù Pappardelle": { p: 21, q: 1 }, "Seasonal House Salad": { p: 9, q: 1 } } });
    await page.getByRole("link", { name: "Go to cart →" }).click();
    await expect(page.locator(".cart-items h3")).toHaveText(["Beef Ragù Pappardelle", "Seasonal House Salad"]);
    await expect(page.locator(".cart-subtotal")).toContainText("$30.00");
  });

  test("adding to cart asks before replacing another restaurant's cart", async ({ page }) => {
    const existing = { rid: TIFFIN_TRAILS, items: { "Masala Dosa": { p: 11, q: 1 } } };
    await page.evaluate(c => localStorage.setItem("nomo_cart", JSON.stringify(c)), existing);
    await page.reload();
    await build(page, { restaurant: NONNA_FORNACE, budget: 30 });
    page.once("dialog", dialog => dialog.dismiss());
    await page.getByRole("button", { name: "Add meal to cart" }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("nomo_cart")))).toEqual(existing);
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Add meal to cart" }).click();
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem("nomo_cart")))).rid).toBe(NONNA_FORNACE);
  });
});
