type AuthFailureHandler = (status: 401 | 403) => void;

let handler: AuthFailureHandler | null = null;

export function setAuthFailureHandler(fn: AuthFailureHandler): void {
  handler = fn;
}

export function reportAuthFailure(status: number): void {
  if (status === 401 || status === 403) handler?.(status);
}
