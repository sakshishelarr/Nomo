# Inherited Project 2 M0 audit

Owner: Vedant (Group 9). Audit date: 2026-11-29.

## The inherited claim

The homepage (`apps/web/index.html`, line 37) shows:

> **70%** of testers tried something new

Project 3 requires the inherited Project 2 M0 evaluation to still run and its number to be reported. This file records what we found.

## What we searched

Both repositories were searched, including every branch, tag and pull-request ref of the original Group 6 repo:

- Group 9 fork: `https://github.com/sakshishelarr/Nomo` (branch `main`)
- Group 6 original: `https://github.com/stardust-skye/nomo` (15 branches, tag `v1.0.0`, PR heads #10 to #41)
- Total: 43 refs, 88 commits

```bash
git remote add upstream https://github.com/stardust-skye/nomo.git
git fetch upstream '+refs/heads/*:refs/remotes/upstream/*' '+refs/pull/*/head:refs/remotes/upstream-pr/*'

git log --all -S "70%" --oneline
git log --all -S "previously-untried" --oneline
git log --all -S "tried something new" --oneline
git log --all -i -G "testers" --oneline
git log --all --name-only --pretty=format: | grep -Ei 'm0|eval|evaluation|study|survey|metric'
git grep -i -E "previously.untried|tried something new|user study|survey|testers" $(git for-each-ref --format='%(refname)')
```

## Results

| Search | Result |
| --- | --- |
| `-S "tried something new"` | One commit: `22485db` "Version 0.01 trial" (2026-09-20, Rashmika). It created the first `index.html` with the claim as a hardcoded string. |
| `-S "70%"` | `22485db`, `9ee0a9c`, `bb8c284`, `74244e2`, `f13e631`, `ac5a5ed`. Each one only moves or restyles the same homepage line or touches unrelated CSS percentages. |
| `-S "previously-untried"` | No commits. |
| `-i -G "testers"` | Only `22485db`. |
| File names matching `m0/eval/evaluation/study/survey/metric` | None in any ref. |
| Content search across all 43 refs | The only match is the homepage line itself. |
| `ci-metrics` branch | Holds only `ci-coverage.json` and `ci-tests.json` (automated test/coverage counts). Not a user evaluation. |
| `scripts/summarize-tests.js` | Summarizes Playwright JUnit results and V8 coverage. Not a user evaluation. |
| `README.md`, `docs/` | No mention of M0, an evaluation, testers or the 70% figure. |

## Conclusion

No executable instrument, raw data, script, survey export or written method for the "70% of testers tried something new" claim exists anywhere in either repository's history. The number first appeared as static marketing copy in the very first design-trial commit, before any feature, test or evaluation code existed.

**The inherited M0 evaluation cannot be re-run from the repository, so we do not report a reproduced number for it.** We have not created a substitute command or number.

## Still open

- [ ] Ask Group 6 (repo owner Skye; contributors include Lohith Senthilkumar, Akhil Vaidya, Rashmika, Atharva Tijare) whether a script, spreadsheet or survey export exists outside the repo. If they supply one, add only what is needed to reproduce it, run it, and replace this section with the exact command and output.
- [ ] Check Group 6's GitHub issues/discussions and Project 2 poster for the M0 method. (GitHub's issue pages could not be fetched from the audit environment.)
- [ ] If nothing is recovered by the demo, state the gap plainly in the README, poster and walkthrough: "Inherited claim: 70% of testers tried something new. No runnable instrument was found in the inherited repo (see docs/p3/INHERITED_M0.md)."

## For the integration PR

Fork point: the Group 9 fork's first own commit `b0a36eb` sits directly on Group 6's `main` HEAD `aa55dd27fdcc077fec38906fb1c6a7d2b7125789` ("DOI Badge Added"). That SHA can fill the `PASTE_SHA_HERE` placeholder in `docs/p3/BASELINE.md`.
