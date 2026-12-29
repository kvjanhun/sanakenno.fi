# Spec 104: Google Sign-In for the Admin

Status: draft
Branch: spec/104-admin-google-sign-in
Execution: isolated

## 1. Objective

In production the admin opens with the curator's own Google account and nothing else. Password login is switched off there, so a stolen or phished password no longer opens it. Staging offers the same Google sign-in at one fixed address, so it can be tried before a merge. Requested by the curator on 2026-12-29.

## 2. Invariants & Non-Goals

- **Invariants:**
  - Production never accepts a password. If the Google settings are missing, nobody can sign in. It does not fall back to the password.
  - Exactly one Google account is let in, and the server checks it even though Google's own "Personal" setting (§3, step 1) also keeps others out.
  - The game never depends on Google. Missing or wrong settings affect only the admin login.
  - Sessions work as they do now: a random ID in an `HttpOnly`, `SameSite=Strict` cookie, seven days, with CSRF tokens.
  - The repository is public, so the allowed address, client secret and tokens never appear in code, workflow files, logs or error messages.
- **Staging has both logins.** Google accepts only addresses registered in advance, and every PR preview gets its own. So Google sign-in works at the fixed staging address, which shows the PR deployed last, and the password works at every staging address. The password's default value is readable in the public repository (`seed.ts`), as it is today, and it protects only a temporary database with sample puzzles. Google on staging is there for testing, not for protection.
- **Staging has its own Google client**, so code in an unmerged PR never holds the production client secret.
- **Local development keeps the password.**
- **No recovery feature.** The curator can change the allowed account in Secret Manager and redeploy, or send traffic back to the previous Cloud Run revision, which still has password login.
- **Non-goals:** several admins or roles, player accounts, passkeys, Google access beyond sign-in, a new session length, removing the password code or the `admins.password_hash` column.

## 3. Contract & Architecture

- **Which login is offered (`admin-login-config.ts`, a pure function of the environment and the request's host name):**

  | Environment                                       | Google                                                                           | Password |
  | ------------------------------------------------- | -------------------------------------------------------------------------------- | -------- |
  | `NODE_ENV=production`, `APP_ENV` is not `staging` | Always                                                                           | Never    |
  | Staging, local development and tests              | When the Google settings exist and the host name is the one in `BASE_URL` | Always   |

  The settings are `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `ADMIN_GOOGLE_EMAIL` and the existing `BASE_URL`. Production never looks at the host name, so a forged header cannot bring the password back.

- **Hono Routes (`/api/auth`, new file `admin-google.routes.ts`):**
  - `GET /method` returns `{ google: boolean, password: boolean }` for the login page.
  - `GET /google/start` creates a random `state`, `nonce` and PKCE verifier, stores them in a 10-minute `HttpOnly`, `SameSite=Lax` cookie limited to `/api/auth/google`, and redirects to Google with scope `openid email` and `prompt=select_account`. The cookie is needed because the callback can land on another of the three Cloud Run instances. It must be `Lax`, since a `Strict` cookie is not sent on the way back from Google. The request carries no `login_hint`, which would show the admin's address to anyone who opens the link.
  - `GET /google/callback` clears that cookie, compares `state`, exchanges the code at Google's token endpoint (10-second timeout), and checks the ID token: `iss`, `aud`, `exp`, `nonce`, `email_verified`, and `email` equal to `ADMIN_GOOGLE_EMAIL` ignoring case. It then creates the session exactly as password login does, writes `login` with detail `google` to `admin_log`, and redirects to `/#/admin`.
  - Any failure redirects to `/#/admin?login_error=<code>` with `denied`, `cancelled`, `busy` or `failed`, creates no session, and logs only the reason.
  - `start` and `callback` share a limiter of 20 requests per IP in 15 minutes.
  - `POST /login` and `POST /change-password` answer `404` where the password is not offered, and the Google routes where Google is not.
  - The redirect address is always built from `BASE_URL`, never from request headers.
- **No new dependency.** The ID token comes straight from Google over HTTPS in exchange for the client secret, and [Google's guide](https://developers.google.com/identity/openid-connect/openid-connect) says it can then be trusted without checking the signature. The claims are still checked, with a Zod schema.
- **Address instead of Google's account ID:** Google recommends `sub`, because an address can change owner on some domains. The address is easier to set and read, and this is safe for a `@gmail.com` account. If the admin account is on another domain, use `sub` instead.
- **Kysely Queries (`admin-auth.queries.ts`):** `getPrimaryAdmin` returns the oldest `admins` row, which the session and log belong to. Without one, sign-in fails with `failed`.
- **Database:** migration `0016-end-admin-sessions` deletes all rows in `sessions` once, so no session opened with the password survives the change. Player sessions are in another table and are not touched.
- **Admin UI (`@sanakenno/admin`):** `LoginPage` asks which logins are offered and shows the button "Kirjaudu Googlella", the current form, or both with the button first. The button is a plain link to `/api/auth/google/start`. If the list of logins cannot be fetched, the page shows an error and "Yritä uudelleen". The error code is read once and removed from the address bar:

  | Code        | Text                                             |
  | ----------- | ------------------------------------------------ |
  | `denied`    | Tällä Google-tilillä ei ole pääsyä ylläpitoon.   |
  | `cancelled` | Kirjautuminen peruttiin.                         |
  | `busy`      | Liian monta yritystä, odota hetki.               |
  | `failed`    | Google-kirjautuminen epäonnistui. Yritä uudelleen. |

- **Deployment (`ci-web.yml`):**
  - Production adds its three secrets (step 3) to `--update-secrets`.
  - Staging adds `BASE_URL=https://sanakenno-staging-fnb6t4fafa-lz.a.run.app` to `--set-env-vars` and its three secrets with `--set-secrets`.
  - No fixed tag is needed. The preview deploy has no `--no-traffic`, so the service's own address already serves the newest revision. The PR's own `pr-<N>` address keeps working beside it.
  - The sticky PR comment links that address for Google sign-in, in place of `staging.sanakenno.fi`, which depends on DNS. If that name is taken into use later, change `BASE_URL` and register the new address.
- **Docs:** `PROJECT_MAP.md` (admin login, endpoints, production and staging settings, `LoginPage`).
- **Version History:** `Skip (internal / admin / infra / refactor / test / chore)`

### Manual / External Steps (before the PR is opened)

A deploy fails if one of its secrets is missing, and the version already running then stays up. The PR's first preview needs the staging secrets, so do all the steps at once.

1. **Set up sign-in.** Signed in with the Google account that will be the admin, open [Google Auth Platform](https://console.cloud.google.com/auth/overview) in the Sanakenno project and choose "Get started". Name the app "Sanakenno Admin" and choose the audience **Personal**, which lets in only the account that created the app.
   - Personal is a permanent choice for the project. If the project already has another audience, it cannot be switched. Then either create the client in a new project, or keep **External**. With External, any Google account reaches the callback and the server turns it away.
2. **Create two clients** under Clients, both of type "Web application", each with its own authorized redirect URI:

   | Client             | Authorized redirect URI                                                              |
   | ------------------ | ------------------------------------------------------------------------------------ |
   | Sanakenno          | `https://sanakenno.fi/api/auth/google/callback`                                      |
   | Sanakenno staging  | `https://sanakenno-staging-fnb6t4fafa-lz.a.run.app/api/auth/google/callback`         |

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

**Before the merge:** sign in with Google at `https://sanakenno-staging-fnb6t4fafa-lz.a.run.app/#/admin`. If another PR was deployed after this one, that address shows the other PR. Re-run this PR's preview job to bring it back.

**After the merge has deployed:** sign in at `https://sanakenno.fi/#/admin`. If it fails, list the revisions and send traffic back to the previous one. After a fix, run the second command with `--to-latest`, or later deploys get no traffic.

```sh
gcloud run revisions list --service sanakenno --region europe-north1
gcloud run services update-traffic sanakenno --region europe-north1 --to-revisions=<previous>=100
```

Google deletes a client that has not been used for six months, and emails 30 days before.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [ ] **Unit / Domain:** production without Google settings, or with an unknown `APP_ENV`, resolves to Google and never to the password. Staging offers the password at every address, and Google only at the `BASE_URL` host and only with all settings present. In production no host name changes the answer.
- [ ] **Integration (`tests/integration/admin-google.test.ts`, real app and database, with only Google's token endpoint replaced):**
  - The allowed account gets a session that opens an admin endpoint, and an `admin_log` row.
  - No session is created for: another address, an unverified address, a wrong or missing `state`, a wrong `nonce`, `aud` or `iss`, an expired token, a cancelled sign-in, a token endpoint error or timeout, and missing settings.
  - The token request carries the PKCE verifier that matches the challenge sent by `start`.
  - In production mode `POST /login` with the right password, and `POST /change-password`, answer `404` and create no session.
  - The redirect address ignores `Host` and `X-Forwarded-Host`.
  - Neither the logs nor the redirect contain the address, the code or a token.
- [ ] **Integration (migration):** `0016` empties `sessions` once and leaves `player_sessions` alone.
- [ ] **UI Interaction:** `LoginPage` shows the button, the form or both as offered, and shows an error code once.
- [ ] The existing password tests still pass.

### Visual & Mechanical Gate

- [ ] **Visual Inspection:** the login page with the button, with the form, with both, and with an error, at 390px and 1280px in light and dark.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
- [ ] **Staging:** the password works on the PR preview, and the curator's Google sign-in works at the fixed address.
- [ ] **Production, by the curator:** sign-in with Google works after the deploy.
