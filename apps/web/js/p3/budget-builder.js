/*
 * Project 3 (Group 9) - M2 Smart Meal Budget Builder
 *
 * Builds a meal from an inherited NOMO restaurant menu without going over a
 * user-entered budget. Reads the inherited restaurant catalog `R` from
 * js/app.js (each menu item is [name, price, description, isVegetarian]) and
 * the inherited cart helpers (`cart`, `cSave`, `toast`). It never edits them.
 *
 * Algorithm (deterministic, see docs/p3/budget-builder.md):
 *   1. Eligible dishes = the restaurant's menu, or only vegetarian dishes when
 *      the vegetarian filter is on.
 *   2. Sort by price, highest first; equal prices keep their menu order.
 *   3. Walk the sorted list once and take each dish if it still fits
 *      (running total + price <= budget). Dishes that do not fit are skipped.
 *   Each dish is used at most once. All money is handled in integer cents.
 */
(function (root) {
  "use strict";

  const MAX_BUDGET_CENTS = 1000000; // $10,000 sanity ceiling

  const toCents = dollars => Math.round(Number(dollars) * 100);

  function formatMoney(cents) {
    const sign = cents < 0 ? "-" : "";
    const abs = Math.abs(cents);
    return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  }

  /*
   * Validate the raw budget text. Parsed as a string so that values such as
   * 0.29 never pick up floating-point error.
   * Returns { ok: true, cents } or { ok: false, code, message }.
   */
  function parseBudget(raw) {
    const text = String(raw ?? "").trim().replace(/^\$\s*/, "");
    if (!text) return { ok: false, code: "required", message: "Enter a budget to build a meal." };
    if (/^-/.test(text)) return { ok: false, code: "negative", message: "Budget must be greater than $0." };
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) {
      return { ok: false, code: "not-a-number", message: "Budget must be a number, like 25 or 18.50." };
    }
    const [whole, frac = ""] = text.split(".");
    if (frac.length > 2) {
      return { ok: false, code: "precision", message: "Use at most two decimal places (cents)." };
    }
    const cents = Number(whole || "0") * 100 + Number(frac.padEnd(2, "0") || "0");
    if (cents <= 0) return { ok: false, code: "zero", message: "Budget must be greater than $0." };
    if (cents > MAX_BUDGET_CENTS) {
      return { ok: false, code: "too-large", message: `Budget must be ${formatMoney(MAX_BUDGET_CENTS)} or less.` };
    }
    return { ok: true, cents };
  }

  /*
   * Pure meal builder. `menu` is an inherited menu array.
   * Returns:
   *   status: "ok" | "too-small" | "no-eligible"
   *   items: [{ index, name, priceCents, veg }] in the order they were picked
   *   totalCents, remainingCents, budgetCents
   *   eligibleCount, skipped (eligible dishes left out)
   *   cheapestEligibleCents (null when nothing is eligible)
   */
  function buildMeal(menu, budgetCents, options = {}) {
    const vegOnly = Boolean(options.vegOnly);
    if (!Number.isInteger(budgetCents) || budgetCents <= 0) {
      throw new RangeError("budgetCents must be a positive integer");
    }
    const eligible = (menu || [])
      .map((m, index) => ({ index, name: m[0], priceCents: toCents(m[1]), veg: m[3] === true }))
      .filter(d => Number.isFinite(d.priceCents) && d.priceCents > 0)
      .filter(d => !vegOnly || d.veg);

    const base = { budgetCents, vegOnly, eligibleCount: eligible.length };
    if (!eligible.length) {
      return { ...base, status: "no-eligible", items: [], totalCents: 0, remainingCents: budgetCents, skipped: 0, cheapestEligibleCents: null };
    }

    const ordered = eligible.slice().sort((a, b) => b.priceCents - a.priceCents || a.index - b.index);
    const items = [];
    let total = 0;
    for (const dish of ordered) {
      if (total + dish.priceCents <= budgetCents) {
        items.push(dish);
        total += dish.priceCents;
      }
    }
    const cheapest = ordered[ordered.length - 1].priceCents;
    return {
      ...base,
      status: items.length ? "ok" : "too-small",
      items,
      totalCents: total,
      remainingCents: budgetCents - total,
      skipped: eligible.length - items.length,
      cheapestEligibleCents: cheapest
    };
  }

  /* ---------------------------------------------------------------- UI --- */

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const catalog = () => (typeof R !== "undefined" && Array.isArray(R) ? R : []);

  function restaurantOptions(list) {
    const cities = [];
    list.forEach(r => { if (!cities.includes(r.city)) cities.push(r.city); });
    return `<option value="">Choose a restaurant</option>` + cities.map(city =>
      `<optgroup label="${esc(city)}">` +
      list.filter(r => r.city === city).map(r => `<option value="${r.id}">${esc(r.n)} · ${esc(r.c)}</option>`).join("") +
      `</optgroup>`
    ).join("");
  }

  function mount() {
    const $ = id => document.getElementById(id);
    const form = $("bb-form");
    if (!form) return;
    const select = $("bb-restaurant"), budget = $("bb-budget"), veg = $("bb-veg");
    const error = $("bb-error"), result = $("bb-result"), placeholder = $("bb-placeholder");
    let last = null;

    select.innerHTML = restaurantOptions(catalog());
    const preset = new URLSearchParams(location.search).get("id");
    const presetValid = preset !== null && /^\d+$/.test(preset) && catalog().some(r => String(r.id) === preset);
    const defaultRestaurant = presetValid ? preset : "";
    select.value = defaultRestaurant;

    const clearResult = () => {
      last = null;
      result.hidden = true;
      result.innerHTML = "";
      result.dataset.bbStatus = "";
      if (placeholder) placeholder.hidden = false;
    };
    const showError = message => {
      error.textContent = message;
      clearResult();
    };

    function render(restaurant, meal) {
      result.hidden = false;
      if (placeholder) placeholder.hidden = true;
      result.dataset.bbStatus = meal.status;
      const vegNote = meal.vegOnly ? "vegetarian " : "";
      if (meal.status !== "ok") {
        const why = meal.status === "no-eligible"
          ? `${esc(restaurant.n)} has no ${vegNote}dishes on its menu.`
          : `No ${vegNote}dish at ${esc(restaurant.n)} fits a ${formatMoney(meal.budgetCents)} budget. The cheapest ${vegNote}dish costs ${formatMoney(meal.cheapestEligibleCents)}.`;
        result.innerHTML = `<div class="bb-empty" id="bb-empty" role="status"><span class="cart-kicker">NO MEAL THIS TIME</span><h3>Nothing fits yet.</h3><p id="bb-empty-message">${why}</p><p class="bb-hint">Try a larger budget${meal.vegOnly ? ", turn off the vegetarian filter," : ""} or pick another restaurant.</p></div>`;
        return;
      }
      result.innerHTML = `
        <span class="cart-kicker">YOUR MEAL AT ${esc(restaurant.n.toUpperCase())}</span>
        <h3 id="bb-title">${meal.items.length} dish${meal.items.length === 1 ? "" : "es"} within ${formatMoney(meal.budgetCents)}</h3>
        <ul class="bb-items" id="bb-items">${meal.items.map(d => `
          <li class="bb-item" data-bb-name="${esc(d.name)}" data-bb-price="${d.priceCents}" data-bb-veg="${d.veg}">
            <span class="bb-item-name">${esc(d.name)}${d.veg ? ' <span class="bb-veg-tag" title="Vegetarian">V</span>' : ""}</span>
            <span class="bb-item-price">${formatMoney(d.priceCents)}</span>
          </li>`).join("")}
        </ul>
        <div class="sl"><span>Budget</span><span id="bb-budget-echo" data-bb-cents="${meal.budgetCents}">${formatMoney(meal.budgetCents)}</span></div>
        <div class="sl t"><span>Meal total</span><span id="bb-total" data-bb-cents="${meal.totalCents}">${formatMoney(meal.totalCents)}</span></div>
        <div class="sl bb-remaining"><span>Remaining</span><span id="bb-remaining" data-bb-cents="${meal.remainingCents}">${formatMoney(meal.remainingCents)}</span></div>
        <p class="bb-note" id="bb-note">Menu prices before tax, service fee and tip. Picked the priciest ${vegNote}dish that fits first, then added each next dish that still fit.${meal.skipped ? ` ${meal.skipped} ${vegNote}dish${meal.skipped === 1 ? "" : "es"} left out to stay on budget.` : ""}</p>
        <div class="bb-actions">
          <button class="btn" type="button" id="bb-add-cart">Add meal to cart</button>
          <a class="btn o" id="bb-menu-link" href="menu.html?id=${restaurant.id}${meal.vegOnly ? "&veg=1" : ""}">View full menu</a>
        </div>`;
      $("bb-add-cart").addEventListener("click", addToCart);
    }

    function generate() {
      error.textContent = "";
      const restaurant = catalog().find(r => String(r.id) === select.value);
      if (!restaurant) return showError("Choose a restaurant first.");
      const parsed = parseBudget(budget.value);
      if (!parsed.ok) {
        budget.setAttribute("aria-invalid", "true");
        return showError(parsed.message);
      }
      budget.removeAttribute("aria-invalid");
      const meal = buildMeal(restaurant.m, parsed.cents, { vegOnly: veg.checked });
      last = { restaurant, meal };
      render(restaurant, meal);
    }

    /* Reuses the inherited cart storage shape: cart = { rid, items: { name: { p, q } } } */
    function addToCart() {
      if (!last || last.meal.status !== "ok" || typeof cart === "undefined") return;
      const { restaurant, meal } = last;
      if (cart.rid !== restaurant.id && Object.keys(cart.items).length &&
          !confirm("Your cart has dishes from another restaurant. Start a new cart?")) return;
      if (cart.rid !== restaurant.id) cart = { rid: restaurant.id, items: {} };
      meal.items.forEach(d => {
        const line = cart.items[d.name] || (cart.items[d.name] = { p: d.priceCents / 100, q: 0 });
        line.q += 1;
      });
      if (typeof cSave === "function") cSave();
      if (typeof toast === "function") toast(`Added ${meal.items.length} dish${meal.items.length === 1 ? "" : "es"} to your cart`);
      const btn = $("bb-add-cart");
      btn.outerHTML = `<a class="btn" id="bb-go-cart" href="cart.html">Go to cart →</a>`;
    }

    function reset() {
      select.value = defaultRestaurant;
      budget.value = "";
      budget.removeAttribute("aria-invalid");
      veg.checked = false;
      error.textContent = "";
      clearResult();
    }

    form.addEventListener("submit", e => { e.preventDefault(); generate(); });
    $("bb-reset").addEventListener("click", reset);
    [select, veg].forEach(el => el.addEventListener("change", clearResult));
    budget.addEventListener("input", clearResult);
    clearResult();
  }

  const api = { parseBudget, buildMeal, formatMoney, mount, MAX_BUDGET_CENTS };
  root.NomoBudgetBuilder = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
