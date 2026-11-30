# M3 – NOMO Data Vault

**Owner:** Namrata Joshi · **Branch:** `feature/p3-data-vault` · **Page:** `apps/web/data-vault.html`

## Milestone statement
NOMO users can now export, preview, restore and safely clear their locally stored NOMO data through a versioned backup format.

## Why this matters
NOMO is a static app that keeps all user data (accounts, passport stamps, reservations, cart, posts, theme) in the browser's `localStorage`. Before Project 3, that data was lost when someone switched browsers or cleared site data. There was also no safe way to reset only NOMO's data. Data Vault fixes both.

## Files
| File | Purpose |
|---|---|
| `apps/web/data-vault.html` | The page: Export, Import/Preview/Restore and Clear sections, in the inherited NOMO style |
| `apps/web/js/p3/data-vault.js` | All Data Vault logic, kept separate from `app.js` |
| `tests/p3-data-vault.spec.js` | 18 Playwright tests |
| `docs/p3/data-vault.md` | This document |

No inherited file was changed.

## NOMO-owned keys
These keys come from an audit of every `localStorage` read and write in `apps/web/js/app.js`:

| Key | Contents | Expected type |
|---|---|---|
| `nomo_users` | Customer accounts and passport stamps | object |
| `nomo_rests` | Restaurant partner accounts | object |
| `nomo_res` | Table reservations | array |
| `nomo_cart` | Cart `{rid, items}` | object |
| `nomo_me` | Logged-in customer email | string or null |
| `nomo_rme` | Logged-in restaurant code | string or null |
| `nomo_posts` | Community posts | array |
| `nomo_theme` | `"light"` or `"dark"` | string |

`nomo_welcome` is **not** exported. It is a one-time toast message, not user data. Clear still removes it.

Data Vault never reads, writes or removes any other key, and it never calls `localStorage.clear()`.

## Backup format (schema version 1)
```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-11-30T10:00:00.000Z",
  "data": {
    "nomo_res": [ ... ],
    "nomo_theme": "dark"
  }
}
```
The file downloads as `nomo-backup.json`.

## Restore safety rules
The file is read into memory and validated **before** anything is written. The checks run in this order, and the first failure stops the import with a clear message and **no change to storage**:

1. The file must be valid JSON.
2. The top level must be an object.
3. `schemaVersion` must equal `1`.
4. `data` must exist and be an object.
5. Every key in `data` must be a NOMO-owned key. Unknown keys are rejected.
6. Every value must have the expected type from the table above.
7. `data` must not be empty.

If the file is valid, a **preview** lists each key with a short summary (for example "1 reservations"). Storage changes only when the user clicks **Confirm restore**. **Cancel** discards the in-memory backup. After a restore the page reloads, so the inherited app picks up the restored values.

## Clear
Clicking **Clear NOMO data** only shows a confirmation box. Only **Yes, clear NOMO data** removes the NOMO keys; **Keep my data** cancels.

## Privacy note
`nomo_users` includes password hashes (inherited prototype design). Treat backup files as private.

## How to demo (about 60 seconds)
1. `npm start`, then open `http://localhost:3000`, sign up as a customer and add a dish to the cart.
2. Open `http://localhost:3000/data-vault.html` and click **Export backup**. `nomo-backup.json` downloads.
3. Click **Clear NOMO data**, then **Yes, clear NOMO data**. Go to the homepage: you are logged out and the cart is empty.
4. Back on Data Vault, choose `nomo-backup.json`. The preview appears. Click **Confirm restore**.
5. Go to the homepage: you are logged in again and the cart is back.
6. Failure case: import any non-JSON file (or edit `schemaVersion` to 2). You see an error, and nothing changes.

## Tests
`npx playwright test tests/p3-data-vault.spec.js` runs 18 tests: the 15 required by the team playbook, plus cancel-restore, unknown-key rejection and a full export → clear → restore round trip.
