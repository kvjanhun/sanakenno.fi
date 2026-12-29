import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminLayout, useAdminStore } from '@sanakenno/admin';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderLayout() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AdminLayout />
    </QueryClientProvider>,
  );
}

describe('Admin session failures in AdminLayout', () => {
  beforeEach(() => {
    useAdminStore.setState({
      isAuthenticated: false,
      username: null,
      csrfToken: null,
      isLoading: true,
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps both login fields and shows the error after a wrong password', async () => {
    let answerLogin: (res: Response) => void = () => undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input) === '/api/auth/login') {
        return new Promise<Response>((resolve) => {
          answerLogin = resolve;
        });
      }
      return Promise.resolve(json({ error: 'Unauthorized' }, 401));
    });
    renderLayout();

    const username = await screen.findByLabelText('Käyttäjätunnus');
    const password = screen.getByLabelText('Salasana');
    fireEvent.change(username, { target: { value: 'admin' } });
    fireEvent.change(password, { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirjaudu' }));

    expect(await screen.findByRole('button', { name: 'Kirjaudutaan...' })).toHaveProperty(
      'disabled',
      true,
    );

    answerLogin(json({ error: 'Virheellinen tunnus' }, 401));

    expect(await screen.findByText('Virheellinen tunnus')).toBeTruthy();
    expect(screen.getByLabelText('Käyttäjätunnus')).toHaveProperty('value', 'admin');
    expect(screen.getByLabelText('Salasana')).toHaveProperty('value', 'wrong-password');
    expect(screen.getByRole('button', { name: 'Kirjaudu' })).toHaveProperty('disabled', false);
  });

  it('shows a failed logout to the still signed-in admin', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/auth/session') {
        return Promise.resolve(json({ username: 'admin', csrfToken: 'token' }));
      }
      if (url === '/api/auth/logout') return Promise.reject(new TypeError('Network error'));
      return Promise.resolve(json({ error: 'Server error' }, 500));
    });
    renderLayout();

    fireEvent.click(await screen.findByRole('button', { name: 'Kirjaudu ulos' }));

    expect(await screen.findByText('Uloskirjautuminen epäonnistui. Yritä uudelleen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kirjaudu ulos' })).toBeTruthy();
  });
});
