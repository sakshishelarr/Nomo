(() => {
  const byId = (id) => document.getElementById(id);

  const citySelect = byId("qp-city");
  const cuisineSelect = byId("qp-cuisine");
  const vegetarianInput = byId("qp-vegetarian");
  const prioritySelect = byId("qp-priority");
  const form = byId("qp-form");

  const result = byId("qp-result");
  const empty = byId("qp-empty");
  const name = byId("qp-name");
  const meta = byId("qp-meta");
  const reasons = byId("qp-reasons");
  const menu = byId("qp-menu");
  const reset = byId("qp-reset");

  if (typeof R === "undefined") {
    empty.hidden = false;
    empty.textContent = "Restaurant data could not be loaded.";
    return;
  }

  const restaurants = R;

  const uniqueSorted = (values) =>
    [...new Set(values.filter(Boolean))].sort((a, b) =>
      a.localeCompare(b)
    );

  const cities = uniqueSorted(restaurants.map((restaurant) => restaurant.city));
  const cuisines = uniqueSorted(restaurants.map((restaurant) => restaurant.c));

  cities.forEach((city) => {
    const option = document.createElement("option");
    option.value = city;
    option.textContent = city;
    citySelect.append(option);
  });

  cuisines.forEach((cuisine) => {
    const option = document.createElement("option");
    option.value = cuisine;
    option.textContent = cuisine;
    cuisineSelect.append(option);
  });

  function hasVegetarianOption(restaurant) {
    return restaurant.m.some((dish) => dish[3] === true);
  }

  function priceRank(price) {
    if (price === "$") return 3;
    if (price === "$$") return 2;
    if (price === "$$$") return 1;
    return 0;
  }

  function candidateRestaurants(filters) {
    return restaurants.filter((restaurant) => {
      if (
        filters.city !== "all" &&
        restaurant.city !== filters.city
      ) {
        return false;
      }

      if (
        filters.cuisine !== "all" &&
        restaurant.c !== filters.cuisine
      ) {
        return false;
      }

      if (
        filters.vegetarian &&
        !hasVegetarianOption(restaurant)
      ) {
        return false;
      }

      return true;
    });
  }

  function scoreRestaurant(restaurant, priority) {
    if (priority === "budget") {
      return priceRank(restaurant.p) * 100 + restaurant.s * 10;
    }

    return restaurant.s * 100;
  }

  function rankRestaurants(candidates, priority) {
    return [...candidates].sort((a, b) => {
      const scoreDifference =
        scoreRestaurant(b, priority) -
        scoreRestaurant(a, priority);

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      const ratingDifference = b.s - a.s;

      if (ratingDifference !== 0) {
        return ratingDifference;
      }

      return a.n.localeCompare(b.n);
    });
  }

  function getFilters() {
    return {
      city: citySelect.value,
      cuisine: cuisineSelect.value,
      vegetarian: vegetarianInput.checked,
      priority: prioritySelect.value
    };
  }

  function explanationFor(restaurant, filters) {
    const explanation = [];

    if (filters.city !== "all") {
      explanation.push(`Located in ${filters.city}`);
    }

    if (filters.cuisine !== "all") {
      explanation.push(`Matches your ${filters.cuisine} cuisine choice`);
    }

    if (filters.vegetarian) {
      explanation.push("Has vegetarian menu options");
    }

    if (filters.priority === "budget") {
      explanation.push(
        `${restaurant.p} price tier makes it a budget-friendly pick`
      );
    } else {
      explanation.push(
        `Strong ${restaurant.s.toFixed(1)}★ restaurant rating`
      );
    }

    return explanation;
  }

  function renderRestaurant(restaurant, filters) {
    empty.hidden = true;

    name.textContent = `${restaurant.e} ${restaurant.n}`;

    meta.textContent =
      `${restaurant.c} · ${restaurant.city} · ` +
      `${restaurant.p} · ${restaurant.s.toFixed(1)}★`;

    reasons.innerHTML = "";

    explanationFor(restaurant, filters).forEach((reason) => {
      const item = document.createElement("li");
      item.textContent = reason;
      reasons.append(item);
    });

    menu.href = `menu.html?id=${restaurant.id}`;

    result.dataset.restaurantId = String(restaurant.id);
    result.dataset.restaurantName = restaurant.n;
    result.dataset.city = restaurant.city;
    result.dataset.cuisine = restaurant.c;
    result.dataset.price = restaurant.p;
    result.dataset.vegetarian =
      String(hasVegetarianOption(restaurant));

    result.hidden = false;
  }

  function renderEmpty() {
    result.hidden = true;
    empty.hidden = false;
  }

  function pickRestaurant() {
    const filters = getFilters();

    const candidates = candidateRestaurants(filters);

    if (candidates.length === 0) {
      renderEmpty();
      return null;
    }

    const ranked = rankRestaurants(
      candidates,
      filters.priority
    );

    renderRestaurant(ranked[0], filters);

    return ranked[0];
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    pickRestaurant();
  });

  reset.addEventListener("click", () => {
    form.reset();
    citySelect.value = "all";
    cuisineSelect.value = "all";
    prioritySelect.value = "rating";

    result.hidden = true;
    empty.hidden = true;
  });

  window.NomoQuickPick = {
    hasVegetarianOption,
    candidateRestaurants,
    scoreRestaurant,
    rankRestaurants,
    explanationFor,
    pickRestaurant
  };
})();
