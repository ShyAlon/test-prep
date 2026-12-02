# Trial and beta subscriptions

Each Firebase account receives one free **started** test across both training phases, all areas and both fixed/renewable practice. Pausing, resuming, reviewing answers and opening old results do not consume another test. Choosing a new test after using the allowance opens the subscription dialog before replacing any active attempt.

The flow is: subscription-required explanation → plan overview → zero-payment confirmation → success → the originally selected test. The plan is marked **Free while in Beta**. Only the explicit “הפעלת המנוי בחינם” click calls activation. Viewing a plan, reaching checkout, closing the dialog or seeing an error never activates access. No card fields, payment processor, stored payment method, recurring charge or automatic paid conversion exist. Switching to a future paid offer must require new explicit consent and a new implementation; these records cannot authorize charging anyone.

Active beta members can start further tests in either phase. The home screen exposes subscription details and the current state. Opening an existing test or its results remains available even when the membership service is temporarily unreachable. New starts and activation require an online membership check; failures show retry controls and preserve local progress. An unacknowledged trial request keeps its exact pending snapshot and attempt ID so a retry cannot consume a second allowance.

## Account data and API

The existing Cloudflare Worker verifies the Firebase ID token. The UID always comes from that verified token, never from the request body. Its private D1 database contains `memberships`, created by `worker/migrations/0002_memberships.sql`:

| Column | Meaning |
| --- | --- |
| `uid` | Firebase UID, primary key. |
| `trial_attempt_id` | First authorized attempt ID; immutable once set. |
| `trial_started_at` | Server timestamp in epoch milliseconds. |
| `beta_activated_at` | First successful beta confirmation, epoch milliseconds; null before activation. |
| `offer_version` | Accepted offer (`beta-v1`); null before activation. |

`GET /membership` returns the authenticated account's trial state and either `subscription: null` or `{plan: "beta", status: "active", paymentMode: "free_beta", amount: 0, activatedAt, offerVersion}`. Repeated GETs do not activate anything. `POST /membership` accepts exactly one of:

```json
{"action":"begin-trial","attemptId":"123456789"}
```

```json
{"action":"activate-beta","offerVersion":"beta-v1"}
```

Trial allocation uses an atomic insert/upsert: concurrent different attempts cannot both take the free allowance. Repeating the same attempt ID is safe; subsequent IDs require an activated subscription. Activation is idempotent and preserves its first timestamp. It does not overwrite trial state. Server responses disable caching and respect the existing allowed-origin policy. No other account's membership can be read or modified through this API.

Trial use and activation persist across devices/sign-ins. Questions, progress and history still remain in browser local storage; subscription syncing does not sync those snapshots. On loading an older profile, an existing active test or history is registered as its already-used trial, retaining access to that progress. Importing legacy progress also prevents another local free start; reload reconciles it with the server.

This beta gate controls the app's test-start flow. Practice material is still bundled in public static assets; Firebase sign-in and the UI gate do not make those assets private. A future paid product requiring tamper-resistant content delivery needs server-authorized content access as well as verified billing webhooks and entitlement lifecycle handling. There is no expiry or paid billing lifecycle in this beta release.

## Deployment and tests

Apply the additive migration and deploy the existing Worker before releasing the frontend:

```sh
cd worker
npm run db:migrate
npm run deploy
```

The frontend uses the same origin as explanations (`src/explanation-config.json` or `VITE_EXPLANATIONS_API_URL`). No Firestore rules, new provider, billing account or payment credentials are required. Keep applying all migrations for a new local D1 database.

```sh
node --test scripts/membership.test.js scripts/stage-parity.test.js scripts/explanation-worker.test.js
npm test
npm run build
```

Tests use real SQLite queries behind a D1 adapter plus the real HTTP handler/client. React tests mount the actual app and cover trial gating across phases, fixed-set return, pause/resume, checkout cancellation, explicit activation, waiting/retry, duplicate-click protection, existing history, persisted memberships, network recovery and account isolation. Auth/Gemini are substituted; tests create no production accounts or paid requests. Existing feature-parity tests run as beta subscribers, alongside the dedicated trial tests.
