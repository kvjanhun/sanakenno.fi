# Spec 104: Google Sign-In for the Admin

Status: approved
Branch: spec/104-admin-google-sign-in
Execution: isolated

## 1. Objective

The admin opens with the curator's own Google account and nothing else, in production and on staging. Password login is removed altogether, so there is no password to steal or phish. Requested by the curator on 2026-12-29.

## 2. Invariants & Non-Goals

- **Invariants:**
  - Google is the only way to sign in to a deployed admin. If its settings are missing, nobody can sign in.
  - Exactly one Google account is let in, and the server checks it even though Google's own "Personal" setting (§3, step 1) also keeps others out.
  - The game never depends on Google. Missing or wrong settings affect only the admin login.
  - Sessions work as they do now: a random ID in an `HttpOnly`, `SameSite=Strict` cookie, seven days, with CSRF tokens.
  - The repository is public, so the allowed address, client secret and tokens never appear in code, workflow files, logs or error messages.
- **Staging signs in at `https://staging.sanakenno.fi`,** which shows the PR deployed last. Google accepts only addresses registered in advance, and every PR preview gets its own, so the separate `pr-<N>` links have no admin login. To use the admin of an older PR, re-run its preview job, which makes it the newest.
- **Staging has its own Google client**, so code in an unmerged PR never holds the production client secret.
- **No recovery feature.** The curator can change the allowed account in Secret Manager and redeploy.
- **Non-goals:** several admins or roles, player accounts, passkeys, Google access beyond sign-in, a new session length. The `admins` table stays, because sessions and `admin_log` point to it.

## 3. Contract & Architecture

- **Settings (`admin-google-config.ts`):** `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `ADMIN_GOOGLE_EMAIL` and the existing `BASE_URL`. All four are required, and there is no separate rule for any environment.
- **Hono Routes (`/api/auth`, new file `admin-google.routes.ts`):**
  - `GET /google/start` creates a random `state`, `nonce` and PKCE verifier, stores them in a 10-minute `HttpOnly`, `SameSite=Lax` cookie limited to `/api/auth/google`, and redirects to Google with scope `openid email` and `prompt=select_account`. The cookie is needed because the callback can land on another of the three Cloud Run instances. It must be `Lax`, since a `Strict` cookie is not sent on the way back from Google. The request carries no `login_hint`, which would show the admin's address to anyone who opens the link. Opened at any other host than the one in `BASE_URL`, such as a `pr-<N>` link, it redirects to the admin at `BASE_URL` instead, since the callback could not read the cookie there.
  - `GET /google/callback` clears that cookie, compares `state`, exchanges the code at Google's token endpoint (10-second timeout), and checks the ID token: `iss`, `aud`, `exp`, `nonce`, `email_verified`, and `email` equal to `ADMIN_GOOGLE_EMAIL` ignoring case. It then creates the session with the existing `createAdminSession`, writes `login` with detail `google` to `admin_log`, and redirects to `/#/admin`.
  - Any failure redirects to `/#/admin?login_error=<code>` with `denied`, `cancelled`, `busy` or `failed`, creates no session, and logs only the reason.
  - `start` and `callback` share a limiter of 20 requests per IP in 15 minutes.
  - `POST /login` and `POST /change-password` are removed. `POST /logout` and `GET /session` stay as they are.
  - The redirect address is always built from `BASE_URL`, never from request headers.
- **No new dependency.** The ID token comes straight from Google over HTTPS in exchange for the client secret, and [Google's guide](https://developers.google.com/identity/openid-connect/openid-connect) says it can then be trusted without checking the signature. The claims are still checked, with a Zod schema.
- **Address instead of Google's account ID:** Google recommends `sub`, because an address can change owner on some domains. The address is easier to set and read, and this is safe for a `@gmail.com` account. If the admin account is on another domain, use `sub` instead.
- **Kysely Queries (`admin-auth.queries.ts`):** `ensureAdmin` returns the oldest `admins` row, which the session and log belong to, and creates one named `admin` in an empty database. `getAdminByUsername`, `getAdminById`, `createAdminUser`, `updateAdminPassword` and `deleteSessionsForAdmin` are removed.
- **Database:** migration `0016-remove-admin-passwords` deletes all rows in `sessions` once, so no session opened with the password survives, and drops `admins.password_hash` where it exists. The baseline and `AdminsTable` lose the column. Player sessions are in another table and are not touched.
- **Admin UI (`@sanakenno/admin`):** `LoginPage` shows one button, "Kirjaudu Googlella", a plain link to `/api/auth/google/start`, in place of the form. `useAdminStore.login` and `adminLogin` are removed. The error code is read once and removed from the address bar:

  | Code        | Text                                               |
  | ----------- | -------------------------------------------------- |
  | `denied`    | Tällä Google-tilillä ei ole pääsyä ylläpitoon.     |
  | `cancelled` | Kirjautuminen peruttiin.                           |
  | `busy`      | Liian monta yritystä, odota hetki.                 |
  | `failed`    | Google-kirjautuminen epäonnistui. Yritä uudelleen. |

- **What replaces the password elsewhere:**

  | Used the password                                   | Instead                                                                                                                      |
  | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
  | Local development                                   | `pnpm run admin:session` (below), or Google through a registered `localhost` address with the settings in a git-ignored `.env` |
  | Agents viewing the admin, in cloud sessions too     | `pnpm run admin:session`                                                                                                     |
  | 11 integration test files that log in               | One shared helper that opens a session with `createAdminSession`                                                             |
  | `seed.ts` (`ADMIN_INITIAL_PASSWORD` or the default) | Creates the `admin` row without a password                                                                                   |
  | `scripts/create-admin.ts`                           | Deleted, since `ensureAdmin` creates the row                                                                                 |
  | `argon2`                                            | Removed from both `package.json` files, `onlyBuiltDependencies`, `licenses.ts` and `OPEN_SOURCE_LICENSES.md`                  |

  `scripts/admin-session.ts` adds a session to the local SQLite file and prints its cookie, to set in the browser. It refuses to run with `TURSO_DATABASE_URL` or `NODE_ENV=production`. It is not a way around the login, because it needs write access to the database file, and the server gets no new endpoint or setting. `pnpm run dev` reads `.env` when the file exists. `pnpm run screenshot` has no admin targets and does not change.

- **Deployment (`ci-web.yml`):**
  - Production adds its three secrets (step 3) to `--update-secrets`.
  - Staging adds `BASE_URL=https://staging.sanakenno.fi` to `--set-env-vars` and its three secrets with `--set-secrets`.
  - The preview deploy has no `--no-traffic`, so `staging.sanakenno.fi` follows the newest revision without a fixed tag.
  - The sticky PR comment says that the admin login works only at `staging.sanakenno.fi`, and loses its "once DNS is mapped" note.
- **Docs:** `PROJECT_MAP.md` (admin login, endpoints, production and staging settings, `LoginPage`, scripts).
- **Version History:** `Skip (internal / admin / infra / refactor / test / chore)`

### Manual / External Steps (before the PR is opened)

A deploy fails if one of its secrets is missing, and the version already running then stays up. The PR's first preview needs the staging secrets, so do all the steps at once.

1. **Set up sign-in.** Signed in with the Google account that will be the admin, open [Google Auth Platform](https://console.cloud.google.com/auth/overview) in the Sanakenno project and choose "Get started". Name the app "Sanakenno Admin" and choose the audience **Personal**, which lets in only the account that created the app.
   - Personal is a permanent choice for the project. If the project already has another audience, it cannot be switched. Then either create the client in a new project, or keep **External**. With External, any Google account reaches the callback and the server turns it away.
2. **Create two clients** under Clients, both of type "Web application", each with its own authorized redirect URIs:

   | Client            | Authorized redirect URIs                                                                                              |
   | ----------------- | --------------------------------------------------------------------------------------------------------------------- |
   | Sanakenno         | `https://sanakenno.fi/api/auth/google/callback`                                                                       |
   | Sanakenno staging | `https://staging.sanakenno.fi/api/auth/google/callback` and `http://localhost:5173/api/auth/google/callback` (optional, for local use) |

   A client secret is shown in full only once, so store it (step 3) before closing the page. A new address can take from five minutes to a few hours to work.

3. **Store five secrets** in the project that runs Sanakenno. On a Mac, copy each value and run its line. `admin-google-email` is the address of the account from step 1, and both environments use it.

   ```sh
   pbpaste | tr -d '\n' | gcloud secrets create google-oauth-client-id --data-file=-
   pbpaste | tr -d '\n' | gcloud secrets create google-oauth-client-secret --data-file=-
   pbpaste | tr -d '\n' | gcloud secrets create google-oauth-staging-client-id --data-file=-
   pbpaste | tr -d '\n' | gcloud secrets create google-oauth-staging-client-secret --data-file=-
   pbpaste | tr -d '\n' | gcloud secrets create admin-google-email --data-file=-
   ```

4. **Let the services read them.** Skip this if their service accounts already have Secret Manager Secret Accessor on the whole project.

   ```sh
   allow() {
     sa=$(gcloud run services describe "$1" --region europe-north1 --format='value(spec.template.spec.serviceAccountName)')
     gcloud secrets add-iam-policy-binding "$2" --member="serviceAccount:$sa" --role=roles/secretmanager.secretAccessor
   }
   allow sanakenno google-oauth-client-id
   allow sanakenno google-oauth-client-secret
   allow sanakenno admin-google-email
   allow sanakenno-staging google-oauth-staging-client-id
   allow sanakenno-staging google-oauth-staging-client-secret
   allow sanakenno-staging admin-google-email
   ```

**Before the merge:** sign in at `https://staging.sanakenno.fi/#/admin`. If another PR was deployed after this one, re-run this PR's preview job first.

**After the merge has deployed:** sign in at `https://sanakenno.fi/#/admin`. If it fails, correct the secret or the redirect URI. A corrected secret needs a new deploy, for example by re-running the deploy job. Sending traffic back to the previous revision restores the game but not the password login, because the password column is gone.

If the production service still has `ADMIN_INITIAL_PASSWORD`, remove it. It is not used any more.

Google deletes a client that has not been used for six months, and emails 30 days before.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [ ] **Integration (`tests/integration/admin-google.test.ts`, real app and database, with only Google's token endpoint replaced):**
  - The allowed account gets a session that opens an admin endpoint, and an `admin_log` row.
  - No session is created for: another address, an unverified address, a wrong or missing `state`, a wrong `nonce`, `aud` or `iss`, an expired token, a cancelled sign-in, a token endpoint error or timeout, and missing settings.
  - The token request carries the PKCE verifier that matches the challenge sent by `start`.
  - `start` at another host than the one in `BASE_URL` sets no cookie and redirects to the admin at `BASE_URL`.
  - The 21st request in 15 minutes from one IP is refused, and works again after the window.
  - The redirect address ignores `Host` and `X-Forwarded-Host`.
  - Neither the logs nor the redirect contain the address, the code or a token.
- [ ] **Integration (migration):** on a database with an admin, a password and sessions, `0016` empties `sessions`, drops the column, and keeps the `admins` row, `admin_log` and `player_sessions`. It also passes through the libSQL dialect, and a new database ends up with the same schema.
- [ ] **Integration (`admin-session.ts`):** the printed cookie opens an admin endpoint, and the script refuses Turso and production.
- [ ] **UI Interaction:** `LoginPage` links to the Google sign-in and shows an error code once.
- [ ] The CSRF, session expiry and logout tests still pass with the new helper. Only the tests of the password itself are deleted.

### Visual & Mechanical Gate

- [ ] **Visual Inspection:** the login page, with and without an error, at 390px and 1280px in light and dark.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
- [ ] **Staging, by the curator:** sign-in with Google works at `staging.sanakenno.fi`.
- [ ] **Production, by the curator:** sign-in with Google works after the deploy.
