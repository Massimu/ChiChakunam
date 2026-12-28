# ChiChakunam Kitchen

Responsive GitHub Pages kitchen companion with a public, offline-capable discovery catalog and private per-profile kitchen backups.

## Kitchen dashboard and daily workflow

The dashboard recommends a recipe using current pantry matches, recorded dates and recent cooking history. The daily pick is stable across refreshes. Explore cards open quick, Persian, sweet or pantry-ready collections. Random picks in the recipe browser continue to respect the active filters.

The weekly planner supports changing weeks, choosing or replacing a meal, and previewing missing ingredients for the displayed week before adding them to shopping. Shopping is grouped by ingredient category. Mark an item received to record its quantity and packaging date in the pantry. Pantry search filters visible cards without replacing the input.

Cooking mode shows the method one step at a time and opens the existing pantry review before recording a cooked meal. All changes use the existing encrypted profile and automatic sync. Matching uses ingredient names and does not calculate quantities or certify dietary suitability. The planner stores one meal per date.

## Expanded recipe library

The library now loads the existing collection automatically when it is safe to update the visible page. Search and filters include the new shelves, and recipe details link to related dishes through shared ingredients and cuisine.

- **World shelf** adds 486 distinct titles from [UniTools World Recipes](https://github.com/farcrak/unitools-recipes/tree/2f554073f7e730b18d707fe1164d18308f6ec16c), CC BY-SA 4.0. It includes English methods, ingredient quantities, base servings and times where supplied. German-cuisine entries are excluded.
- **Persian table** adds 56 original home-style outlines with Persian names, English methods and ingredient lists. Quantities are not recorded for these outlines.
- **Additional source collection** adds 5,351 distinct titles from [Open Recipe Archive](https://github.com/AdamBouhmad/open-recipe-archive/tree/ae3bd2c009a8899dfe63b9166fa98ae3fa8041a8), whose sources are labeled public domain. These titles appear in the same search, filters and recipe list. A compact index loads automatically; full methods and source attribution load when opened. Older methods can contain obsolete measures or practices. Review them before cooking. They are excluded from automatic meal suggestions and ready-to-cook filtering.

Titles are deduplicated against the existing library and one another using normalized titles. Similar dishes with different names may remain. Course and cuisine labels support filtering; uncertain courses remain Uncategorized. Source links appear in recipe details. No dietary or allergen safety is certified.

The public datasets retain their respective licenses. UniTools adaptations remain CC BY-SA 4.0 with attribution. Source records retain attribution and archive links. Private profile data is never copied into the public catalog.

To rebuild the expanded shelves, run `node scripts/build-expanded-catalog.cjs` with Node 18+ and internet access. Source revisions and Git blob checksums are pinned in `scripts/expanded-sources.json`. Run `node catalog-test.cjs` to validate loading and attribution. Browser storage may cache opened details.

## Shared recipes and personal data

Use **Add to shared databank** or edit a recipe to submit a correction. The app suggests labels and lets you set ingredient names, Persian names, categories and tags. Review the public preview and open the GitHub issue submission. A maintainer reviews the issue and applies the `approve-recipe` label to publish it through GitHub Actions. GitHub sign-in is required to submit an issue. A static Pages site cannot publish directly on its own. Review licensing before approval.

Pantry, plans, shopping, notes, favorites and cooking history remain in the private profile backup. An optional private draft can be saved before submission. Only the recipe fields shown in the public preview are submitted. Private drafts are available under Recipes. Approved recipes are stored in the public databank and appear after Pages rebuilds. Run `node catalog-submission-test.cjs` to check validation.

## Meal studio and portion planning

Open **Discover → Meal studio** to rank complete recipes by pantry coverage, dated ingredients, recent meals or preparation time. Combine cuisine and course selections, set a time limit and missing-ingredient limit, or exclude named ingredients. Save preferences to the encrypted profile to reuse them in weekly suggestions. A surprise pick respects the current filters and avoids an immediate repeat where possible.

Use **Adjust portions** on a recipe or in cooking mode to enter its original yield and preview supported quantities. The app never invents a yield. Under **Plan → Portion-aware shopping**, enter portions for each planned meal, preview consolidated quantities, and select items to add. Unknown amounts and incompatible units are flagged for review. Existing shopping entries are left unchanged.

Preferences, recorded yields and shopping details use the existing private encrypted sync. Ingredient matching checks names only and does not subtract stock quantities or certify allergen safety. Check labels, quantities, cooking times and temperatures yourself. Browser background sync remains subject to device and browser restrictions.

## Recipe sources and planning

Recipe details show source, revision history and license links separately. The public catalog's Wikimedia source URLs were checked against their page IDs using the Wikimedia API. The audit result is in `source-link-audit.json`. This verifies page identity at the time of the check. It does not validate translations or guarantee future availability.

Run `python3 scripts/audit-source-links.py` for local metadata checks or add `--live` to query Wikimedia again. Live checks can take several minutes due to rate limiting.

Use **Plan → Suggest empty days** to preview a varied week based on pantry matches, cooking history and private ratings. Existing plans are left unchanged. Recipe notes and ratings sync with the private profile. Shopping previews allow selecting individual missing ingredients before adding them. History can be searched and individual entries removed without changing pantry quantities.

## Getting started
Enable Settings → Pages → Deploy from a branch → main / root. Open the site online once to cache the application and recipe collection. Browser storage can be evicted; keep the private repository and your recovery credentials accessible.

Create a private GitHub repository initialized with a README and a fine-grained token restricted to it with Contents read/write permission. Create a profile using a username and six-digit PIN. Save the secret profile ID in a password manager.

Keep me signed in stores the PIN, profile ID and GitHub token encrypted in this browser's IndexedDB with a non-exportable Web Crypto key. On a trusted device the app resumes automatically. After locking, a remembered browser accepts the username and PIN. Forget this device removes the saved credentials. Anyone with access to the unlocked browser can use the profile. Same-origin scripts can access the device key, so use trusted devices and keep the app secure. Browser storage can be cleared or evicted.

To add a browser, sign in on an existing device, choose Profile → Pair another device, and privately transfer the code. On the new browser enter the username, PIN and code once. The code contains repository access credentials and is a bearer secret. The app checks its 15-minute expiry, but that expiry cannot revoke a copied GitHub token. Revoke the token on GitHub if exposed. Manual restore accepts the repository, token and secret profile ID. GitHub Pages has no central authentication service, so an unpaired browser cannot discover private repositories from a username and PIN alone.

Profiles are encrypted using AES-GCM and PBKDF2-SHA-256 (600,000 iterations), with the random ID and PIN as key material. The private repository stores encrypted files under a hash of the ID. Local encrypted snapshots and GitHub history provide recovery copies. Sync runs while connected, after edits, on returning to the app and periodically. Independent changes merge against the last synced snapshot. Concurrent edits to the same entry favor the local device; concurrent GitHub writes can require retry. Use Reconnect GitHub to replace an expired token. The header Sync panel shows connection status and the last successful sync on this device. Changes are saved locally and automatically synchronized while the app is open and online. Sync retries on transient failures and when the app returns online. Browsers may suspend background work after closing the app. Use the private repository history to recover older encrypted backups if necessary. Keep your secret profile ID and token safe for recovery. Existing unencrypted local data can be imported when creating a profile.

## Mobile installation
Open the Pages site in Chrome on Android and choose Install app. On iPhone or iPad, open in Safari and use Share → Add to Home Screen. Installation and browser storage are device-specific.

## Discovery
The app includes 87 curated bilingual food guides and 81 curated bilingual ingredients, plus 1,551 English recipe records from the Open Recipe Corpus and 5,010 Open Food Facts taxonomy terms. English and Persian search are supported. Persian translations are available for curated guides and some taxonomy entries; most imported recipe methods are English only. German cuisine entries were excluded from the imported collection. Search and select ingredients, match against the saved pantry or a temporary selection, filter recipes, and inspect linked ingredients and methods. Past-date pantry items are excluded from matching. Matching checks ingredient names, not quantities or food safety. Favorites are saved with the private profile. User recipes, notes, pantry, plans, shopping and history are private profile data. The taxonomy includes additives and processing terms as well as foods; it is a search reference, not a recommendation to consume every term. Curated guides have indicative ingredients and placeholder times, and may lack methods. Check quantities and food safety independently.

## Attribution
- Food taxonomy adapted from [Open Food Facts](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/taxonomies/food/ingredients.txt), [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Extracted names, translations, synonyms and parents; descriptions omitted.
- Recipe records adapted from [Open Recipe Corpus](https://github.com/Rippy1911/open-recipe-corpus), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). English is machine-translated from Polish. Each record links to its original source and attribution. Structured fields were selected and reformatted. See [source policy](https://github.com/Rippy1911/open-recipe-corpus/blob/main/SOURCES.md). Recipe data in data/ is distributed under CC BY-SA 4.0.
- Curated guides are indicative original metadata. Private user content is never published automatically. A user can explicitly propose a recipe for public sharing; a maintainer can approve it with the approve-recipe issue label. The workflow validates and publishes approved recipes to the catalog. GitHub Actions and write permissions must be enabled, and Pages must rebuild after the commit. Review licensing and content before approval.

## Checks
Run `node tests.cjs`, `node ui-test.cjs`, `node dashboard-test.cjs`, `node device-test.cjs`, `node intake-test.cjs` and `node audit-labels.cjs`. Real GitHub authentication and device installation require a live account and browser. 


## Ingredient intelligence and collections
The additional 140-entry bilingual ingredient bank supplies categories and labels alongside the Open Food Facts taxonomy. New ingredients receive suggested labels from known names or simple keyword rules. Unrecognized items remain unclassified and can be labeled manually in Pantry → Edit. Labels are editable and are not allergy or dietary certification.

The app adds 29 original bilingual soup, cake and dessert guides with English and Persian methods. Use the category chips, ready and up-to-two-missing filters, or choose ingredients and optionally include your saved pantry. Matching compares normalized ingredient names, common preparation words and explicit alternatives. It does not check quantities, substitutions, allergies or food safety. Imported recipes retain their original attribution and may have English-only instructions.


## Recipe editor and expanded collection
An additional 75 original bilingual guides cover appetizers, main dishes, soups, desserts, cakes, salads, bread, dips, snacks and sandwiches. Category labels are searchable and may overlap. Some imported categories are inferred from titles or source tags and should be checked.

In Recipes → Add your recipe, enter ingredients individually, optional amounts, cooking instructions, cuisine and any combination of food labels. Personal recipes can be edited or deleted from their detail view and follow the existing encrypted profile backup flow. Amounts are displayed separately from ingredient names for matching. Add a Persian title and method if desired.


## Cooking and discovery
Choose Cook this dish, then Finish cooking · review pantry. For each matching saved item, leave it unchanged, mark it unused or finished, or enter the remaining quantity. Changes and cooking history are saved only after confirmation and follow the existing private sync flow. Expired and temporary selection items are not changed. If another device changed an item during review, reopen the review before editing that item.

Background catalog and sync updates defer full view refreshes while a form has an unfinished draft or a dialog is open. Drafts remain in the current page until submitted or the user navigates away. Recommendation sorting supports best match, fewest missing, use soon (within three days of recorded expiry), and variety based on the last seven days of cooking history. These are name-based suggestions and do not verify food safety or quantities.


## Stable editing
Background sync and catalog downloads never rebuild the current view. Use Show latest data or navigate to another section to see updates. Form drafts are retained in memory across view changes and are cleared when the profile is locked. Recipe search shows suggestions while typing and updates the result grid on Search or Enter. App updates prompt for a reload. Drafts are not persisted across browser restarts.


## Pantry discovery and home recipes
Use my pantry combines current, non-expired saved items with any selected extras. Browse the saved pantry directly in the ingredient picker or turn off Include saved pantry to search only selected ingredients. Use Browse all recipes to remove the pantry focus.

The main catalog includes 65 additional original English and Persian home recipes with ingredient lists and methods. They cover appetizers, salads, soups, main dishes, rice dishes, desserts, cakes, breakfasts, sandwiches, snacks and sauces. Cooking times are not estimated for these guides. The service worker caches the new collection for offline use.

## Adding and importing recipes
Open Recipes → Add your recipe for a manual entry, or Import or paste recipes to review text or a file. Plain text works best with a title followed by Ingredients and Instructions headings (Persian headings are supported). JSON supports recipe records and schema.org Recipe objects, including graphs and HowToStep instructions. CSV supports name, ingredients and steps columns; quote fields containing commas. Files are limited to 1 MB and structured imports to 50 recipes.

Review each imported recipe before saving. The editor suggests food and ingredient labels, supports custom labels and optional source links, and warns about similar titles. Automatic labels can be switched off. Imported recipes are saved to the active private profile through its existing backup flow. They do not publish to the public catalog. URL fetching, image OCR and automatic translation are unavailable.

## Recipe labels and discovery
The catalog separates dish categories from cuisines and ingredient groups. Multiple
categories or cuisines can be selected. Matches use OR within each group and AND
between groups, together with the pantry, search, time and availability filters.
Surprise me picks from the filtered results and avoids an immediate repeat when
more than one recipe matches.

The 32 new bilingual Persian home adaptations include regional stews, rice dishes,
soups, appetizers and sweets. Culinary background was checked against Encyclopaedia
Iranica's [Gilan cooking](https://www.iranicaonline.org/articles/gilan-xxi-cooking/),
[Āš in modern Iran](https://www.iranicaonline.org/articles/as-2/as/), and
[rice in cooking](https://www.iranicaonline.org/articles/berenj-rice/berenj-rice-iii-in-cooking/).
Methods are original home adaptations and have not been independently kitchen-tested.

Some imported recipes have incomplete cuisine metadata. These appear under
Unspecified. Uncategorized is available for records without a reliable course.
Dietary claims from source tags are not treated as verified dietary or allergy
certifications. Run `node audit-labels.cjs` to check catalog structure, filter
behavior and random selection. The checks cannot establish the culinary accuracy
of every imported recipe.
