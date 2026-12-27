/**
 * Error text safe to show in the Finnish dialogs: only an API error's own message (a numeric HTTP
 * status other than 401) passes through. Network failures and auth rejections carry English text.
 */
export function playerErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const { status } = err as Error & { status?: unknown };
  return typeof status === 'number' && status !== 401 ? err.message : fallback;
}
