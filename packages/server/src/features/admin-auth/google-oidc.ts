import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { GOOGLE_CALLBACK_PATH, type AdminGoogleConfig } from './admin-google-config.js';

const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const TOKEN_TIMEOUT_MS = 10_000;

const FlowSchema = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(1),
});

const TokenResponseSchema = z.object({ id_token: z.string() });

const IdTokenClaimsSchema = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  email: z.string(),
  email_verified: z.boolean(),
});

/** The secrets of one sign-in attempt, kept in a cookie between leaving for Google and returning. */
export type GoogleFlow = z.infer<typeof FlowSchema>;

export type GoogleSignInResult =
  { outcome: 'allowed' } | { outcome: 'denied' | 'failed'; reason: string };

export function createGoogleFlow(): GoogleFlow {
  const random = () => randomBytes(32).toString('base64url');
  return { state: random(), nonce: random(), verifier: random() };
}

export function serializeGoogleFlow(flow: GoogleFlow): string {
  return [flow.state, flow.nonce, flow.verifier].join('.');
}

export function parseGoogleFlow(raw: string | undefined): GoogleFlow | null {
  const [state, nonce, verifier] = raw?.split('.') ?? [];
  return FlowSchema.safeParse({ state, nonce, verifier }).data ?? null;
}

/** Sends no `login_hint`: anyone can open the start link and would see the admin's address. */
export function buildAuthorizationUrl(config: AdminGoogleConfig, flow: GoogleFlow): string {
  const url = new URL(AUTHORIZATION_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: `${config.origin}${GOOGLE_CALLBACK_PATH}`,
    response_type: 'code',
    scope: 'openid email',
    prompt: 'select_account',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return url.toString();
}

/**
 * Read the claims without checking the signature, which is safe only for a token that came
 * straight from Google's token endpoint over HTTPS.
 */
function readIdTokenClaims(idToken: string) {
  const payload = Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8');
  return IdTokenClaimsSchema.parse(JSON.parse(payload));
}

/** Exchange the code and decide whether it belongs to the admin. The reasons are safe to log. */
export async function verifyGoogleSignIn(
  config: AdminGoogleConfig,
  flow: GoogleFlow,
  code: string,
): Promise<GoogleSignInResult> {
  let claims: z.infer<typeof IdTokenClaimsSchema>;
  try {
    const res = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: flow.verifier,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: `${config.origin}${GOOGLE_CALLBACK_PATH}`,
      }),
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    });
    if (!res.ok) return { outcome: 'failed', reason: `token endpoint answered ${res.status}` };
    claims = readIdTokenClaims(TokenResponseSchema.parse(await res.json()).id_token);
  } catch {
    // The error itself could quote the token, so it is not passed on.
    return { outcome: 'failed', reason: 'no usable token from Google' };
  }

  if (claims.aud !== config.clientId) return { outcome: 'failed', reason: 'wrong audience' };
  if (claims.exp * 1000 <= Date.now()) return { outcome: 'failed', reason: 'expired token' };
  if (claims.nonce !== flow.nonce) return { outcome: 'failed', reason: 'wrong nonce' };
  if (!claims.email_verified) return { outcome: 'denied', reason: 'unverified address' };
  if (claims.email.toLowerCase() !== config.adminEmail) {
    return { outcome: 'denied', reason: 'not the admin account' };
  }
  return { outcome: 'allowed' };
}
