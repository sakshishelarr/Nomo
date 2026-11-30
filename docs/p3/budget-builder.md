# M2 - Smart Meal Budget Builder

Owner: Vedant (Group 9). Branch: `feature/p3-budget-builder`.

**Milestone statement.** NOMO can now build a meal from an existing restaurant menu that stays within a user-defined spending limit and clearly shows the total and the remaining budget.

## Files

| File | Purpose |
| --- | --- |
| `apps/web/budget-builder.html` | New page. Same nav, footer, theme and auth dialog shell as inherited pages. Page-only styles are scoped to `.bb-*`. |
| `apps/web/js/p3/budget-builder.js` | Validation, meal algorithm and page wiring. Exposes `window.NomoBudgetBuilder` (`parseBudget`, `buildMeal`, `formatMoney`, `mount`) and also works under `require()` in Node. |
| `tests/p3-budget-builder.spec.js` | 24 Playwright tests. |

No inherited file was changed. The page reads inherited globals from `js/app.js`:

- `R`: the restaurant catalog. Each menu item is `[name, price, description, isVegetarian]`.
- `cart`, `cSave`, `toast`: the inherited cart storage (`nomo_cart`) and UI helpers, used only by "Add meal to cart".

No restaurant or menu data is duplicated.

## How to use

1. `npm start`, open `http://localhost:3000/budget-builder.html`.
2. Choose a restaurant (grouped by city), enter a budget, optionally tick **Vegetarian dishes only**.
3. Press **Build my meal**.
4. The result lists the dishes, budget, meal total and remaining amount. **Add meal to cart** sends the meal to the inherited cart. **View full menu** opens the inherited menu page (with the vegetarian filter carried over).
5. **Reset** clears everything.

`budget-builder.html?id=<restaurantId>` preselects a restaurant, so Quick Pick or the menu page can link straight in. Unknown ids are ignored.

## Algorithm

Deterministic and intentionally simple:

1. **Eligible dishes:** the restaurant's full inherited menu, or only items whose inherited vegetarian flag is `true` when the filter is on.
2. **Order:** price, highest first. Equal prices keep their inherited menu order (stable tie-break).
3. **Pick:** walk the ordered list once. Take a dish if `total + price <= budget`, otherwise skip it and keep going.

Each dish is used at most once. All arithmetic is in integer cents.

Why highest price first: the meal starts with a substantial dish instead of a pile of sides, and the walk keeps filling leftover room with smaller dishes. Why skip instead of stop: stopping at the first dish that does not fit (as the playbook sketch suggests) can leave obvious room unused. Skipping still never exceeds the budget.

Guarantees (checked by tests over every inherited restaurant):

- `total <= budget`, always.
- `remaining == budget - total`.
- No dish appears twice.
- With the vegetarian filter on, every dish is vegetarian in the inherited data.
- When the walk ends, no unused eligible dish fits in the remaining amount.
- Same inputs give the same meal.

This is not an optimizer. It does not guarantee the closest possible total to the budget, and it does not balance courses (main/side/dessert), because the inherited data has no course field.

## Budget validation

The budget is parsed as text, not as a float, so values like `0.29` never pick up rounding error. A leading `$` is allowed.

| Input | Result |
| --- | --- |
| empty | "Enter a budget to build a meal." |
| `0`, `0.00` | "Budget must be greater than $0." |
| `-15` | "Budget must be greater than $0." |
| `twenty`, `12,50`, `1e3` | "Budget must be a number, like 25 or 18.50." (commas are rejected so `12,50` is never read as $1,250) |
| `12.345` | "Use at most two decimal places (cents)." |
| above `10000` | "Budget must be $10000.00 or less." |
| no restaurant chosen | "Choose a restaurant first." |

Invalid input shows the message, marks the field `aria-invalid`, and shows no meal.

## Edge cases

- **Budget below the cheapest eligible dish:** no-meal state, e.g. "No dish at Tiffin Trails fits a $4.99 budget. The cheapest dish costs $5.00." With the vegetarian filter on, the message says "vegetarian dish" and suggests turning the filter off.
- **No eligible dishes at all:** separate message. Every inherited restaurant currently has at least one vegetarian dish, so this is a defensive path.
- **Budget equals a dish price:** the dish is included (`<=`), remaining is $0.00.
- **Very large budget:** every menu dish once, total equals the menu sum.
- **Inputs change after a result is shown:** the result is cleared so a stale meal is never displayed against new inputs.
- **Cart already holds another restaurant's dishes:** same confirm prompt as the inherited menu page. Cancel leaves the cart untouched.

## Known limitations

- The budget covers menu prices only. The inherited cart adds 7.25% tax, a $1.99 service fee and an optional tip at checkout, so the checkout total will be higher than the meal total. The page states this next to the budget field and under the result.
- "Add meal to cart" adds one of each dish. If the cart already has some of those dishes from the same restaurant, quantities go up by one.

## Tests

`npx playwright test tests/p3-budget-builder.spec.js` (24 tests). Mapping to the playbook's 15 required cases:

| # | Required case | Test |
| --- | --- | --- |
| 1 | page loads | page loads with its controls and no script errors |
| 2 | restaurant selector works | restaurant selector offers every inherited restaurant and accepts a choice |
| 3 | budget input required | budget is required |
| 4 | zero budget rejected | zero budget is rejected |
| 5 | negative budget rejected | negative budget is rejected |
| 6 | non-numeric budget rejected | non-numeric budget is rejected |
| 7 | meal generated for valid budget | a valid budget generates a meal from the inherited menu |
| 8 | total never exceeds budget | meal total never exceeds the budget |
| 9 | remaining budget correct | remaining budget equals budget minus total |
| 10 | different restaurant changes options | different restaurants build from their own inherited menus |
| 11 | vegetarian-only uses vegetarian items | vegetarian-only uses only dishes the inherited data marks vegetarian |
| 12 | too-small budget shows message | a budget too small for any dish shows a clear no-meal state |
| 13 | large budget remains valid | a large budget includes each menu dish exactly once |
| 14 | same inputs deterministic | same inputs always produce the same meal, including after reload |
| 15 | reset clears result | reset clears the result, inputs and errors |

Additional tests: restaurant required, fractions of a cent rejected, exact-fit boundary ($21 vs $20.99), vegetarian-aware too-small message, invariant sweep over all 50 inherited restaurants, stale result cleared on input change, URL preselect, add-to-cart writes the inherited cart and the cart page shows it, and the replace-cart confirmation.

## Demo script (about 40 seconds)

1. Open Budget Builder, pick **Nonna Fornace**, budget **30** → Beef Ragù Pappardelle + Seasonal House Salad, total $30.00, remaining $0.00.
2. Tick **Vegetarian dishes only**, build again → Cacio e Pepe + Margherita Pizza, $30.00.
3. Change budget to **5** → "No vegetarian dish at Nonna Fornace fits a $5.00 budget..." (cheapest vegetarian dish is $7.00).
4. Budget **30**, untick vegetarian, build, **Add meal to cart** → **Go to cart**: same two dishes, subtotal $30.00 in the inherited cart.
5. Back, enter **abc** → validation message. **Reset**.
