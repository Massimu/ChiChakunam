# ChiChakunam Kitchen

Responsive GitHub Pages kitchen companion with a public, offline-capable discovery catalog and private per-profile kitchen backups.

## Getting started
Enable Settings → Pages → Deploy from a branch → main / root. Open the site online once to cache the application and recipe collection. Browser storage may be evicted, so keep a separate backup.

Create a private GitHub repository initialized with a README and a fine-grained token restricted to it with Contents read/write permission. In Profile, create a username and six-digit PIN, then enter the private repository and token. Save the generated 64-character profile ID in a password manager. On another device choose Sign in / restore, enter the same username, PIN, repository, a valid token and the shared ID. The ID is a secret recovery credential. Anyone with the ID, PIN and repository access can read the profile. Never post it publicly. Tokens are held in memory and must be entered after reload. A lost ID cannot be recovered from the PIN alone.

Profiles are encrypted using AES-GCM and PBKDF2-SHA-256 (600,000 iterations), with the random ID and PIN as key material. The ID is not stored unencrypted by the profile module. The private repository stores encrypted files under a hash of the ID. Local encrypted snapshots and GitHub history provide recovery copies. Sync runs while connected, after edits and periodically. Independent changes merge against the last synced snapshot. Concurrent edits to the same entry favor the local device; concurrent GitHub writes can require retry. An encrypted local snapshot can be restored in Backup & import. Plain JSON exports contain private data. Existing unencrypted local data remains until removed by the user. On profile creation you can import it. Older passphrase-based GitHub backups can be merged through Backup & import.

## Mobile installation
Open the Pages site in Chrome on Android and choose Install app. On iPhone or iPad, open in Safari and use Share → Add to Home Screen. Installation and browser storage are device-specific.

## Discovery
The app includes 87 curated bilingual food guides and 81 curated bilingual ingredients, plus 1,551 English recipe records from the Open Recipe Corpus and 5,010 Open Food Facts taxonomy terms. English and Persian search are supported. Persian translations are available for curated guides and some taxonomy entries; most imported recipe methods are English only. German cuisine entries were excluded from the imported collection. Search and select ingredients, match against the saved pantry or a temporary selection, filter recipes, and inspect linked ingredients and methods. Past-date pantry items are excluded from matching. Matching checks ingredient names, not quantities or food safety. Favorites are saved with the private profile. User recipes, notes, pantry, plans, shopping and history are private profile data. The taxonomy includes additives and processing terms as well as foods; it is a search reference, not a recommendation to consume every term. Curated guides have indicative ingredients and placeholder times, and may lack methods. Check quantities and food safety independently.

## Attribution
- Food taxonomy adapted from [Open Food Facts](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/taxonomies/food/ingredients.txt), [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Extracted names, translations, synonyms and parents; descriptions omitted.
- Recipe records adapted from [Open Recipe Corpus](https://github.com/Rippy1911/open-recipe-corpus), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). English is machine-translated from Polish. Each record links to its original source and attribution. Structured fields were selected and reformatted. See [source policy](https://github.com/Rippy1911/open-recipe-corpus/blob/main/SOURCES.md). Recipe data in data/ is distributed under CC BY-SA 4.0.
- Curated guides are indicative original metadata. Private user content is never added to the public catalog automatically.

## Checks
Run `node tests.cjs` and `node ui-test.cjs`. Real GitHub authentication and device installation require a live account and browser. 


## Ingredient intelligence and collections
The additional 140-entry bilingual ingredient bank supplies categories and labels alongside the Open Food Facts taxonomy. New ingredients receive suggested labels from known names or simple keyword rules. Unrecognized items remain unclassified and can be labeled manually in Pantry → Edit. Labels are editable and are not allergy or dietary certification.

The app adds 29 original bilingual soup, cake and dessert guides with English and Persian methods. Use the category chips, ready and up-to-two-missing filters, or choose ingredients and optionally include your saved pantry. Matching compares normalized ingredient names, common preparation words and explicit alternatives. It does not check quantities, substitutions, allergies or food safety. Imported recipes retain their original attribution and may have English-only instructions.


## Recipe editor and expanded collection
An additional 75 original bilingual guides cover appetizers, main dishes, soups, desserts, cakes, salads, bread, dips, snacks and sandwiches. Category labels are searchable and may overlap. Some imported categories are inferred from titles or source tags and should be checked.

In Recipes → Add your recipe, enter ingredients individually, optional amounts, cooking instructions, cuisine and any combination of food labels. Personal recipes can be edited or deleted from their detail view and follow the existing encrypted profile backup flow. Amounts are displayed separately from ingredient names for matching. Add a Persian title and method if desired.
