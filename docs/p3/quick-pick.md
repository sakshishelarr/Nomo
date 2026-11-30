# Explainable Quick Pick

Project 3 milestone owner: Sakshi

## What it adds

Quick Pick helps a user choose one restaurant based on:

- city
- cuisine
- vegetarian requirement
- recommendation priority

The recommendation uses NOMO's existing restaurant data.

## Recommendation behavior

Quick Pick filters restaurants using the selected hard constraints.

It then ranks matching restaurants using either:

- top-rated priority
- budget-friendly priority

The result includes an explanation showing why that restaurant was selected.

## Determinism

The same inputs always produce the same recommendation.

Ties are resolved deterministically so the feature can be tested reliably.

## Files

- `apps/web/quick-pick.html`
- `apps/web/js/p3/quick-pick.js`
- `tests/p3-quick-pick.spec.js`

## Tests

Run only this milestone:

```bash
npx playwright test tests/p3-quick-pick.spec.js
