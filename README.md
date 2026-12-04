# Creature Training Camp

A Hebrew, right-to-left React app for personal Stage A and Stage B gifted-test practice. Both phases offer renewable practice (5–100 questions), fixed sets, hints, authored solutions, optional AI explanations, creature rewards and saved answer review. Stage A covers arithmetic and reading; Stage B adds grade-2 verbal, quantitative and figural reasoning with sharp SVG diagrams.

Firebase Authentication supports email/password and Google sign-in. Attempts, results, settings and collections are stored in this browser, separated by Firebase UID; they do not sync between devices. Shared AI explanations and account trial/subscription state are stored separately in Cloudflare D1. Each account can start one free test across both phases; additional tests require an explicitly activated beta subscription, labeled **בחינם בתקופת הבטא**. No payment details or automatic charges are involved. See [Trial and beta subscriptions](docs/subscriptions.md) for the flow, data schema, migration and tests. The deployed static app contains original practice material rather than extracted test-booklet scans.

The “תפריט” → “תצוגה וצליל” → “הגדלה” toggle opens a draggable 2× magnifying glass with an upper-right glass reflection. Drag it with a mouse or touch, or move the focused lens with arrow keys (Shift for larger steps). Escape closes it and returns focus to the top-level menu trigger. The lens follows page scrolling and live question updates, including niqqud and selected answers.

Correct answers add SRD creatures to the collection. The avatar menu selects one of six visual worlds: 32 SRD creatures, 23 mythological companions, 25 natural animals, 20 animated voxel companions (עולם הקוביות), eight original illustrated companions in Fantasy Cuties, or 24 named Tolkien characters in שר הטבעות. SRD names come from the supplied SRD 5.2.1 (CC BY 4.0), with Hebrew translations. Collection rarity and the second-catch "experienced friend" rank are app mechanics, not SRD rules or species evolution. Existing generated attempts and local reward totals migrate to the new roster without changing question snapshots, answers or scores.

Creature artwork is bundled locally, combining original AI-generated illustrations with verified free public-domain sources: CC0 releases by Kenney, LuizMelo, Clint Bellanger, Hexany Ives and PulsarCP, plus explicit public-domain illustrations by Gordy Higgins, CC0 Openclipart illustrations, and CC0 voxel sprites by Cole Foster. The voxel world uses independent blocky designs, with no Minecraft game artwork or affiliation. New animal sprites use 24–96 pixel source cells, fantasy animations use cells up to 264×184, and selected illustrations are downsampled to 512 pixels. Every mythology companion now has native artwork of at least 32×32, including eight 512×512 illustrations. No 16px artwork is upscaled to claim added detail. Some SRD fallback creatures still use 16×16 sprites. These are not claimed as high-resolution artwork. Animation frame counts vary by source. Static illustrations use a gentle CSS bob. Reduced-motion preferences disable all animations. The bat app icon uses Kenney's CC0 Bat tile. No remote creature-image requests are needed. The service worker precaches the sprites, icons and license notices.

Choose a world using “תפריט” → “עולמות וערכות” in the top bar. The profile remembers this choice per Firebase account in this browser. Home-screen art and unanswered companions follow the selected world. Each world filters its own collection using stable creature IDs; switching never discards another world's rewards. Submitted answers save their awarded companion and keep it during review, even after switching worlds. Old numeric reward IDs use the original fixed eight-creature mapping so adding creatures cannot remap existing collections. Incorrect-answer encouragement includes the current companion's Hebrew name.

The required SRD attribution, adaptations, art source URLs, archive hashes and bundled CC0 notice are in `public/licenses/`. The same attribution and reuse rights appear in the in-app terms. These establish documented license provenance, not a blanket legal guarantee. Earlier assets may still exist in Git history and old deployments.

## Run locally

Use Node.js 26 or newer, or a supported Node 22.22.2+/24.15.0+ release (required by the jsdom test dependency), then run:

```sh
npm ci
npm run dev
```

Open the app and sign in with Google, or create an account with an email and password. The sign-in screen also supports password-reset email. Firebase restores the signed-in session on reload; use “יציאה” beside your name or Google photo next to the app logo to sign out. Auth state changes unmount the previous account's training UI and load the next account's local profile.

If this browser has progress from the former PIN version, a new empty account can explicitly import it from the home-screen banner. The original data remains intact, the PIN verifier is not copied, and the import cannot overwrite an existing profile or be claimed twice.

## Firebase setup

The Firebase project is [Gifted Test Prep](https://console.firebase.google.com/project/gifted-test-prep-2026/authentication/providers), project ID `gifted-test-prep-2026`. Email/Password and Google are enabled, including a provisioned Google OAuth client. The authorized hosts are `shyalon.github.io`, `localhost`, `127.0.0.1`, and the project's default Firebase hosts. If hosting moves, add the new hostname in **Authentication → Settings → Authorized domains**.

`src/firebase-config.json` contains the public web app configuration used by the client and GitHub Pages builds. It is not a service-account key and requires no GitHub secret. Environment overrides are listed in `.env.example`. Never add a service-account key or CLI access/refresh token to the frontend or Git repository.

`firebase.json` records the enabled providers and the Google support contact. With Firebase CLI 15.37 or newer, reproduce the provider configuration using:

```sh
firebase login
firebase deploy --only auth --project gifted-test-prep-2026
```

This command configures authentication only; it does not deploy the GitHub Pages website. Deploy website changes through the existing Pages workflow after committing/pushing them. Updating Firebase providers does not automatically redeploy the app.

For offline authentication testing, start the emulator in one terminal:

```sh
firebase emulators:start --only auth --project demo-gifted-test-prep
```

Then start an emulator-only development preview in another terminal:

```sh
VITE_FIREBASE_AUTH_EMULATOR_URL=http://127.0.0.1:9099 \
VITE_FIREBASE_PROJECT_ID=demo-gifted-test-prep \
VITE_FIREBASE_API_KEY=demo-api-key npm run dev
```

The emulator accepts disposable email/password accounts and provides a fake Google popup. It sends no real password-reset email and creates no production users. Emulator routing is ignored in production builds. Run the full test suite against it with:

```sh
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm test
```

Without that variable, `npm test` skips the emulator integration checks. Firebase signs users in; local account profiles remain browser data.

## Practice content

Stage A: `src/question-generator.js` contains 12 numerical templates with bounded parameters, calculated solutions and explanations. `src/reading-bank.js` contains three original fictional stories with six comprehension questions each. Reading stories are authored content sets, not live AI generation. A session includes about one-third reading questions (up to the 18 available) and fills the rest with numerical variants. Stage A learning content retains niqqud. Difficulty has not been calibrated with learners.

Both phases save complete question snapshots: prompts, choices, solutions, passages and any diagrams. Renewable questions are seeded from the attempt start timestamp; fixed sets use stored snapshots and a stable seed. Resuming and reviewing do not regenerate content.

The quiz shows one question at a time, with count-up timers and a live correct/submitted score. The question timer stops on submission; total time includes feedback while the quiz is visible. Hiding timers does not stop measurement. Previous/next navigation preserves the unanswered draft and elapsed time. Submitted answers stay locked and cannot repeat rewards or losses. Hints highlight the correct choice plus one saved distractor; repeat clicks while the hint is visible are ignored. Existing generated attempts and collections remain available. Old booklet/mixed attempts are excluded from the UI; the app no longer resolves or bundles their content. Legacy local storage is not erased in bulk.

The extracted bank, correction snapshots and booklet import scripts have been removed from the current tree. This does not erase past commits or previously deployed artifacts. Publishing this version replaces the site content, and its service worker clears older app caches when it activates after existing windows close. Historical repository content and downloadable Actions artifacts may need separate removal if previously published.

Built-in worlds have different name/artwork provenance; keep `public/licenses/` with deployments and see the world-specific sections below.

Run calculation, question-integrity and saved-attempt checks with `npm test`, and compile the production app with `npm run build`.

### Stage B

Choose שלב א׳ or שלב ב׳ on the training map. Stage B targets grade 2 and offers mixed practice or an area filter (verbal, quantitative, figural), four choices per question, authored solutions and additional AI explanations. The phase/area preference is saved per account in this browser; switching preferences preserves paused attempts and history. Five fixed sets group 10 questions per area, following the first supplied PDF's format.

The original 300-question bank (100 per area) is at `public/practice/stage-b-bank.json`. Additional variants are generated by `src/stage-b-generator.js`; sharp SVG diagrams and their accessible descriptions are saved with the question snapshot. Visual descriptions are included in AI explanation requests and cache hashes. The Worker tutor prompt supports both phases; deploy the updated Worker with the existing deployment steps when releasing the frontend.

See `docs/stage-b-sample-review.md` for derived, checked answers to the first PDF, source-format decisions and bank scope. Rebuild deterministic snapshots with `node scripts/build-stage-b-bank.mjs`; run `node --test scripts/stage-b.test.js` to check bank counts, calculated answers, visual rules, phase compatibility and explanation payloads.

## GitHub Pages

1. Push the project to your GitHub repository.
2. In the repository, open **Settings → Pages** and select **GitHub Actions** as the source.
3. Run **Deploy to GitHub Pages** in **Actions**. Open the deployment URL and sign in with email/password or Google.

If Configure Pages returns 404, confirm that **Settings → Pages → Build and deployment → Source** is set to **GitHub Actions**, then start a new workflow run. GitHub Pages requires an eligible plan for private repositories. Private site access is a separate GitHub Enterprise Cloud setting. The Pages build contains generated-question templates, original reading stories, icons, and answer logic. Anyone who can access the deployed site can retrieve that data from the browser bundle. Firebase Authentication gates the app interface; it does not make bundled static assets private.

Artwork sources: [Tiny Dungeon](https://kenney-assets.itch.io/tiny-dungeon) and [Monsters Creatures Fantasy](https://luizmelo.itch.io/monsters-creatures-fantasy).

Artwork download records, original frame sizes, source files and archive hashes are in `public/licenses/`. Only selected visual assets are shipped; downloaded third-party generator scripts are not executed or included. PulsarCP discloses AI-assisted graphics on its source pages; the Openclipart Fire Horse uploader uses the ai_art tag. Gordy Higgins declares public-domain status explicitly; we do not relabel that declaration as a formal CC0 license. All use is documented in the in-app terms.

## Source layout

| Module | Responsibility |
| --- | --- |
| `src/main.jsx`, `src/firebase.js`, `src/Auth.jsx` | Authentication, account lifecycle and offline app startup. |
| `src/App.jsx` | Navigation, timers, saved profile updates and behavior tracking. |
| `src/model.js`, `src/practice-rewards.js`, `src/profile-storage.js` | Attempts, locked-answer navigation, atomic answer/reward/loss updates and per-account browser storage. |
| `src/practice-catalog.js` | Fixed sets for both phases, shared by the home screen, attempts and usage reports. |
| `src/training-phases.js`, `src/practice-summary.js` | Phase/domain definitions, stable question-type keys, labels, icons and summary formatting. |
| `src/question-generator.js`, `src/reading-bank.js`, `src/stage-b-*.js` | Original practice generation and Stage B verbal/visual rules. |
| `src/random.js` | Shared deterministic seed, random sequence and shuffle algorithms. Keep stable for existing fixed sets and encounter identities. |
| `src/components/QuestionContent.jsx`, `src/components/ReasoningDiagram.jsx` | Shared answer rendering and SVG diagrams. Visual rules are shared with accessible descriptions in `stage-b-visual.js`. |
| `src/components/UI.jsx`, `src/components/Dropdown.jsx` | Shared buttons, native modal/focus behavior and dropdown interactions. |
| `src/explanation-request.js`, `worker/` | Authenticated explanation requests, Gemini generation and private D1 caching. |
| `src/battle.js`, `src/combat-rules.js`, `src/creatures.js` | Champion battles, combat stats, world rosters and compatibility with saved collections. |
| `scripts/usage/` | Read-only telemetry aggregation and workbook/CSV output. |

## Testing

```sh
npm test
npm run build
# Focus on Stage B feature parity and the explanation backend
node --test scripts/stage-parity.test.js scripts/stage-b.test.js scripts/explanation-worker.test.js
# Rebuild the original Stage B bank and fixed snapshots when intentionally updating content
node scripts/build-stage-b-bank.mjs
```

The parity suite mounts the real React app in jsdom and clicks its controls for Stage A, each Stage B area and a Stage B fixed set. It checks hints and saved distractors, authored/AI explanations, loading feedback, retries, stale-answer prevention, timer visibility, locked answers, draft navigation, reload/resume, rewards/losses, completion, battle setup, sharing data, saved review and phase/area selection. Auth and Gemini responses are substituted; these tests create no external accounts and make no paid API calls. Backend tests use real SQLite queries behind a D1 adapter and exercise request serialization, token validation, hashes, caching, reservations and quotas. Additional suites cover content calculations, rosters, themes, reports, updates and legacy compatibility. These tests need no listening server port.

Firebase Auth and Firestore integration tests require their configured emulators and otherwise skip. Native dialog focus, browser layout and the magnifier still benefit from browser smoke checks. See [Stage B source and answer review](docs/stage-b-sample-review.md) for sample answers and content decisions. Do not silently rewrite fixed content for existing users: saved attempts retain their own snapshots.

## Fixed tests and local theme packs

The training map shows five fixed 30-question sets for the selected phase. Stage A snapshots live in `src/fixed-tests.json`; Stage B snapshots live in `src/stage-b-fixed-tests.json`. `src/practice-catalog.js` supplies both without loading attempt-generation or creature logic. Their question and answer order stays independent of date and visual world. Finishing a test marks its tile complete using the account's saved history; starting or pausing it does not. The renewable practice option remains available.

Open **תפריט → עולמות וערכות** and choose **טעינת ערכת נושא · ZIP או קישור** to import a local ZIP or paste an HTTPS ZIP link, Google Drive file link, or Dropbox shared-file link. The latest imported pack replaces the previous imported pack and is stored in this browser's IndexedDB (`gifted-local-themes`), separately from account progress. Older localStorage packs remain readable; a successful new save removes only the old theme copy. IndexedDB avoids the localStorage quota shared with saved progress. Importing makes no upload request; custom pack names, IDs, images and contents are excluded from analytics. Packs contain only embedded raster images, so using them makes no external image requests. Storage failures leave the previous saved pack intact. Clearing browser site data removes the pack.

File uploads and link downloads share one import pipeline: ZIP/manifest validation, image decoding, IndexedDB persistence, then activation. Downloads are bounded to 3 MiB while streaming and time out after 20 seconds; closing the importer cancels a pending download. Link requests omit credentials, and URLs/access keys are not logged or included in analytics. Dropbox/direct URLs omit referrers; Drive API requests send only the site origin so browser-key website restrictions can be enforced. Folder links are not supported.

Dropbox legacy `/s/` and current `/scl/fi/` links retain their sharing keys. Drive `/file/d/`, `/open?id=`, and `/uc?id=` links are downloaded through `https://www.googleapis.com/drive/v3/files/{id}?alt=media`, which supports browser CORS; the importer no longer fetches Drive's `drive.usercontent.google.com` download page. Resource keys are passed in `X-Goog-Drive-Resource-Keys` as required by the API. Drive files must be shared with **Anyone with the link / Viewer**, with downloading allowed. Private Drive files require downloading separately and choosing the local ZIP; the app does not request Drive account permissions or use a proxy.

The Drive API is enabled in the existing Google Cloud project. `src/google-drive-config.json` contains a separate **public browser key**, restricted to `drive.googleapis.com` and the app's GitHub Pages/localhost origins. It does not grant access to private Drive files. `VITE_GOOGLE_DRIVE_API_KEY` can override it. A replacement project must enable the Drive API and create a matching website/API-restricted key; do not broaden the Firebase authentication key or put OAuth/service-account credentials in the frontend. Browser-key website restrictions require an origin referrer (`strict-origin-when-cross-origin`), so a site-wide `no-referrer` policy must not override the explicit Drive request policy. No backend or extra Google sign-in is needed for public link-shared ZIPs.

If a provider returns an error or blocks access, the importer still offers **הורדת ה-ZIP מהקישור** followed by the same local file picker. References: [Drive API media downloads](https://developers.google.com/workspace/drive/api/guides/manage-downloads), [Drive resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys), [browser-key restrictions](https://docs.cloud.google.com/docs/authentication/api-keys), [Dropbox shared links](https://help.dropbox.com/share/force-download).

Load your local `artifacts/pokemon-theme.zip` for the original 116-entry Pokémon roster, encounter rarity tiers and evolutions after two catches. It includes still artwork, animations, the avatar icon and branding from the former experience. Images are compressed and animation frames sampled to fit local storage. Assets originate from PokeAPI/sprites; third-party character/artwork rights remain with their respective owners. Generated packs and artwork in `artifacts/` are ignored by Git and are not included in a fresh checkout. The ZIP stays outside `public/` and is not included in the deployed app or service-worker cache.

Theme imports log structured `[Theme import]` records with a per-page import ID, source, stage and elapsed milliseconds. URL downloads add provider, download host, cross-origin status, timeout/size limits, and (when readable) response status/type, MIME type, byte count and redirect host. Failures distinguish HTTP errors, HTML responses, size limits, invalid ZIP signatures, timeouts, user cancellation, and network/CORS failures. ZIP validation, image decoding, storage and activation share the same ID. Application logs omit file names, full URLs, paths, query parameters, sharing keys and response contents; error messages redact URLs. The browser's own network errors may still display the original request URL.

A `network-or-cors` result means JavaScript received no readable response; it cannot distinguish CORS from offline/DNS/TLS failures. Check the browser's preceding console error and Network tab for the actual browser diagnosis. Deploying to GitHub Pages does not add CORS permission to Drive download pages; the configured Drive API route avoids that download-page restriction. The download-and-select fallback remains available.

Theme ZIP format (version 1): root `theme.json` plus referenced PNG, GIF, JPEG or WebP files. Both ZIP size and total expanded size must be at most 3 MiB, with at most 450 entries and 200 creatures. Images must decode and be at most 2048×2048. Absolute/remote paths, traversal, duplicate paths, SVG/HTML/scripts, missing references, invalid rarity/color values and duplicate creature IDs are rejected. An optional `README.txt` can hold source/rights notes. No scripts, stylesheets or remote resources are supported.

The manifest has `version: 1`, a lowercase alphanumeric/hyphen `id`, `name`, `description`, `avatar` and `companion` creature IDs, and a `creatures` array. Each creature has `id`, `name`, `english`, `color` (grass/fire/water/air/electric/psychic/earth/fairy), `rarity` (standard/epic/legendary/mythical), and an `image` archive path. Optional `animation` is an animated raster path; optional `evolution` has `name`, `english`, `image` and optional `animation`. `encounter: false` keeps historical entries out of encounters. Optional manifest fields: `icon`, `brand`, `tagline`, `hero`, `singular`, `plural`, and `mark: "ball"`. The Pokémon ZIP is a complete example.

Theme manifests may include `testImages: { "incomplete": "images/closed.webp", "completed": "images/open.webp" }`. Both images must be embedded raster assets and pass the same validation as creature images. Fixed test cards select the image from saved completion state, with a shadow, keyboard focus and hover motion (disabled for reduced motion). Without these fields, a world's avatar/companion artwork is used. The updated Pokémon ZIP includes closed/open Poké Ball backgrounds; reimport it to update an already-installed pack.

Pages deployment is self-contained in `.github/workflows/pages.yml`: install, test, build, upload with `actions/upload-pages-artifact@v5`, then deploy with `actions/deploy-pages@v4`. Both steps explicitly use `github-pages`. The maintained deploy action discovers the current run's artifact through the workflow artifact service and handles OIDC, status polling and cancellation. Avoid adding an immediate repository REST `getArtifact` check: it returned 404 directly after a successful upload in run 46848937234, although the artifact was subsequently visible. Uploads time out after five minutes; deployment has a ten-minute internal timeout within an eleven-minute step. No separate deployment script is needed. After changing this workflow, start a new workflow run from the updated commit; rerunning an older failed run uses its old workflow.

## Local usage spreadsheet

Run `firebase login` with an account that can read this project's Firestore data and Firebase Authentication users, then:

```sh
npm run usage:export
```

This creates an Excel workbook in the ignored `artifacts/usage/` directory. It starts with **Summary** (one row per user, identified by email, with sessions, active days, completed tests, answers, accuracy, hints, active minutes and last activity), followed by **Users** (sessions, active days, tests, answered/seen questions, correct/wrong answers, accuracy, hints, focused time, explanation/passage/help usage and account timestamps), **Question types**, **Questions** (one row per user + attempt + question), and **Notes** (definitions, sources and limits). It only reads Firebase; it does not change accounts, rules, progress or telemetry. Names and emails are included, but passwords, password hashes and credentials are neither requested nor written to the report.

```sh
# Optional reporting window; end is exclusive, ISO timestamps use UTC here
npm run usage:export -- --from 2026-11-01T00:00:00Z --to 2026-12-01T00:00:00Z
# Select a Firebase CLI login or another project
npm run usage:export -- --account you@example.com --project gifted-test-prep-2026
# UID-only report when the account cannot list Firebase Auth users
npm run usage:export -- --no-users
# Dependency-free spreadsheet-readable CSV files instead of XLSX
npm run usage:export -- --format csv --out artifacts/usage/csv
# Exercise the whole exporter locally with synthetic data and no Firebase access
npm run usage:export -- --demo --out artifacts/usage/demo.xlsx
```

XLSX generation uses the bundled Codex spreadsheet runtime, discovered under `~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules`. Set `ARTIFACT_NODE_MODULES` to the bundled `node_modules` path if yours differs. CSV output needs only this project's installed dependencies. The script locates the installed Firebase CLI on `PATH` and uses its account selection/token refresh; it does not ask for a service-account key. If necessary, set `FIREBASE_CLI_PATH` to the installed Firebase CLI's `lib/bin/firebase.js` entry. The authentication adapter uses the installed CLI's internal auth module (tested with firebase-tools 15.37.0); a future CLI layout change may require updating that adapter. Authentication/permission failures stop the export rather than writing an incomplete report. `--no-users` deliberately omits Auth metadata and users without recorded activity.

**Interpretation:** explicit login events were never recorded, so the workbook labels session counts as a **login proxy**. Reloads/new tabs and restored sign-in sessions also increment sessions. Auth's last sign-in timestamp is included separately. Historical renewable questions without type metadata stay **Unknown**; fixed-test questions can be classified from their bank. New telemetry includes stable `questionType` keys for math, reading and the three Stage B areas. The Question types and Questions sheets retain those distinctions; legacy Math/Reading columns on the Users sheet describe Stage A only. Counts describe retained uploaded telemetry (normally up to 85 days), not lifetime usage. Unanswered questions are separate from wrong answers. Duplicate telemetry and repeated submissions for the same question attempt are not counted twice. Timestamps are UTC; active days use Asia/Jerusalem.

For offline troubleshooting, `--input path/to/usage.json` accepts `{ "users": [{ "uid", "email", "name", "created", "lastLogin", "disabled" }], "batches": [{ "id", "uid", "sessionId", "events": [...] }] }`; timestamps in this input are epoch milliseconds. This does not require a Firebase login. `--preview` additionally writes local workbook QA images. Generated workbooks and CSVs remain outside Git and the deployed site.

## Creature battles

Every built-in world and imported pack supplies attack, defense, health and an elemental type. Older ZIPs without combat fields receive random in-range stats and a randomly rotated, balanced eight-element distribution on import. Generated fields are saved with the theme, including evolution stats, so they do not reroll on refresh or account switches. Previously saved themes without fields receive stable seeded defaults. Explicit values are preserved; invalid supplied values are rejected. Generated base ranges are attack 22–30, defense 10–17 and health 85–110, with a small rarity multiplier (up to 1.12), within the full allowed limits. New packs can explicitly set `element` (fire/grass/earth/electric/water/air/psychic/fairy), `attack` and `defense` (integers 1–100), and `health` (integer 10–500). The same fields are optional on `evolution`; omitted evolution stats receive a random 5–15% increase, capped at the allowed limits. Combat elements are independent of card artwork colors. The updated local Pokémon ZIP explicitly retains each species' original theme element/color.

Only correct answers recruit a creature, once per question. Each successful capture snapshots its battle stats in the saved answer. The speed multiplier is `1 + 0.5 × max(0, 1 − answerMs / windowMs)`: a 30-second window for non-reading questions (including Stage B), 60 seconds for reading. It is capped at +50%, never penalizes slow answers, and missing/invalid legacy timing grants no bonus. Reading time and timing while the quiz is active follow the existing question timer; hiding the timer does not stop measurement. The collection keeps each species' strongest captured stats, while each test's correct-answer count determines its enemy count and maximum number of deployed champions.

Finishing a test creates one deterministic enemy per correct answer and opens a battle in its results. Before fighting each enemy, the player selects a champion from the owned bag for that battle world, with stats and elemental advantage shown. This includes earlier captures. Surviving deployed champions can be reused; defeated champions cannot return during that battle. New deployments consume a battle-local bag copy and cannot exceed the number of correct answers. Defeated champions lose one owned copy from the battle world's permanent backpack. Surviving champions remain available; a saved receipt prevents the same defeat from removing another copy after review or reload. Older in-progress battles retain their existing fighters. Autoplay attacks within the current encounter and pauses for the next champion choice; quick finish chooses automatically. Attacks alternate; guard heals 8% of maximum health (without exceeding it) and reduces the next incoming hit. The elemental ring is fire → grass → earth → electric → water → air → psychic → fairy → fire: damage is ×1.5 against the next element, ×0.75 against the previous, otherwise ×1. A minimal damage floor guarantees that attacking battles end. Enemies use base stats with a slight attack/health reduction; speed bonuses benefit only the player's recruits.

Manual attacks, autoplay, faster playback and an instant resolve are available. **Skip battle** opens a styled confirmation dialog that pauses autoplay; cancelling returns to the fight and confirming permanently marks that battle skipped. Battles, including skipped/won/lost states, are saved with the test result and resume after navigation/reload. Battles do not award extra captures or change the test score. Confirmed defeats remove owned copies as described above; skipping does not remove surviving champions. Zero correct answers show an encouraging empty-team message. Sounds follow the app's sound toggle and respect browser audio restrictions; reduced-motion preferences disable battle animations.

To add explicit combat fields to a local theme ZIP, run `node scripts/upgrade-theme-combat.mjs path/to/theme.zip` (updates that ZIP in place). The helper validates the resulting archive before writing. Existing installed packs work without reimport; reimport the updated Pokémon ZIP to use its explicit assignments. Generated ZIPs stay in ignored `artifacts/`.


## Updating the installed app

Production PWAs check for a new service worker at launch, when returning to the app/going online, and every minute while visible. A downloaded update normally waits until all old windows close. The top bar now shows **נדרש עדכון** when an update is ready; tapping it saves the current test, activates the waiting worker and reloads that window. Battles are already saved after each turn. If saving fails, the app shows an error and does not request activation. Other open windows are offered an update rather than force-reloaded. Local development does not register a service worker. Devices running a version from before this button was introduced need to close and reopen the app once to receive the new update controls.

Quiz companions display their names. Unanswered questions use the selected world; previously earned companions retain their capture identity and show their original world when different. Review question types include math, reading and all three Stage B areas, with icons alongside text. Results have a Share dialog with native device sharing, WhatsApp message sharing, Facebook link sharing, and copyable text. Shared messages contain scores and optional battle victories, without names, emails, user IDs, query strings or URL fragments.

PWA lifecycle diagnostics use the console prefix `[PWA update]`. They include the update attempt number, elapsed time, worker states, registration scope, activation messages and failure stage with the original error/stack. Periodic checks use debug-level logging; errors and failures are visible at warn/error level. Service-worker cache installation and activation failures are also logged. Enable **Preserve log** in browser developer tools before retrying an update, so a successful reload does not erase the first failed attempt. No saved game, theme content or credentials are included in these logs.

## Shared dialogs

All modal dialogs use `Modal` in `src/components/UI.jsx`, including Help, Terms, Backpack, Share, account details, subscription signup, battle skip confirmation, and theme import. The native dialog is portaled to `document.body`, with one `.modal` style for fixed viewport centering, bounded height, internal scrolling, text wrapping, backdrop and page scroll locking. Escape, backdrop clicks, keyboard focus containment and focus restoration are handled centrally. Dialog-specific classes only customize their content or width. The top bar keeps the backpack as a direct action. Other actions live under “תפריט”: עולמות וערכות, תצוגה וצליל and עזרה ושיתוף use aligned disclosure headings. חשבון ועדכונים opens a dialog with the signed-in name, Google photo or initials, email when available, trial/beta subscription status, subscription details and available app updates. Sign-out remains beside the logo. Root and world dropdowns share `Dropdown` behavior for outside clicks and Escape; actions close the menu and dialogs restore focus to the visible root trigger. The theme importer uses the shared modal.

## AI explanations

After submitting an answer, or while reviewing results, choose **בקשת הסבר נוסף ✨** for a simple Hebrew explanation. A spinner and status message appear immediately, with reassurance after 12 seconds. Existing authored solutions remain available. Errors offer a retry. If another session is generating the same explanation, the app automatically waits for its cached answer.

The browser sends its Firebase ID token and question to a Cloudflare Worker. The Worker verifies Google's signature, issuer, audience and token times before accessing the cache or Gemini. The Gemini key is a Worker secret, never in the frontend. Only question content is sent to Gemini. Firebase Authentication and existing Firestore tracking remain unchanged. The same Worker serves account trial/subscription state at `/membership`. No Google service-account key, Cloud Function, Blaze upgrade or billing account is needed for this backend.

The private D1 database stores explanations by a versioned SHA-256 hash covering normalized text, instructions, reading passage, ordered choices, correct index and authored solution. Stage B visual frame descriptions are part of the submitted prompt, so the hash distinguishes different diagrams. Random round IDs are ignored. All signed-in users share cached explanations. Model changes retain cached answers; bump the hash version in `worker/explanation-core.js` when changing the prompt policy and wanting fresh explanations.

Atomic D1 batches reserve a cache miss for two minutes and charge generation quotas together, preventing concurrent duplicate generation. Complete responses are saved before returning. Failed/blocked/truncated responses are not cached and their reservations are released. A crash after Gemini succeeds but before saving can require regeneration after expiry. Cache hits bypass generation quotas. Attempts, including failures, are capped at 2,000 per UTC month across the project and 30 per account per UTC day. Setting the monthly cap to `0` disables generation while keeping cached responses. These are app limits, **not a Google free allowance**. Stay on Cloudflare Workers Free and use an unbilled Gemini project with an available free-tier model; requests may stop when provider quotas are exhausted. Check [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

### Set up and deploy the Worker

```sh
npm ci --prefix worker
npm run login --prefix worker
npm run db:create --prefix worker
```

Copy the returned database ID into `worker/wrangler.jsonc`. Set the Cloudflare account ID and allowed frontend origins there. Create a key in an unbilled project in [Google AI Studio](https://aistudio.google.com/apikey). Store it directly in Cloudflare using the hidden CLI prompt:

```sh
cd worker
npx wrangler secret put GEMINI_API_KEY
npx wrangler d1 migrations apply gifted-explanations --remote
npx wrangler deploy
```

`GEMINI_MODEL` and `EXPLANATION_MONTHLY_LIMIT` are configurable in `worker/wrangler.jsonc`. Verify the model is available to your Gemini project. Do not enable billing or upgrade Cloudflare to a paid plan for this setup.

The deployed Worker origin is checked into `src/explanation-config.json`. Override it with `VITE_EXPLANATIONS_API_URL` for another deployment, then run `npm run build`. This is public configuration. GitHub Pages deploys the frontend; it does not deploy the Worker. For local backend development, put `GEMINI_API_KEY` in ignored `worker/.dev.vars`, apply migrations with `npx wrangler d1 migrations apply gifted-explanations --local`, and run `npm run dev --prefix worker`. Point `VITE_EXPLANATIONS_API_URL` at that URL. Use real Firebase sign-in: the Worker rejects unsigned emulator tokens.

### Verify

A live browser check on 2026-12-01 verified the real explanation button, visible waiting state, generated Hebrew answer, and identical cached result on repeat. The temporary Firebase test account was deleted afterward. A separate mock-only browser check verified failures, retry, the 12-second reassurance message, and successful completion. D1 metadata confirmed two generation attempts for the two distinct smoke-test questions, with repeated requests served from cache.

`npm test` covers hash identity, input bounds, token signatures and project boundaries, real SQLite cache/lease/quota queries, concurrent requests, failures and recovery, and browser retries/account changes. `npm run build` checks the frontend. For a deployed smoke test, request an explanation then repeat the same question from a second signed-in session: the response should have the same hash and `cached: true`, with no extra generation attempt in `explanation_usage`.

## Fantasy Cuties and backpack rules

**Fantasy Cuties** (the stable saved mode ID remains `realms`) is an original built-in fantasy world with eight original companions and crisp, full-color transparent illustrations generated using OpenAI's built-in imagegen. It uses original names and designs. The artwork and exact prompts are bundled in `public/creatures/realms/` and `public/licenses/realms-art-prompts.json`. It works offline through the existing service-worker asset cache.

A newly submitted wrong answer removes one randomly selected owned copy from the current world's backpack, if nonempty. Each owned copy has an equal chance. Other worlds remain untouched. The removed companion's name is saved with the answer and shown in feedback and review. The answer and inventory update are saved together; revisiting, double-submitting or reloading an answered question cannot apply the loss again. Removing the last copy also removes its saved combat stats; remaining copies retain their stats. Correct answers keep the existing capture and speed-bonus behavior.

## Tolkien character world

**שר הטבעות** is a separate built-in world with 24 named Tolkien characters, including Aragorn, Gimli, Gandalf and Frodo. It uses newly generated book-inspired illustrations rather than film stills or actor likenesses. The user is handling reuse permissions; the project does not claim that Tolkien's works are public domain, that this is licensed by the rights holders, or that generated artwork grants rights to the underlying characters. Sources and exact imagegen prompts are recorded in `public/licenses/tolkien-art-prompts.json`. Fantasy Cuties keeps its original eight companions and stable IDs, so its saved progress remains valid.

The header avatar opens account details directly. All shared dialogs use an icon-only close button with a Hebrew accessible label, Hebrew beta-offer messaging and explicit RTL/start alignment. Email addresses, URLs, source quotations and numerical diagrams retain their appropriate writing direction.

## Admin dashboard

A read-only **ניהול המערכת** view is available only to the configured administrator. It includes the spreadsheet exporter's summaries, users, question-type and question-level reports, plus current beta subscriptions and explanation usage/cache counts. Date filters, user search, pagination and CSV downloads are included. Every backend request requires both a signed Firebase admin claim and a server UID allowlist check; no reporting data is bundled in the frontend.

See [Admin dashboard setup and security](docs/admin-dashboard.md) for the configured account, read-only Google service identity, credential handling, role changes, retention limits and tests. The spreadsheet exporter and dashboard share the same aggregation code.
