import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupporterCheckoutResponse, SupporterStatusResponse } from '@sanakenno/shared';
import { SharedModals } from '../../packages/web/src/features/gameplay/SharedModals.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import { SupporterModal } from '../../packages/web/src/features/supporter/SupporterModal.js';
import { useSupporterStore } from '../../packages/web/src/features/supporter/useSupporterStatus.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

const mockState = vi.hoisted(() => ({
  status: {
    unlocked: false,
    quick_game: true,
    themes_locked: true,
    checkout_available: true,
    supporter_since: null,
  } as SupporterStatusResponse,
  checkoutImpl: null as (() => Promise<SupporterCheckoutResponse>) | null,
  demoCompleteImpl: null as
    (() => Promise<{ status: 'ok'; unlocked: boolean; supporter_since: string | null }>) | null,
}));

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => mockState.status,
  postSupporterCheckout: async () => {
    if (mockState.checkoutImpl) return mockState.checkoutImpl();
    return {
      checkout_url: 'https://staging.sanakenno.fi/?supporter=demo&token=demo-tok-1',
      demo_token: 'demo-tok-1',
    };
  },
  postSupporterDemoComplete: async () => {
    if (mockState.demoCompleteImpl) return mockState.demoCompleteImpl();
    mockState.status = {
      unlocked: true,
      quick_game: true,
      themes_locked: false,
      checkout_available: true,
      supporter_since: '2027-01-01 10:00:00',
    };
    return { status: 'ok' as const, unlocked: true, supporter_since: '2027-01-01 10:00:00' };
  },
}));

function renderModals() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <SharedModals quickGameOpen={true} />
    </QueryClientProvider>,
  );
}

describe('Round 3: modal navigation, return-URL detours, and error hygiene', () => {
  const initialUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', initialUrl);
    mockState.checkoutImpl = null;
    mockState.demoCompleteImpl = null;
    mockState.status = {
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: true,
      supporter_since: null,
    };
    act(() => {
      useUiStore.getState().resetUi();
      usePaletteStore.getState().hydrate();
      useSupporterStore.getState().applyStatus(mockState.status);
    });
    vi.spyOn(useAuthStore.getState(), 'ensurePlayerInitialized').mockResolvedValue(
      'player-session-token',
    );
    vi.spyOn(useAuthStore.getState(), 'refreshSessionCount').mockResolvedValue(undefined);
    vi.spyOn(useAuthStore.getState(), 'flushPendingSync').mockResolvedValue(undefined);
    vi.spyOn(useAuthStore.getState(), 'requestTransferTicket').mockResolvedValue({
      ticket: 't',
      code: '123-456',
      expires_at: new Date(Date.now() + 900_000).toISOString(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState({}, '', initialUrl);
  });

  it('preserves full back-navigation chain across Settings -> Supporter -> Support -> Sync and back', () => {
    act(() => useUiStore.getState().setShowSettings(true));
    renderModals();

    fireEvent.click(screen.getByTestId('open-supporter-button'));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin asetuksiin' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    expect(screen.getByRole('heading', { name: 'Ota yhteyttä' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Avaa synkronointi/i }));
    expect(screen.getByRole('heading', { name: 'Tallennus ja synkronointi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin yhteydenottoon' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin yhteydenottoon' }));
    expect(screen.getByRole('heading', { name: 'Ota yhteyttä' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin asetuksiin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin asetuksiin' }));
    expect(screen.getByRole('heading', { name: 'Asetukset' })).toBeInTheDocument();
  });

  it('returns from SyncModal to SupporterModal while preserving supporterReturnTo and clears chain on full close', () => {
    act(() => useUiStore.getState().setShowSettings(true));
    renderModals();

    fireEvent.click(screen.getByTestId('open-supporter-button'));
    fireEvent.click(screen.getByRole('button', { name: /Synkronoi laite/i }));
    expect(screen.getByRole('heading', { name: 'Tallennus ja synkronointi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Takaisin asetuksiin' })).toBeInTheDocument();

    // Detour again and close completely -> return chain must be cleared
    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    fireEvent.click(screen.getByRole('button', { name: /Avaa synkronointi/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sulje' }));
    expect(useUiStore.getState().supporterReturnTo).toBeNull();
    expect(useUiStore.getState().supportReturnTo).toBeNull();
    expect(useUiStore.getState().syncReturnTo).toBeNull();

    // Direct fresh open from Settings clears any stale return state
    act(() => {
      useUiStore.setState({
        supporterReturnTo: 'settings',
        supportReturnTo: 'supporter',
        showSettings: true,
      });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hallitse synkronointia' }));
    expect(useUiStore.getState().supporterReturnTo).toBeNull();
    expect(useUiStore.getState().supportReturnTo).toBeNull();
    expect(useUiStore.getState().syncReturnTo).toBe('settings');
    expect(screen.getByRole('button', { name: 'Takaisin asetuksiin' })).toBeInTheDocument();
  });

  it('preserves history.state, trims blank/valid ?supporter=demo tokens, and shows missing-token notice', () => {
    const existingState = { from: 'game-view', idx: 3 };
    window.history.replaceState(existingState, '', '/?supporter=demo&token=%20%20%20&keep=1#top');

    const { unmount } = renderModals();
    expect(window.location.search).toBe('?keep=1');
    expect(window.location.hash).toBe('#top');
    expect(window.history.state).toEqual(existingState);
    expect(screen.getByTestId('supporter-demo-missing-notice')).toHaveTextContent(
      'Vahvistuslinkistä puuttuu tunniste. Aloita maksu uudelleen.',
    );

    // Notice survives Support detour until full close
    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByTestId('supporter-demo-missing-notice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sulje' }));
    unmount();

    // Missing token param altogether behaves identically
    window.history.replaceState(existingState, '', '/?supporter=demo');
    renderModals();
    expect(window.location.search).toBe('');
    expect(window.history.state).toEqual(existingState);
    expect(screen.getByTestId('supporter-demo-missing-notice')).toBeInTheDocument();
  });

  it('preserves pendingDemoToken across Support and Sync detours, and clears it on cancel', () => {
    window.history.replaceState({ kept: true }, '', '/?supporter=demo&token=%20demo-url-tok%20');
    renderModals();

    expect(window.history.state).toEqual({ kept: true });
    expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Takaisin asetuksiin' })).toBeNull();

    // Detour through Support -> Back keeps demo confirm card
    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument();

    // Detour through Sync -> Back keeps demo confirm card
    fireEvent.click(screen.getByRole('button', { name: /Synkronoi laite/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument();

    // Cancel clears pendingDemoToken so subsequent Support detour does not resurrect it
    fireEvent.click(screen.getByRole('button', { name: 'Peruuta' }));
    expect(screen.queryByTestId('supporter-demo-confirm')).toBeNull();
    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.queryByTestId('supporter-demo-confirm')).toBeNull();
  });

  it('clears stale errors on demo cancel, initialDemoToken change, and offline transitions', async () => {
    mockState.demoCompleteImpl = async () => {
      throw new Error('Aktivointivirhe');
    };
    const { rerender } = render(
      <SupporterModal show onClose={vi.fn()} initialDemoToken="tok-a" returnPath="/" />,
    );

    // 1. Error cleared on Peruuta
    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Tukijaetujen aktivointi epäonnistui.'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Peruuta' }));
    expect(screen.queryByRole('alert')).toBeNull();

    // 2. Error cleared when initialDemoToken changes
    rerender(<SupporterModal show onClose={vi.fn()} initialDemoToken="tok-b" returnPath="/" />);
    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Tukijaetujen aktivointi epäonnistui.'),
    );
    rerender(<SupporterModal show onClose={vi.fn()} initialDemoToken="tok-c" returnPath="/" />);
    expect(screen.queryByRole('alert')).toBeNull();

    // 3. Error hidden and cleared when going offline, stays cleared on reconnect
    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Tukijaetujen aktivointi epäonnistui.'),
    );
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('supporter-offline-notice')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByTestId('supporter-offline-notice')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
