/** Return the lower-case host name of a `Host` or `X-Forwarded-Host` header, without its port. */
export function extractRequestHost(rawHeader: string | undefined): string {
  if (!rawHeader) return '';
  const firstHost = rawHeader.split(',')[0]?.trim().toLowerCase() ?? '';
  return firstHost.replace(/:\d+$/, '');
}
