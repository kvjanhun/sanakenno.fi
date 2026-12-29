import { create } from 'zustand';
import { adminCheckSession, adminLogout } from './api/admin-client.js';
import { setAuthFailureHandler } from './api/auth-failure.js';

export interface AdminState {
  isAuthenticated: boolean;
  username: string | null;
  csrfToken: string | null;
  isLoading: boolean;
  error: string | null;
  checkSession: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAdminStore = create<AdminState>((set, get) => ({
  isAuthenticated: false,
  username: null,
  csrfToken: null,
  isLoading: true,
  error: null,

  checkSession: async () => {
    set({ isLoading: true, error: null });
    try {
      const session = await adminCheckSession();
      if (session) {
        set({
          isAuthenticated: true,
          username: session.username,
          csrfToken: session.csrfToken,
          isLoading: false,
        });
      } else {
        set({
          isAuthenticated: false,
          username: null,
          csrfToken: null,
          isLoading: false,
        });
      }
    } catch {
      set({
        isAuthenticated: false,
        username: null,
        csrfToken: null,
        isLoading: false,
      });
    }
  },

  logout: async () => {
    set({ error: null });
    let status = await adminLogout(get().csrfToken);
    if (status === 403) {
      // Another tab's login replaced the session cookie and made our CSRF token stale.
      const session = await adminCheckSession().catch(() => null);
      if (session) {
        set({ username: session.username, csrfToken: session.csrfToken });
        status = await adminLogout(session.csrfToken);
      }
    }
    if (status !== 200 && status !== 401) {
      set({ error: 'Uloskirjautuminen epäonnistui. Yritä uudelleen.' });
      return;
    }
    set({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: false,
      error: null,
    });
  },
}));

// Never sets isLoading: that would unmount the editor and lose its drafts.
setAuthFailureHandler((status) => {
  if (!useAdminStore.getState().isAuthenticated) return;
  if (status === 401) {
    useAdminStore.setState({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      error: 'Istunto on vanhentunut. Kirjaudu uudelleen.',
    });
    return;
  }
  void adminCheckSession()
    .then((session) => {
      if (!session || !useAdminStore.getState().isAuthenticated) return;
      useAdminStore.setState({ username: session.username, csrfToken: session.csrfToken });
    })
    .catch(() => undefined);
});
