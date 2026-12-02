# nomo. — Project 3 (CSC 510, Fall 2026, Group 9)

🎬 **[Watch the teaser (under 30 s)](https://drive.google.com/file/d/13Ezl1DI1kg4SwXMgboa2BMbZ7yF6FGQs/view)** · ▶️ **[Feature walkthrough (2.5 min)](https://drive.google.com/file/d/1FkhT-3sDuAL8ib21W7Udi8sacjRI8pTC/view)**

**Decide where to eat in one click — alone, on a budget, or as a group.**
nomo is a gamified restaurant discovery app (Raleigh, Durham, Charlotte, Cary, Chapel Hill). Group 9 inherited it from Group 6's Project 2 and added four new decision and data tools on top, without rewriting the original.


| | |
|---|---|
| **Original Project 2 repo** | https://github.com/stardust-skye/nomo |
| **Group 9 fork (this repo)** | https://github.com/sakshishelarr/Nomo |
| **Fork point** | `aa55dd2` ("DOI Badge Added", Group 6's last commit). Everything after it is Group 9's work. |
| **Team** | Sakshi Shelar · Vedant Koul · Namrata Joshi · Saanvi Bajjuri |
| **Discussion forum** | https://discord.gg/RNRsMR9uG |

---

## What Group 9 added (the delta since the fork)

| # | Milestone | What the user can do now | Page | Tests | Docs |
|---|---|---|---|---|---|
| M1 | **Explainable Quick Pick** (Sakshi) | Pick city, cuisine, vegetarian and a priority, and get **one** restaurant with the reasons it was chosen. Hard constraints are never silently broken. | [`quick-pick.html`](apps/web/quick-pick.html) | 17 | [quick-pick.md](docs/p3/quick-pick.md) |
| M2 | **Smart Meal Budget Builder** (Vedant) | Choose a restaurant and a budget; nomo builds a meal from its real menu that **never goes over budget**, shows the total and what is left, and can add it to the cart. | [`budget-builder.html`](apps/web/budget-builder.html) | 24 | [budget-builder.md](docs/p3/budget-builder.md) |
| M3 | **NOMO Data Vault** (Namrata) | **Export** all nomo data to a versioned backup, **preview** a backup before restoring it, **restore** it, and **safely clear** only nomo's data. Invalid files are rejected with no change. | [`data-vault.html`](apps/web/data-vault.html) | 18 | [data-vault.md](docs/p3/data-vault.md) |
| M4 | **Group Dining Consensus** (Saanvi) | 2–4 diners enter cuisines and vegetarian needs; nomo ranks restaurants for the **whole group** and explains how many people each pick satisfies. | [`group-pick.html`](apps/web/group-pick.html) | 26 | [group-consensus.md](docs/p3/group-consensus.md) |
| M0 | **New evaluation + inherited M0 audit** | A runnable benchmark for Quick Pick (below) and a documented audit of the inherited claim. | — | 1 | [M0.md](docs/p3/M0.md), [INHERITED_M0.md](docs/p3/INHERITED_M0.md) |

**How the extension respects the old code**

- All new logic lives in its own files: `apps/web/js/p3/*.js`, one page per feature, one spec per feature, one doc per feature in `docs/p3/`.
- No inherited JavaScript was rewritten. The new pages **reuse** the inherited restaurant catalog, menus and cart from `apps/web/js/app.js` instead of copying data.
- Only two inherited files changed: `apps/web/index.html` (adds the "Project 3" entry points) and `package.json` (adds the `eval:p3` script). Check with `git diff --name-status aa55dd2 HEAD`.
- No new frameworks, backends or external APIs: still a static HTML/CSS/JS app tested with Playwright.

## Evidence: the old parts still work, the new parts are tested

```bash
npm install
npx playwright install chromium
npm test            # full suite
```

| Suite | Tests |
|---|---|
| Inherited Group 6 tests (unchanged) | 57 |
| New Group 9 tests (Quick Pick 17, Budget Builder 24, Data Vault 18, Group Consensus 26, M0 eval 1) | 86 |
| **Total** | **143** |

Expected result: `143 passed`. Two inherited tests (restaurant hero panning) load photos from `images.unsplash.com`, so they fail on machines without internet access to that site. That is a network limitation, not a code bug.

## M0 evaluations

**New Project 3 M0 (Quick Pick).** Claim: on a fixed benchmark of feasible dining scenarios, Quick Pick returns a restaurant that satisfies **every** selected hard constraint (city, cuisine, vegetarian) in **at least 90%** of scenarios.

```bash
npm run eval:p3
# P3 M0 RESULT: 12/12 scenarios = 100% constraint satisfaction
```

The eval is part of the Playwright suite, so it also runs in CI. Details: [docs/p3/M0.md](docs/p3/M0.md).

**Inherited Project 2 M0.** Group 6's homepage claims "70% of testers tried something new." No runnable instrument, data or method for this claim exists anywhere in the inherited repo or its history (43 refs, 88 commits searched). The number first appears as hardcoded homepage text in commit `22485db`. We therefore **cannot reproduce it and do not report a substitute number**. Full audit: [docs/p3/INHERITED_M0.md](docs/p3/INHERITED_M0.md).

## Run it

```bash
git clone https://github.com/sakshishelarr/Nomo.git
cd Nomo
npm install
npm start           # serves apps/web on http://localhost:3000
```

| Page | URL |
|---|---|
| Home (inherited, with new Project 3 entry points) | http://localhost:3000/ |
| Quick Pick | http://localhost:3000/quick-pick.html |
| Meal Budget Builder | http://localhost:3000/budget-builder.html |
| Data Vault | http://localhost:3000/data-vault.html |
| Group Pick | http://localhost:3000/group-pick.html |

---

## Inherited from Group 6 (Project 2)

The section below is Group 6's original README, kept for reference. Its CI/test badges point to the original repository.

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23540486.svg)](https://doi.org/10.5281/zenodo.23540486)
[![CI](https://github.com/stardust-skye/nomo/actions/workflows/ci.yml/badge.svg)](https://github.com/stardust-skye/nomo/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/stardust-skye/nomo/ci-metrics/ci-tests.json)](https://github.com/stardust-skye/nomo/actions/workflows/ci.yml)
[![JavaScript coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/stardust-skye/nomo/ci-metrics/ci-coverage.json)](https://github.com/stardust-skye/nomo/actions/workflows/ci.yml)

The test and coverage badges are updated by the `main` branch CI workflow from the
JUnit and V8 coverage reports produced by the tests on the latest commit.

Nomo is a gamified restaurant discovery platform that turns eating out into an ongoing journey rather than a series of disconnected restaurant searches — combining personalized recommendations, location-based exploration, gamification, and rewards.

**Core loop:** Discover → Visit → Complete → Earn → Unlock → Explore Further



### 🎬 Project Demo

Watch Nomo in action:

[▶️ Watch the Nomo Demo Video](https://drive.google.com/file/d/1C21V_6h4hnrj18iJf7XVyExx2dGDpPCt/view?usp=sharing)


---

### Repository structure

```
nomo/
├── apps/
│   ├── api/              # Backend service(s)
│   ├── mobile/           # Mobile client
│   └── web/               # Web client
├── packages/
│   ├── shared/            # Shared types, constants, utils
│   └── design-system/     # Shared UI components/tokens
├── infra/                 # IaC, deployment configs
├── docs/                  # Architecture docs, ADRs
└── .github/                # Workflows, issue/PR templates
```

Each app has its own README with setup instructions:
- [`apps/api/README.md`](./apps/api/README.md)
- [`apps/mobile/README.md`](./apps/mobile/README.md)
- [`apps/web/README.md`](./apps/web/README.md)

### Getting started

```bash
git clone https://github.com/stardust-skye/nomo.git
cd nomo
npm install
cp .env.example .env   # repeat inside each app directory as needed
```

Then follow the relevant app's README to run it locally.

### Contributing

Before opening a PR, read [`CONTRIBUTING.md`](./CONTRIBUTING.md) — it covers branching strategy, commit conventions, PR process, and CI/CD.

### Documentation

Comprehensive technical documentation is built with Sphinx and is present at the project's documentation site: https://stardust-skye.github.io/Nomo/

Locally, you can build and serve the documentation with the following commands:

* **Build documentation locally:**
  ```bash
  npm run docs
  ```
* **Serve documentation locally:**
  ```bash
  npm run docs:serve
  ```
  Then view at `http://localhost:8085`.

Key documentation chapters:
- [Contributing guide](./CONTRIBUTING.md)
- [Architecture Decision Records](./docs/adr)
- [Installation Guide](./INSTALL.md)
- [Third-Party Libraries & Licenses](./THIRD_PARTY_LIBRARIES.md)

### License

This project is licensed under the [MIT License](./LICENSE).

### AI Use and Human Review

Nomo supports transparent AI-assisted development. Agent instructions and applicable review-bot configurations are maintained in the repository. Contributors are expected to review AI-assisted changes, run relevant tests, and disclose material AI assistance in pull requests.

Automated review does not replace human judgment. See [AI Use Disclosure](docs/AI_USAGE.md) for the project's policy and verification practices.
