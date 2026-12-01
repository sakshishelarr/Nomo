/*
 * NOMO Project 3 - M4 Group Dining Consensus
 *
 * Loaded AFTER js/app.js. It reuses the inherited restaurant data (R) and the
 * shared-side list (SIDES) from app.js and does not duplicate the catalog.
 * Everything lives inside this function so it cannot clash with app.js globals.
 *
 * Rules (also documented in docs/p3/group-consensus.md):
 *  - 2 to 4 diners; the group picks one shared city (or "Any city").
 *  - HARD constraints: shared city, and vegetarian-only (if ANY diner ticks it,
 *    the restaurant must be vegetarian-friendly, because everyone eats there).
 *  - SOFT preference: cuisine. Score = number of diners whose cuisine matches.
 *  - Rank by score (high to low), then restaurant name A-Z. No randomness.
 */
(function () {
  "use strict";

  const MIN_DINERS = 2;
  const MAX_DINERS = 4;
  // A restaurant is vegetarian-friendly when it has at least this many
  // vegetarian dishes, NOT counting the 3 shared sides app.js adds to every menu.
  const MIN_VEG_DISHES = 2;

  const allRestaurants = () => (typeof R !== "undefined" ? R : []);
  const sharedSideNames = () =>
    new Set((typeof SIDES !== "undefined" ? SIDES : []).map((s) => s[0]));
  const byName = (a, b) => a.localeCompare(b, "en");

  // Dish format in app.js: [name, price, description, isVegetarian]
  // Returns null when a restaurant has no vegetarian data at all ("unknown").
  function vegDishCount(r) {
    const dishes = Array.isArray(r.m) ? r.m : [];
    if (!dishes.some((d) => typeof d[3] === "boolean")) return null;
    const shared = sharedSideNames();
    return dishes.filter((d) => d[3] === true && !shared.has(d[0])).length;
  }

  // Unknown data is not treated as a violation ("when compatibility data is known").
  function isVegFriendly(r) {
    const n = vegDishCount(r);
    return n === null || n >= MIN_VEG_DISHES;
  }

  function rank(diners, city, restaurants) {
    const list = restaurants || allRestaurants();
    const n = diners.length;
    if (n < MIN_DINERS || n > MAX_DINERS) {
      return { status: "invalid", ranked: [], n: n, stated: 0, vegDiners: 0, city: city || "" };
    }
    const stated = diners.filter((d) => d.cuisine).length;
    const vegDiners = diners.filter((d) => d.veg).length;

    const eligible = list.filter(
      (r) => (!city || r.city === city) && (vegDiners === 0 || isVegFriendly(r))
    );
    const ranked = eligible
      .map((r) => ({
        restaurant: r,
        matched: diners.filter((d) => d.cuisine && d.cuisine === r.c).length,
      }))
      .sort((a, b) => b.matched - a.matched || byName(a.restaurant.n, b.restaurant.n));

    let status = "ok";
    if (!ranked.length) status = "conflict-hard";
    else if (stated > 0 && ranked[0].matched === 0) status = "conflict-cuisine";
    return { status: status, ranked: ranked, n: n, stated: stated, vegDiners: vegDiners, city: city || "" };
  }

  function explain(result, diners) {
    const top = result.ranked[0];
    const r = top.restaurant;
    const reasons = [];
    if (result.city) reasons.push("Located in " + r.city + " (your shared city)");
    if (result.stated > 0) {
      const who = diners
        .map((d, i) => (d.cuisine && d.cuisine === r.c ? "Diner " + (i + 1) : null))
        .filter(Boolean);
      reasons.push(
        top.matched + " of " + result.stated + " cuisine preference" +
          (result.stated === 1 ? "" : "s") + " matched (" + who.join(", ") + ")"
      );
      const flexible = result.n - result.stated;
      if (flexible > 0) {
        reasons.push(flexible + (flexible === 1 ? " diner has" : " diners have") + " no cuisine preference");
      }
    } else {
      reasons.push("No cuisine preferences were entered, so eligible restaurants tie and A-Z order decides");
    }
    if (result.vegDiners > 0) {
      const c = vegDishCount(r);
      reasons.push(
        c === null
          ? "Vegetarian constraint: no vegetarian data for this menu, so it was not excluded"
          : "Vegetarian constraint satisfied: " + c + " vegetarian dishes besides the shared sides"
      );
    }
    return reasons;
  }

  function breakdown(diners, r) {
    return diners.map((d, i) => {
      let text;
      if (!d.cuisine) text = "no cuisine preference (flexible)";
      else if (r && d.cuisine === r.c) text = d.cuisine + " - matched";
      else if (r) text = d.cuisine + " - not matched";
      else text = d.cuisine;
      if (d.veg) {
        if (!r) text += ", vegetarian-only";
        else text += vegDishCount(r) === null ? ", vegetarian-only (menu data unavailable)" : ", vegetarian-only - satisfied";
      }
      return "Diner " + (i + 1) + ": " + text;
    });
  }

  const api = {
    MIN_DINERS: MIN_DINERS,
    MAX_DINERS: MAX_DINERS,
    MIN_VEG_DISHES: MIN_VEG_DISHES,
    rank: rank,
    isVegFriendly: isVegFriendly,
    vegDishCount: vegDishCount,
    getRestaurants: allRestaurants,
  };
  if (typeof window !== "undefined") window.GroupConsensus = api;

  /* ---------------- UI ---------------- */
  if (typeof document === "undefined" || !document.getElementById("gp-diners")) return;

  const byId = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const blank = () => ({ cuisine: "", veg: false });
  const state = { city: "", diners: [blank(), blank()] };

  const dinersEl = byId("gp-diners");
  const countEl = byId("gp-count");
  const addBtn = byId("gp-add");
  const pickBtn = byId("gp-pick");
  const resetBtn = byId("gp-reset");
  const cityEl = byId("gp-city");
  const resultEl = byId("gp-result");

  const cuisines = [...new Set(allRestaurants().map((r) => r.c))].sort(byName);
  const cities = [...new Set(allRestaurants().map((r) => r.city))].sort(byName);

  function renderCity() {
    cityEl.innerHTML =
      '<option value="">Any city</option>' +
      cities.map((c) => '<option value="' + esc(c) + '">' + esc(c) + ", NC</option>").join("");
    cityEl.value = state.city;
  }

  function renderDiners() {
    dinersEl.innerHTML = state.diners
      .map((d, i) => {
        const opts =
          '<option value="">No preference</option>' +
          cuisines
            .map((c) => '<option value="' + esc(c) + '"' + (c === d.cuisine ? " selected" : "") + ">" + esc(c) + "</option>")
            .join("");
        return (
          '<li class="gp-diner" data-gp-index="' + i + '">' +
          '<span class="gp-diner-name">Diner ' + (i + 1) + "</span>" +
          '<label class="gp-field"><span>Cuisine</span><select class="gp-cuisine" aria-label="Diner ' + (i + 1) + ' cuisine">' + opts + "</select></label>" +
          '<label class="veg-toggle gp-check"><input type="checkbox" class="gp-veg"' + (d.veg ? " checked" : "") + ' aria-label="Diner ' + (i + 1) + ' vegetarian only"> <span>Vegetarian only</span></label>' +
          '<button type="button" class="btn o gp-remove" aria-label="Remove diner ' + (i + 1) + '"' + (state.diners.length <= MIN_DINERS ? " disabled" : "") + ">Remove</button>" +
          "</li>"
        );
      })
      .join("");
    countEl.textContent = state.diners.length + " of " + MAX_DINERS + " diners";
    addBtn.disabled = state.diners.length >= MAX_DINERS;
  }

  function clearResult() {
    resultEl.hidden = true;
    resultEl.dataset.state = "idle";
    resultEl.innerHTML = "";
  }

  function renderResult(result) {
    resultEl.hidden = false;
    if (result.status === "ok") {
      const top = result.ranked[0];
      const r = top.restaurant;
      const vegParam = result.vegDiners > 0 ? "&veg=1" : "";
      resultEl.dataset.state = "winner";
      resultEl.innerHTML =
        '<p class="cart-kicker">Your group\'s pick</p>' +
        '<h2 id="gp-winner-name">' + esc(r.n) + "</h2>" +
        '<p class="gp-meta">' + esc(r.c) + " &middot; " + esc(r.a) + ", " + esc(r.city) + " &middot; " + esc(r.p) + " &middot; &#9733; " + esc(r.s) + "</p>" +
        "<h3>Why this works</h3><ul id=\"gp-reasons\">" +
        explain(result, state.diners).map((t) => "<li>" + esc(t) + "</li>").join("") + "</ul>" +
        "<h3>Every diner counted</h3><ul id=\"gp-breakdown\">" +
        breakdown(state.diners, r).map((t) => "<li>" + esc(t) + "</li>").join("") + "</ul>" +
        '<p><a id="gp-menu-link" class="gp-link" href="menu.html?id=' + r.id + vegParam + '">View the menu</a></p>' +
        "<h3>Top of the ranking</h3><ol id=\"gp-ranking\">" +
        result.ranked.slice(0, 5).map((x) => "<li>" + esc(x.restaurant.n) + " (score " + x.matched + ")</li>").join("") + "</ol>";
      return;
    }

    resultEl.dataset.state = "conflict";
    resultEl.dataset.reason = result.status === "conflict-hard" ? "hard" : "cuisine";
    const where = result.city ? result.city + ", NC" : "any city";
    const wanted = [...new Set(state.diners.map((d) => d.cuisine).filter(Boolean))].join(", ");
    const message =
      result.status === "conflict-hard"
        ? "No restaurant in " + where + " meets the group's hard constraints" + (result.vegDiners ? " (at least one diner is vegetarian-only)" : "") + "."
        : "No restaurant in " + where + " serves any cuisine the group asked for (" + wanted + ").";
    resultEl.innerHTML =
      '<p class="cart-kicker">No consensus</p>' +
      '<h2 id="gp-conflict-title">No restaurant works for everyone</h2>' +
      '<p id="gp-conflict-message">' + esc(message) + "</p>" +
      "<h3>Every diner counted</h3><ul id=\"gp-breakdown\">" +
      breakdown(state.diners, null).map((t) => "<li>" + esc(t) + "</li>").join("") + "</ul>" +
      "<p>Change the city, pick different cuisines or remove a vegetarian-only constraint, then try again. Reset starts over.</p>";
  }

  dinersEl.addEventListener("change", (e) => {
    const row = e.target.closest(".gp-diner");
    if (!row) return;
    const d = state.diners[+row.dataset.gpIndex];
    if (e.target.classList.contains("gp-cuisine")) d.cuisine = e.target.value;
    else if (e.target.classList.contains("gp-veg")) d.veg = e.target.checked;
    clearResult();
  });

  dinersEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".gp-remove");
    if (!btn || state.diners.length <= MIN_DINERS) return;
    state.diners.splice(+btn.closest(".gp-diner").dataset.gpIndex, 1);
    renderDiners();
    clearResult();
  });

  addBtn.addEventListener("click", () => {
    if (state.diners.length >= MAX_DINERS) return;
    state.diners.push(blank());
    renderDiners();
    clearResult();
  });

  cityEl.addEventListener("change", () => {
    state.city = cityEl.value;
    clearResult();
  });

  pickBtn.addEventListener("click", () => renderResult(rank(state.diners, state.city)));

  resetBtn.addEventListener("click", () => {
    state.city = "";
    state.diners = [blank(), blank()];
    renderCity();
    renderDiners();
    clearResult();
  });

  renderCity();
  renderDiners();
  clearResult();
})();
