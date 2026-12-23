# ChiChakunam Kitchen

A responsive, installable GitHub Pages kitchen companion. No paid API is required.

## Setup
In repository Settings → Pages select Deploy from a branch, main, / (root). Open the Pages URL once online. Use your browser's Install app or Add to Home Screen option. Offline use is available after the app shell is cached. Browser storage can be evicted, so keep independent backups.

## Kitchen
Add pantry items with quantities and optional expiry dates. Discover ranks recipes by ingredient coverage, with time, cuisine, search and ready-to-cook filters. Open a recipe for its method and missing ingredients. Plan meals, maintain a shopping list and record cooked meals. Matching uses ingredient names and a small set of English, German and Persian aliases. Coverage does not establish sufficient quantities or food safety. Verify ingredients and expiry before cooking.

## Import and backups
Backup & sync exports the entire kitchen as JSON. Import multiple JSON files together. Recognized formats include a pantry array of strings or objects with name/ingredient and qty/quantity, ingredient arrays, recipe arrays with name/title, ingredients, steps/instructions and optional time/type, and full ChiChakunam backups. Imports merge by normalized name. The previous local snapshot can be restored. Keep downloaded backups somewhere safe.

For cross-device sync create a private GitHub repository with an initial README. Generate a fine-grained token restricted to that repository with Contents read/write permission. In Backup & sync enter owner/name, token and a unique backup passphrase of at least 10 characters. Connect on each device using the same repository and passphrase. The app combines data, uploads an AES-GCM encrypted backup and checks GitHub's file SHA to protect concurrent updates. Sync runs while the app is open and connected, after edits and periodically. Reconnect after reloading because credentials remain only in memory. A conflicting write can be retried by reconnecting. GitHub commit history retains earlier encrypted copies. Store the passphrase safely. Local browser data and exported JSON are unencrypted. Never put tokens or personal data in the public app repository.

## Google Apps Script migration
The Google Drive folder listing includes pantry, ingredient, Persian and other recipe JSON files. Their contents and Apps Script source have not been bundled. Export the files from Drive and import supported JSON files through Backup & sync. Custom schemas may need an adapter. Google Drive does not automatically synchronize with this app.

## Development
Run `node tests.cjs` for matching and import tests. Serve this directory with any static web server. The starter recipes are original examples. Review all imported data and instructions before cooking.
