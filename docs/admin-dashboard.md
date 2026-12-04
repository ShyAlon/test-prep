# Protected admin dashboard

The dashboard is read-only. Only the verified Firebase user `shy.alon@gmail.com` (UID `KU88BqUyb5XwrqORB3TdP1g4zki2`) is configured initially. It opens through **תפריט → ניהול המערכת**, or the account dialog. The app refreshes the Firebase ID token when checking access; reload the app after a role change.

## Authorization

Both a signed Firebase custom claim `admin: true` and membership in the Worker's `ADMIN_UIDS` allowlist are required on **every** admin request. The Worker validates the JWT's signature, project, issuer and lifetime before checking these. Neither a hidden menu, URL parameter, email string, client-supplied role nor subscription status grants access. Non-admin requests fail before any reporting data is read. Admin responses use `Cache-Control: no-store`; the client does not save reports in browser storage and rejects responses after an account switch. Frontend code may be inspected by anyone; account/report data comes only from protected endpoints.

`GET /admin/access` returns `{admin:true}` only to an authorized administrator. `GET /admin/report?from=ISO_DATE&to=ISO_DATE` returns a report for an inclusive start and exclusive end, up to 85 days. Invalid ranges fail with 400. Missing authentication returns 401; missing permission returns 403. Data-source failures return 503 without credentials or upstream response details. There are no account modification, subscription-grant, delete or admin-promotion endpoints.

## Data and spreadsheet parity

The Worker reuses `scripts/usage/aggregate.mjs`, the same aggregation code as `npm run usage:export`. The shared read-only Firebase reader is `shared/firebase-usage.js`; CLI credentials stay in the Node-only `scripts/usage/firebase-source.mjs`. No spreadsheet file is uploaded or publicly served.

The dashboard includes summary and per-user usage, question types, question-level attempts, dates, hints, active/quiz/review time, authored-solution/passage/help/results openings, Auth account creation/last-sign-in/disabled status, and diagnostic definitions. The date range affects usage events; current subscription and explanation quota/cache status are shown separately. Emails identify users when available; search also accepts names and UIDs. Tables paginate at 50 rows, with CSV export of the full current filtered table. CSV exports guard against spreadsheet formula injection.

Subscription records and explanation counts come from D1. Cached AI answer text is not exposed. Auth reads request only UID, email, display name, creation/sign-in times and disabled state; password hashes, provider tokens and custom credential fields are never requested or returned. Current dashboard read limits are 4,000 telemetry batches and 4,000 users; larger data sets fail rather than silently returning incomplete results. The CLI exporter remains available for larger offline reports.

Counts cover retained uploaded activity, normally up to 85 days, not lifetime totals. A session is a login proxy, not a recorded login event. Missing/offline telemetry may be absent; unknown historical question types remain unknown. Dates in tables use Asia/Jerusalem; the filter uses UTC. The report notes explain deduplication, unknown outcomes and clipped dwell intervals.

## Read-only service identity

The dedicated service account `gifted-admin-reader@gifted-test-prep-2026.iam.gserviceaccount.com` is assigned only `roles/datastore.viewer` and `roles/firebaseauth.viewer`. Its JSON key is stored as the encrypted Cloudflare secret `ADMIN_GOOGLE_SERVICE_ACCOUNT`, never in the frontend, repository, local artifacts or logs. The Worker exchanges a signed service-account assertion for a short-lived Google access token. No Firebase CLI refresh token is deployed. Existing Firestore client rules remain closed to reading other users' telemetry.

The operator explicitly approved creating this service account, assigning those two read-only IAM roles, and storing its key in Cloudflare. `scripts/provision-admin-reader.mjs --apply` performs that setup, preserving the existing IAM policy/etag and piping the key directly to Wrangler. It creates a new key when rerun; use it for initial setup, not routine deployment. For rotation, replace the Worker secret with a new key and retire the superseded key after checking the new deployment. Do not grant the reader Firebase Auth Admin or project Owner/Editor.

## Granting and revoking UI/API access

A trusted project administrator uses the existing Firebase CLI login, without deploying CLI credentials:

```sh
# Preview; makes no changes
node scripts/admin-access.mjs --email owner@example.com --grant
# Apply only after confirming the exact verified account
node scripts/admin-access.mjs --email owner@example.com --grant --apply
# Revoke its custom admin claim, preserving unrelated claims
node scripts/admin-access.mjs --email owner@example.com --revoke --apply
```

The helper requires exactly one verified matching account and merges existing claims. New administrators also require an explicit `ADMIN_UIDS` configuration update and Worker deployment. Revoking a claim is reflected after token refresh/expiry; for immediate denial remove the UID from `ADMIN_UIDS` and redeploy. No app user can call this operator helper through the Worker. Firebase ID-token verification does not check Auth revocation on every request, so do not rely on claim revocation alone for immediate lockout.

Deploy with the existing Worker deployment command; publish the frontend separately through GitHub Pages. Ordinary app functionality remains independent of the admin reader's credentials.

## Verification

```sh
node --test scripts/admin.test.js scripts/usage-report.test.js scripts/stage-parity.test.js
npm test
npm run build
```

Tests cover strict claims/allowlist checks, unauthorized reads and methods, signed claims, spreadsheet/report parity, privacy of cached answers, claim merging and verified-email checks, account switching, ordinary-user menu absence and the actual admin navigation/report UI. Test data is synthetic and creates no external accounts.
