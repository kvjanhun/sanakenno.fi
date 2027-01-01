import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupporterStatusResponse } from '@sanakenno/shared';
import { SharedModals } from '../../packages/web/src/features/gameplay/SharedModals.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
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
  checkoutCalls: 0,
  demoCompleteCalls: [] as string[],
  initCalls: 0,
}));

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => mockState.status,
  postSupporterCheckout: async () => {
    mockState.checkoutCalls += 1;
    return {
      checkout_url: 'https://staging.sanakenno.fi/?supporter=demo&token=demo-tok-1',
      demo_token: 'demo-tok-1',
    };
  },
  postSupporterDemoComplete: async (_authToken: string, demoToken: string) => {
    mockState.demoCompleteCalls.push(demoToken);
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

describe('SupporterModal, SupportModal & modal navigation (Spec 133)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockState.checkoutCalls = 0;
    mockState.demoCompleteCalls = [];
    mockState.initCalls = 0;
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
    vi.spyOn(useAuthStore.getState(), 'ensurePlayerInitialized').mockImplementation(async () => {
      mockState.initCalls += 1;
      return 'player-session-token';
    });
    vi.spyOn(useAuthStore.getState(), 'refreshSessionCount').mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens SupporterModal from Settings locked themes button and completes staging demo unlock', async () => {
    act(() => useUiStore.getState().setShowSettings(true));
    renderModals();

    fireEvent.click(screen.getByTestId('locked-themes-button'));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
    expect(screen.getByText('Omat väriteemat')).toBeInTheDocument();
    expect(screen.getByText('Lisäsanat')).toBeInTheDocument();
    expect(screen.getByText('Pikakennon arkisto')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('supporter-checkout-button'));
    await waitFor(() => expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument());
    expect(mockState.initCalls).toBe(1);
    expect(mockState.checkoutCalls).toBe(1);

    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() => expect(screen.getByTestId('supporter-active-card')).toBeInTheDocument());
    expect(mockState.demoCompleteCalls).toEqual(['demo-tok-1']);
    expect(useSupporterStore.getState().unlocked).toBe(true);
    expect(usePaletteStore.getState().locked).toBe(false);
  });

  it('shows coming-soon notice when checkout is unavailable', () => {
    act(() => {
      useSupporterStore.getState().applyStatus({
        unlocked: false,
        quick_game: true,
        themes_locked: true,
        checkout_available: false,
        supporter_since: null,
      });
      useUiStore.getState().openSupporter('settings');
    });
    renderModals();

    expect(screen.getByTestId('supporter-coming-soon')).toBeInTheDocument();
    expect(screen.queryByTestId('supporter-checkout-button')).toBeNull();
  });

  it('opens SupportModal from Settings and SupporterModal with link to https://erez.ac/contact', () => {
    act(() => useUiStore.getState().setShowSettings(true));
    renderModals();

    fireEvent.click(screen.getByTestId('open-support-button'));
    const link = screen.getByTestId('support-contact-link');
    expect(link).toHaveAttribute('href', 'https://erez.ac/contact');
    expect(link).toHaveAttribute('target', '_blank');

    // Back returns to Settings, then navigate Settings -> Supporter -> Support -> back to Supporter
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin asetuksiin' }));
    fireEvent.click(screen.getByTestId('open-supporter-button'));
    fireEvent.click(screen.getByTestId('supporter-open-support-button'));
    expect(screen.getByTestId('support-contact-link')).toHaveAttribute(
      'href',
      'https://erez.ac/contact',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Takaisin tukijaetuihin' }));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
  });

  it('shows offline notice when navigator is offline', () => {
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    try {
      act(() => useUiStore.getState().openSupporter('settings'));
      renderModals();
      expect(screen.getByTestId('supporter-offline-notice')).toBeInTheDocument();
      expect(screen.queryByTestId('supporter-checkout-button')).toBeNull();
    } finally {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: originalOnLine });
    }
  });
});
