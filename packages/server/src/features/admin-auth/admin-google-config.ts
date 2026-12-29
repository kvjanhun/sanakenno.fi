export interface AdminGoogleConfig {
  clientId: string;
  clientSecret: string;
  adminEmail: string;
  /** The one origin where sign-in works, since Google only accepts registered addresses. */
  origin: string;
}

export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

/** Read the sign-in settings, or return null when any of them is missing or invalid. */
export function readAdminGoogleConfig(
  env: NodeJS.ProcessEnv = process.env,
): AdminGoogleConfig | null {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const adminEmail = env.ADMIN_GOOGLE_EMAIL?.trim().toLowerCase();
  const baseUrl = env.BASE_URL?.trim();
  if (!clientId || !clientSecret || !adminEmail || !baseUrl || !URL.canParse(baseUrl)) return null;

  return { clientId, clientSecret, adminEmail, origin: new URL(baseUrl).origin };
}
