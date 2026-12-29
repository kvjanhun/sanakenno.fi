import { useEffect, useState } from 'react';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CARD_STYLE,
  AdminAlert,
  adminButtonClass,
  adminButtonStyle,
} from './AdminPrimitives.js';
import { clearLoginError, readLoginError } from './login-error.js';
import { useAdminStore } from './useAdminStore.js';

export function LoginPage(): React.JSX.Element {
  const [loginError] = useState(readLoginError);
  const sessionError = useAdminStore((s) => s.error);
  const error = loginError ?? sessionError;

  useEffect(clearLoginError, []);

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 select-text"
      style={{ backgroundColor: 'var(--color-bg-primary)', color: 'var(--color-text-primary)' }}
    >
      <div
        className={`w-full max-w-sm space-y-5 shadow-xl ${ADMIN_CARD_CLASS}`}
        style={ADMIN_CARD_STYLE}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold tracking-tight">Sanakenno Admin</h1>
            <a
              href="#/"
              className={`${adminButtonClass('sm')} no-underline`}
              style={adminButtonStyle('secondary', 'primary')}
            >
              Peliin
            </a>
          </div>
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            Kirjaudu sisään hallintapaneeliin
          </p>
        </div>

        {error && <AdminAlert variant="error">{error}</AdminAlert>}

        <a
          href="/api/auth/google/start"
          className={`block w-full py-2.5 text-sm text-center no-underline ${adminButtonClass('md')}`}
          style={adminButtonStyle('primary')}
        >
          Kirjaudu Googlella
        </a>
      </div>
    </div>
  );
}
