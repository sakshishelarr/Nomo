const { test, expect } = require("@playwright/test");
const { cleanPage } = require("./helpers");


test.describe("Project 3 Quick Pick", () => {

  test.beforeEach(async ({ page }) => {
    await cleanPage(page, "/quick-pick.html");
  });


  test("loads the Quick Pick page", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: /can't decide\? let nomo pick/i
      })
    ).toBeVisible();
  });


  test("shows the city selector", async ({ page }) => {
    await expect(
      page.getByLabel("City")
    ).toBeVisible();

    await expect(
      page.getByLabel("City").locator("option")
    ).not.toHaveCount(1);
  });


  test("shows the cuisine selector", async ({ page }) => {
    await expect(
      page.getByLabel("Cuisine")
    ).toBeVisible();

    await expect(
      page.getByLabel("Cuisine")
    ).toContainText("Indian");
  });


  test("shows the vegetarian option", async ({ page }) => {
    await expect(
      page.getByLabel(/must have vegetarian options/i)
    ).toBeVisible();
  });


  test("shows recommendation priority choices", async ({ page }) => {
    await expect(
      page.getByLabel("What matters most?")
    ).toContainText("Top rated");

    await expect(
      page.getByLabel("What matters most?")
    ).toContainText("Budget friendly");
  });


  test("returns a recommendation", async ({ page }) => {
    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-result")).toBeVisible();

    await expect(page.locator("#qp-name"))
      .not.toHaveText("");
  });


  test("Raleigh Indian choice returns Tiffin Trails", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");
    await page.getByLabel("Cuisine").selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-name"))
      .toContainText("Tiffin Trails");
  });


  test("Charlotte Indian choice returns Cardamom Courtyard", async ({ page }) => {
    await page.getByLabel("City").selectOption("Charlotte");
    await page.getByLabel("Cuisine").selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-name"))
      .toContainText("Cardamom Courtyard");
  });


  test("explains the selected city", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-reasons"))
      .toContainText("Located in Raleigh");
  });


  test("explains the selected cuisine", async ({ page }) => {
    await page.getByLabel("Cuisine").selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-reasons"))
      .toContainText("Indian cuisine");
  });


  test("vegetarian mode returns a restaurant with vegetarian options", async ({ page }) => {
    await page.getByLabel(
      /must have vegetarian options/i
    ).check();

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-result"))
      .toHaveAttribute("data-vegetarian", "true");

    await expect(page.locator("#qp-reasons"))
      .toContainText("Has vegetarian menu options");
  });


  test("the same inputs produce the same recommendation", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");
    await page.getByLabel("Cuisine").selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    const first = await page.locator("#qp-result")
      .getAttribute("data-restaurant-name");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    const second = await page.locator("#qp-result")
      .getAttribute("data-restaurant-name");

    expect(second).toBe(first);
  });


  test("different cuisine choices can produce different restaurants", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");

    await page.getByLabel("Cuisine")
      .selectOption("Italian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    const italian = await page.locator("#qp-result")
      .getAttribute("data-restaurant-name");

    await page.getByLabel("Cuisine")
      .selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    const indian = await page.locator("#qp-result")
      .getAttribute("data-restaurant-name");

    expect(indian).not.toBe(italian);
  });


  test("reset clears the current recommendation", async ({ page }) => {
    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-result")).toBeVisible();

    await page.getByRole("button", {
      name: "Reset"
    }).click();

    await expect(page.locator("#qp-result")).toBeHidden();

    await expect(page.getByLabel("City"))
      .toHaveValue("all");

    await expect(page.getByLabel("Cuisine"))
      .toHaveValue("all");
  });


  test("no matching restaurant shows a useful empty state", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");
    await page.getByLabel("Cuisine").selectOption("Vietnamese");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-result")).toBeHidden();

    await expect(page.locator("#qp-empty"))
      .toBeVisible();

    await expect(page.locator("#qp-empty"))
      .toContainText(/no restaurant matches/i);
  });


  test("recommended restaurant links to its existing menu", async ({ page }) => {
    await page.getByLabel("City").selectOption("Raleigh");
    await page.getByLabel("Cuisine").selectOption("Indian");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-menu"))
      .toHaveAttribute("href", "menu.html?id=1");
  });


  test("budget priority favors a low price tier", async ({ page }) => {
    await page.getByLabel("What matters most?")
      .selectOption("budget");

    await page.getByRole("button", {
      name: /pick for me/i
    }).click();

    await expect(page.locator("#qp-result"))
      .toHaveAttribute("data-price", "$");
  });

});
