# ChiChakunam Kitchen

A responsive, installable GitHub Pages kitchen companion. The public application contains an original bilingual discovery catalog and starter recipes. Personal kitchen data stays in browser storage until you explicitly connect a private repository.

## Use
Open Discover, choose ingredients in English or Persian, then select Find meals with selection. Use my pantry instead to match your saved inventory. Search dishes and ingredients in either language, select suggestions, filter by cuisine, and open linked recipe details. Pantry supports quantity and expiry, shopping lists, meal plans, cooking history and custom recipes.

The catalog contains 87 bilingual ingredient guides. Its ingredient lists are indicative, and most catalog entries have no preparation method. Save a private recipe with your own method, or import your recipe JSON. Availability is based on ingredient names and does not check quantities or food safety. Verify storage and expiry separately. Catalog cooking times are placeholders.

## Private profile and synchronization
1. Create a private GitHub repository initialized with a README. Each learner should have their own repository.
2. Create a fine-grained GitHub token restricted to that repository with Contents read/write permission.
3. In Backup & sync enter the repository, token and a unique backup passphrase of at least 10 characters. Connect automatic sync.
4. On another device enter the same repository and passphrase and a valid token. The optional profile ID checks the intended profile. The encrypted backup supplies the profile ID. Confirm merging local entries when prompted.

One profile is stored per private repository at chichakunam/kitchen.enc.json. Credentials remain in memory and must be entered again after a reload. Sync runs while the app is open and connected, after edits and periodically. GitHub SHA checks protect concurrent writes. Within a connected session, three-way reconciliation preserves deletions and merges independent changes. Simultaneous edits to the same entry favor the local device. Reconnect after errors. Git history retains previous encrypted versions. Keep a safe independent export and your passphrase.

## Import and backups
Export full kitchen JSON from Backup & sync. Import compatible pantry, ingredient, recipe or full backup JSON files. Markdown and text files are kept as private notes and can be used to create recipes manually. Your uploaded recipe notes have not been published verbatim. Export or import them on your device if you want to retain the complete original methods. Local storage and plain JSON exports are not encrypted. GitHub backups use AES-GCM with a PBKDF2-derived key.

## Deployment and checks
In Settings → Pages select Deploy from a branch, main, / (root). Open the site online once to cache the app. Install via the browser's Add to Home Screen option. Browser storage can be evicted.

Run `node tests.cjs` and `node ui-test.cjs` for offline checks. The Google Drive folder is not automatically connected. Its source databases require export and schema verification before complete migration.
