// M4 Group Dining Consensus - Playwright tests.
// If your other specs import Playwright differently, copy their first line.
import { test, expect } from "@playwright/test";

const PAGE = "/group-pick.html";
const diners = (page) => page.locator("#gp-diners .gp-diner");
const byName = (a, b) => a.localeCompare(b, "en");

async function open(page) {
  await page.goto(PAGE);
  await expect(diners(page)).toHaveCount(2);
}
async function setDiner(page, i, { cuisine, veg } = {}) {
  const row = diners(page).nth(i);
  if (cuisine !== undefined) await row.locator(".gp-cuisine").selectOption(cuisine);
  if (veg !== undefined) await row.locator(".gp-veg").setChecked(veg);
}
const pick = (page) => page.locator("#gp-pick").click();
const winnerName = (page) => page.locator("#gp-winner-name").innerText();
const rankingText = (page) => page.locator("#gp-ranking li").allInnerTexts();
// Restaurant data comes from the inherited app.js, read through the feature's API.
const restaurants = (page) =>
  page.evaluate(() =>
    window.GroupConsensus.getRestaurants().map((r) => ({
      id: r.id, n: r.n, c: r.c, city: r.city, veg: window.GroupConsensus.isVegFriendly(r),
    }))
  );

test.describe("M4 Group Dining Consensus", () => {
  test("page loads without errors", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(PAGE);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Group dining consensus");
    await expect(page.locator("#gp-pick")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("starts with two blank diners", async ({ page }) => {
    await open(page);
    await expect(page.locator("#gp-count")).toHaveText("2 of 4 diners");
    for (let i = 0; i < 2; i++) {
      await expect(diners(page).nth(i).locator(".gp-cuisine")).toHaveValue("");
      await expect(diners(page).nth(i).locator(".gp-veg")).not.toBeChecked();
    }
  });

  test("can add a third diner", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await expect(diners(page)).toHaveCount(3);
  });

  test("can add a fourth diner", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await page.locator("#gp-add").click();
    await expect(diners(page)).toHaveCount(4);
    await expect(page.locator("#gp-count")).toHaveText("4 of 4 diners");
  });

  test("cannot add a fifth diner", async ({ page }) => {
    await open(page);
    for (let i = 0; i < 2; i++) await page.locator("#gp-add").click();
    await expect(page.locator("#gp-add")).toBeDisabled();
    await expect(diners(page)).toHaveCount(4);
  });

  test("cannot remove below two diners", async ({ page }) => {
    await open(page);
    await expect(page.locator("#gp-diners .gp-remove").first()).toBeDisabled();
    await expect(diners(page)).toHaveCount(2);
  });

  test("removing a diner keeps the other diners' choices", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Italian" });
    await page.locator("#gp-add").click();
    await diners(page).nth(2).locator(".gp-remove").click();
    await expect(diners(page)).toHaveCount(2);
    await expect(diners(page).nth(0).locator(".gp-cuisine")).toHaveValue("Italian");
  });

  test("shared city constraint is respected for every city", async ({ page }) => {
    await open(page);
    const rs = await restaurants(page);
    const cities = [...new Set(rs.map((r) => r.city))];
    expect(cities.length).toBeGreaterThan(1);
    for (const city of cities) {
      await page.locator("#gp-city").selectOption(city);
      await setDiner(page, 0, { cuisine: "Italian" });
      await pick(page);
      const name = await winnerName(page);
      expect(rs.find((r) => r.n === name).city).toBe(city);
    }
  });

  test("any city lets a cuisine be found anywhere", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Ethiopian" });
    await pick(page);
    const rs = await restaurants(page);
    const name = await winnerName(page);
    expect(rs.find((r) => r.n === name).c).toBe("Ethiopian");
  });

  test("one cuisine preference affects the score", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Thai" });
    await pick(page);
    const rs = await restaurants(page);
    const name = await winnerName(page);
    expect(rs.find((r) => r.n === name).c).toBe("Thai");
    await expect(page.locator("#gp-reasons")).toContainText("1 of 1 cuisine preference matched");
  });

  test("multiple cuisine preferences are combined", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await setDiner(page, 0, { cuisine: "Italian" });
    await setDiner(page, 1, { cuisine: "Italian" });
    await setDiner(page, 2, { cuisine: "Indian" });
    await pick(page);
    const rs = await restaurants(page);
    const name = await winnerName(page);
    expect(rs.find((r) => r.n === name).c).toBe("Italian");
    await expect(page.locator("#gp-reasons")).toContainText("2 of 3 cuisine preferences matched");
  });

  test("explanation reports the member count and flexible diners", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await page.locator("#gp-add").click();
    for (let i = 0; i < 3; i++) await setDiner(page, i, { cuisine: "Mexican" });
    await pick(page);
    await expect(page.locator("#gp-reasons")).toContainText("3 of 3 cuisine preferences matched");
    await expect(page.locator("#gp-reasons")).toContainText("1 diner has no cuisine preference");
  });

  test("no vegetarian reason is shown when nobody is vegetarian-only", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Thai" });
    await pick(page);
    await expect(page.locator("#gp-reasons")).not.toContainText("Vegetarian");
  });

  test("vegetarian hard constraint is respected on real data", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Korean" });
    await setDiner(page, 1, { veg: true });
    await pick(page);
    const rs = await restaurants(page);
    const name = await winnerName(page);
    expect(rs.find((r) => r.n === name).veg).toBe(true);
    await expect(page.locator("#gp-reasons")).toContainText("Vegetarian constraint satisfied");
    await expect(page.locator("#gp-menu-link")).toHaveAttribute("href", /veg=1/);
  });

  test("vegetarian hard constraint beats a higher cuisine score", async ({ page }) => {
    await open(page);
    const names = await page.evaluate(() => {
      const G = window.GroupConsensus;
      const meat = { id: 900, n: "Aardvark Grill", c: "Testish", city: "Raleigh", m: [["Steak", 20, "", false], ["Ribs", 22, "", false]] };
      const veg = { id: 901, n: "Zed Greens", c: "Testish", city: "Raleigh", m: [["Bowl A", 12, "", true], ["Bowl B", 13, "", true]] };
      const r = G.rank([{ cuisine: "Testish", veg: false }, { cuisine: "Testish", veg: true }], "Raleigh", [meat, veg]);
      return r.ranked.map((x) => x.restaurant.n);
    });
    expect(names).toEqual(["Zed Greens"]); // Aardvark would win A-Z, but it is excluded
  });

  test("a menu with no vegetarian data is not treated as a violation", async ({ page }) => {
    await open(page);
    const out = await page.evaluate(() => {
      const G = window.GroupConsensus;
      const unknown = { id: 902, n: "Mystery Cafe", c: "Testish", city: "Raleigh", m: [["House dish", 10, ""]] };
      return { friendly: G.isVegFriendly(unknown), count: G.vegDishCount(unknown),
        status: G.rank([{ cuisine: "Testish", veg: true }, { cuisine: "", veg: false }], "Raleigh", [unknown]).status };
    });
    expect(out).toEqual({ friendly: true, count: null, status: "ok" });
  });

  test("same inputs return the same ranking, even after a reload", async ({ page }) => {
    await open(page);
    await page.locator("#gp-city").selectOption("Cary");
    await setDiner(page, 0, { cuisine: "Mexican" });
    await setDiner(page, 1, { cuisine: "Thai" });
    await pick(page);
    const first = { w: await winnerName(page), r: await rankingText(page) };
    await pick(page);
    expect({ w: await winnerName(page), r: await rankingText(page) }).toEqual(first);
    await page.reload();
    await page.locator("#gp-city").selectOption("Cary");
    await setDiner(page, 0, { cuisine: "Mexican" });
    await setDiner(page, 1, { cuisine: "Thai" });
    await pick(page);
    expect({ w: await winnerName(page), r: await rankingText(page) }).toEqual(first);
  });

  test("ties are broken A-Z, every time", async ({ page }) => {
    await open(page);
    const rs = await restaurants(page);
    const expected = rs.filter((r) => ["Italian", "Indian"].includes(r.c)).map((r) => r.n).sort(byName)[0];
    await setDiner(page, 0, { cuisine: "Italian" });
    await setDiner(page, 1, { cuisine: "Indian" });
    for (let i = 0; i < 2; i++) {
      await pick(page);
      expect(await winnerName(page)).toBe(expected);
    }
  });

  test("shows a conflict when no restaurant in the city serves any requested cuisine", async ({ page }) => {
    await open(page);
    const rs = await restaurants(page);
    // Precondition from the inherited data: Durham has no Ethiopian or Korean place.
    expect(rs.filter((r) => r.city === "Durham" && ["Ethiopian", "Korean"].includes(r.c))).toHaveLength(0);
    await page.locator("#gp-city").selectOption("Durham");
    await setDiner(page, 0, { cuisine: "Ethiopian" });
    await setDiner(page, 1, { cuisine: "Korean" });
    await pick(page);
    await expect(page.locator("#gp-result")).toHaveAttribute("data-state", "conflict");
    await expect(page.locator("#gp-conflict-message")).toContainText("Durham");
    await expect(page.locator("#gp-winner-name")).toHaveCount(0);
    await expect(page.locator("#gp-breakdown li")).toHaveCount(2);
  });

  test("rank reports a hard-constraint conflict when nothing is eligible", async ({ page }) => {
    await open(page);
    const out = await page.evaluate(() => {
      const meat = { id: 903, n: "Only Meat", c: "Testish", city: "Raleigh", m: [["Steak", 20, "", false]] };
      const r = window.GroupConsensus.rank([{ cuisine: "Testish", veg: true }, { cuisine: "", veg: false }], "Raleigh", [meat]);
      return { status: r.status, count: r.ranked.length };
    });
    expect(out).toEqual({ status: "conflict-hard", count: 0 });
  });

  test("rank rejects fewer than two or more than four diners", async ({ page }) => {
    await open(page);
    const out = await page.evaluate(() => {
      const G = window.GroupConsensus, d = { cuisine: "", veg: false };
      return [G.rank([d], "").status, G.rank([d, d, d, d, d], "").status];
    });
    expect(out).toEqual(["invalid", "invalid"]);
  });

  test("every diner appears in the explanation", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await page.locator("#gp-add").click();
    await setDiner(page, 0, { cuisine: "Thai" });
    await setDiner(page, 1, { cuisine: "Italian" });
    await setDiner(page, 2, { cuisine: "Mexican", veg: true });
    await pick(page);
    await expect(page.locator("#gp-breakdown li")).toHaveCount(4);
    await expect(page.locator("#gp-breakdown")).toContainText("Diner 4: no cuisine preference");
  });

  test("editing inputs hides a stale result", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Thai" });
    await pick(page);
    await expect(page.locator("#gp-result")).toBeVisible();
    await setDiner(page, 0, { cuisine: "Italian" });
    await expect(page.locator("#gp-result")).toBeHidden();
  });

  test("reset returns to two blank diners", async ({ page }) => {
    await open(page);
    await page.locator("#gp-add").click();
    await page.locator("#gp-add").click();
    await page.locator("#gp-city").selectOption("Durham");
    await setDiner(page, 0, { cuisine: "Thai", veg: true });
    await pick(page);
    await page.locator("#gp-reset").click();
    await expect(diners(page)).toHaveCount(2);
    await expect(page.locator("#gp-city")).toHaveValue("");
    for (let i = 0; i < 2; i++) {
      await expect(diners(page).nth(i).locator(".gp-cuisine")).toHaveValue("");
      await expect(diners(page).nth(i).locator(".gp-veg")).not.toBeChecked();
    }
    await expect(page.locator("#gp-result")).toBeHidden();
  });

  test("the winner links to the existing menu page", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Mexican" });
    await setDiner(page, 1, { cuisine: "Mexican" });
    await pick(page);
    const name = await winnerName(page);
    await page.locator("#gp-menu-link").click();
    await page.waitForURL(/menu\.html\?id=\d+/);
    await expect(page.locator("h1").first()).toContainText(name);
  });

  test("reload keeps the feature working", async ({ page }) => {
    await open(page);
    await setDiner(page, 0, { cuisine: "Thai" });
    await pick(page);
    await page.reload();
    await expect(diners(page)).toHaveCount(2);
    await setDiner(page, 0, { cuisine: "Thai" });
    await pick(page);
    await expect(page.locator("#gp-winner-name")).toBeVisible();
  });
});
