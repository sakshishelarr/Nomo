# M4 - Group Dining Consensus

**Owner:** Saanvi | **Branch:** `feature/p3-group-consensus` | **Page:** `apps/web/group-pick.html`

NOMO can now help a small group choose one restaurant. Two to four diners enter
their temporary preferences, the group picks a shared city, and NOMO ranks the
inherited restaurants and explains why the winner works for everyone.

## Files

| File | Purpose |
| --- | --- |
| `apps/web/group-pick.html` | The page (diner list, city selector, result area) |
| `apps/web/js/p3/group-consensus.js` | Ranking logic, explanations, UI wiring |
| `tests/p3-group-consensus.spec.js` | 26 Playwright tests |
| `docs/p3/group-consensus.md` | This page |

No inherited file was changed. The page loads `js/app.js` only to reuse its
restaurant data (`R`) and shared-side list (`SIDES`); no catalog is duplicated.

## How it ranks

1. **Hard constraints** (a restaurant that fails one is removed, never just ranked lower):
   - Shared city, if one is chosen ("Any city" removes this filter).
   - Vegetarian-only: if **any** diner ticks it, the restaurant must be
     vegetarian-friendly, because the whole group eats there.
2. **Soft preference:** each diner picks one cuisine (or "No preference").
   A restaurant's **score** is the number of diners whose cuisine equals the
   restaurant's cuisine.
3. **Order:** higher score first; ties are broken by restaurant name A-Z
   (`localeCompare(..., "en")`). There is no randomness, so the same inputs
   always give the same ranking.

### Vegetarian-friendly (assumption)

Every inherited menu gets three shared sides marked vegetarian (`SIDES` in
`app.js`), so counting them would make every restaurant "vegetarian-friendly".
A restaurant is therefore vegetarian-friendly when it has at least
`MIN_VEG_DISHES` (2) vegetarian dishes **besides those three shared sides**.
If a restaurant has no vegetarian data at all, it is not excluded (the
playbook says to exclude only "when compatibility data is known"), and the
explanation says so. With the current inherited data every restaurant passes
this check, so the rule is a safeguard that is covered by tests using
synthetic restaurants.

## Explanation shown to the group

- the shared city (only if one was chosen)
- "`X` of `Y` cuisine preferences matched (Diner 1, Diner 3)" (Y counts only diners who chose a cuisine)
- "`N` diners have no cuisine preference" (flexible diners)
- "Vegetarian constraint satisfied: N vegetarian dishes besides the shared sides" (only if someone is vegetarian-only)
- an "Every diner counted" list with one line per diner, so nobody disappears
- the top 5 of the ranking with scores, and a link to the inherited menu page
  (`menu.html?id=<id>`, plus `&veg=1` when a diner is vegetarian-only)

## Failure states

| Situation | What the user sees |
| --- | --- |
| No restaurant passes the hard constraints (city + vegetarian) | "No restaurant works for everyone" with the reason |
| Restaurants exist, but none serves any requested cuisine (e.g. Durham + Ethiopian + Korean) | Same conflict state naming the city and cuisines |
| No cuisines entered at all | A winner is still shown (A-Z among eligible restaurants) and the explanation says why |
| 5th diner / removing below 2 | Buttons are disabled |

## Fairness assumptions

- Every diner has equal weight (one diner = one point).
- A diner with no cuisine preference is flexible: they add no points and do not
  block anything, but they are always counted and shown.
- Vegetarian-only is a group-wide hard rule, never traded off against cuisine points.
- Nothing is saved: reloading the page starts again with two blank diners.

## Demo steps

1. `npm start`, open http://localhost:3000/group-pick.html.
2. Shared city **Raleigh**; Diner 1 = Italian, Diner 2 = Indian; press **Find our restaurant**.
   Both score 1, so the A-Z tie-break picks the winner and the ranking shows the tie.
3. **Add diner**, set Italian: Italian now scores 2 and wins ("2 of 3 cuisine preferences matched").
4. Tick **Vegetarian only** on one diner: the explanation adds the vegetarian line and the menu link opens with vegetarian dishes only.
5. City **Durham**, Diner 1 = Ethiopian, Diner 2 = Korean: conflict state.
6. **Reset**: two blank diners.

## Tests

`npx playwright test tests/p3-group-consensus.spec.js` runs the 26 new tests
(diner count limits, city, single and combined cuisines, explanation counts,
vegetarian hard constraint, determinism, tie-break, conflict states, reset,
menu navigation, reload). Run the full `npm test` before the PR.
