const { test, expect } = require("@playwright/test");

test("Project 3 M0: Quick Pick satisfies hard dining constraints", async ({ page }) => {
  const scenarios = [
    { city: "Raleigh", cuisine: "Indian", vegetarian: true, priority: "rating" },
    { city: "Raleigh", cuisine: "Japanese", vegetarian: false, priority: "budget" },
    { city: "Raleigh", cuisine: "Chinese", vegetarian: true, priority: "rating" },

    { city: "Durham", cuisine: "Indian", vegetarian: true, priority: "rating" },
    { city: "Durham", cuisine: "Vietnamese", vegetarian: true, priority: "budget" },
    { city: "Durham", cuisine: "Japanese", vegetarian: false, priority: "rating" },

    { city: "Charlotte", cuisine: "Indian", vegetarian: true, priority: "rating" },
    { city: "Charlotte", cuisine: "Vietnamese", vegetarian: true, priority: "budget" },
    { city: "Charlotte", cuisine: "Korean", vegetarian: false, priority: "rating" },

    { city: "Cary", cuisine: "Chinese", vegetarian: true, priority: "rating" },
    { city: "Cary", cuisine: "Thai", vegetarian: false, priority: "budget" },

    { city: "Chapel Hill", cuisine: "Korean", vegetarian: true, priority: "rating" }
  ];

  let passed = 0;

  for (const scenario of scenarios) {
    await page.goto("/quick-pick.html");

    await page.getByLabel("City").selectOption(scenario.city);
    await page.getByLabel("Cuisine").selectOption(scenario.cuisine);
    await page.getByLabel("What matters most?").selectOption(scenario.priority);

    if (scenario.vegetarian) {
      await page.getByLabel(/must have vegetarian options/i).check();
    }

    await page.getByRole("button", { name: /pick for me/i }).click();

    const result = page.locator("#qp-result");

    if (!(await result.isVisible())) {
      continue;
    }

    const resultCity = await result.getAttribute("data-city");
    const resultCuisine = await result.getAttribute("data-cuisine");
    const resultVegetarian = await result.getAttribute("data-vegetarian");

    const cityMatches = resultCity === scenario.city;
    const cuisineMatches = resultCuisine === scenario.cuisine;
    const vegetarianMatches =
      !scenario.vegetarian || resultVegetarian === "true";

    if (cityMatches && cuisineMatches && vegetarianMatches) {
      passed++;
    }
  }

  const percentage = Math.round((passed / scenarios.length) * 100);

  console.log(
    `P3 M0 RESULT: ${passed}/${scenarios.length} scenarios = ${percentage}% constraint satisfaction`
  );

  expect(percentage).toBeGreaterThanOrEqual(90);
});
