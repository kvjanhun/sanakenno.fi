import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SupporterCheckoutResponseSchema,
  type SupporterCheckoutResponse,
  type SupporterStatusResponse,
} from '@sanakenno/shared';
import { SharedModals } from '../../packages/web/src/features/gameplay/SharedModals.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';
import { useAuthStore } from '../../packages/web/src/features/player-sync/useAuthStore.js';
import {
  useQuickGameOpen,
  useSupporterInfo,
  useSupporterStore,
} from '../../packages/web/src/features/supporter/useSupporterStatus.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

const mockState = vi.hoisted(() => ({
  status: {
    unlocked: false,
    quick_game: true,
    themes_locked: true,
    checkout_available: true,
    supporter_since: null,
  } as SupporterStatusResponse,
  fetchImpl: null as (() => Promise<SupporterStatusResponse>) | null,
  fetchCalls: 0,
  checkoutImpl: null as (() => Promise<SupporterCheckoutResponse>) | null,
  checkoutCalls: 0,
  demoCompleteImpl: null as
    (() => Promise<{ status: 'ok'; unlocked: boolean; supporter_since: string | null }>) | null,
  demoCompleteCalls: [] as string[],
  initCalls: 0,
}));

vi.mock('../../packages/web/src/api/client.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../packages/web/src/api/client.js')>()),
  fetchSupporterStatus: async () => {
    mockState.fetchCalls += 1;
    if (mockState.fetchImpl) return mockState.fetchImpl();
    return mockState.status;
  },
  postSupporterCheckout: async () => {
    mockState.checkoutCalls += 1;
    if (mockState.checkoutImpl) return mockState.checkoutImpl();
    return {
      checkout_url: 'https://staging.sanakenno.fi/?supporter=demo&token=demo-tok-1',
      demo_token: 'demo-tok-1',
    };
  },
  postSupporterDemoComplete: async (_authToken: string, demoToken: string) => {
    mockState.demoCompleteCalls.push(demoToken);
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderModals() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <SharedModals quickGameOpen={true} />
    </QueryClientProvider>,
  );
}

describe('SupporterModal, SupportModal & modal navigation (Spec 133)', () => {
  const initialUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', initialUrl);
    mockState.fetchImpl = null;
    mockState.fetchCalls = 0;
    mockState.checkoutImpl = null;
    mockState.checkoutCalls = 0;
    mockState.demoCompleteImpl = null;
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
    window.history.replaceState({}, '', initialUrl);
  });

  it('opens SupporterModal from Settings locked themes button and completes staging demo unlock', async () => {
    act(() => useUiStore.getState().setShowSettings(true));
    renderModals();

    fireEvent.click(screen.getByTestId('locked-themes-button'));
    expect(screen.getByRole('heading', { name: 'Tue Sanakennoa' })).toBeInTheDocument();
    expect(screen.getByText('Omat väriteemat')).toBeInTheDocument();
    expect(screen.getByText('Lisäsanat')).toBeInTheDocument();
    expect(
      screen.getByText(/eivät vaikuta pelin pisteisiin, tasoon, apuihin, putkeen tai Pikakennon/),
    ).toBeInTheDocument();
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

  it('shows coming-soon notice when checkout is unavailable', async () => {
    mockState.status = {
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: false,
      supporter_since: null,
    };
    act(() => {
      useSupporterStore.getState().applyStatus(mockState.status);
      useUiStore.getState().openSupporter('settings');
    });
    renderModals();

    await waitFor(() => expect(mockState.fetchCalls).toBe(1));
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
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('Avaa yhteydenottosivu');
    expect(link.querySelector('svg')).toHaveClass('shrink-0');
    expect(screen.getByText(/erez\.ac\/contact/)).toBeInTheDocument();
    expect(
      screen
        .getByRole('heading', { name: 'Ota yhteyttä' })
        .closest('.phone-side\\:min-\\[640px\\]\\:grid'),
    ).not.toBeNull();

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

  it('shows offline notice and skips open refresh when navigator is offline', () => {
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    try {
      act(() => useUiStore.getState().openSupporter('settings'));
      renderModals();
      expect(screen.getByTestId('supporter-offline-notice')).toBeInTheDocument();
      expect(screen.queryByTestId('supporter-checkout-button')).toBeNull();
      expect(mockState.fetchCalls).toBe(0);
    } finally {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: originalOnLine });
    }
  });

  it('applies demo-complete unlock even when follow-up status fetch fails and keeps card on unlocked: false', async () => {
    // 1. unlocked: true survives failed GET and preserves quickGame / checkoutAvailable
    mockState.status = {
      unlocked: false,
      quick_game: false,
      themes_locked: true,
      checkout_available: true,
      supporter_since: null,
    };
    act(() => {
      useSupporterStore.getState().applyStatus(mockState.status);
      useUiStore.getState().openSupporter('settings');
    });
    renderModals();
    await waitFor(() => expect(mockState.fetchCalls).toBe(1));

    mockState.fetchImpl = () => Promise.reject(new Error('network down'));
    fireEvent.click(screen.getByTestId('supporter-checkout-button'));
    await waitFor(() => expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() => expect(screen.getByTestId('supporter-active-card')).toBeInTheDocument());
    expect(mockState.fetchCalls).toBe(2);
    expect(useSupporterStore.getState()).toMatchObject({
      unlocked: true,
      quickGame: false,
      themesLocked: false,
      checkoutAvailable: true,
      supporterSince: '2027-01-01 10:00:00',
    });
    expect(usePaletteStore.getState().locked).toBe(false);

    // 2. unlocked: false keeps demo confirm card and shows an error
    cleanup();
    mockState.fetchImpl = null;
    mockState.status = {
      unlocked: false,
      quick_game: true,
      themes_locked: true,
      checkout_available: true,
      supporter_since: null,
    };
    mockState.demoCompleteImpl = async () => ({
      status: 'ok',
      unlocked: false,
      supporter_since: null,
    });
    act(() => {
      useSupporterStore.getState().applyStatus(mockState.status);
      useUiStore.getState().openSupporter('settings');
    });
    renderModals();
    fireEvent.click(screen.getByTestId('supporter-checkout-button'));
    await waitFor(() => expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('supporter-demo-confirm-button'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByTestId('supporter-demo-confirm')).toBeInTheDocument();
    expect(useSupporterStore.getState().unlocked).toBe(false);
  });

  it('guards out-of-order status responses and avoids bumping syncRevision on refresh', async () => {
    const first = deferred<SupporterStatusResponse>();
    const second = deferred<SupporterStatusResponse>();
    let call = 0;
    mockState.fetchImpl = () => (++call === 1 ? first.promise : second.promise);

    let refreshFn!: () => Promise<void>;
    function Probe() {
      refreshFn = useSupporterInfo().refresh;
      return null;
    }
    render(<Probe />);

    const startRevision = useAuthStore.getState().syncRevision;
    let p1!: Promise<void>;
    let p2!: Promise<void>;
    await act(async () => {
      p1 = refreshFn();
      p2 = refreshFn();
      second.resolve({
        unlocked: true,
        quick_game: true,
        themes_locked: false,
        checkout_available: true,
        supporter_since: '2027-01-01 10:00:00',
      });
      await p2;
      first.resolve({
        unlocked: false,
        quick_game: false,
        themes_locked: true,
        checkout_available: false,
        supporter_since: null,
      });
      await p1;
    });

    expect(mockState.fetchCalls).toBe(2);
    expect(useAuthStore.getState().syncRevision).toBe(startRevision);
    expect(useSupporterStore.getState().unlocked).toBe(true);
    expect(useSupporterStore.getState().themesLocked).toBe(false);
    expect(usePaletteStore.getState().locked).toBe(false);
  });

  it('keeps useQuickGameOpen null until first load and ignores stale catch fallbacks', async () => {
    window.localStorage.clear();
    act(() => useSupporterStore.getState().hydrate());
    const initial = deferred<SupporterStatusResponse>();
    mockState.fetchImpl = () => initial.promise;

    function QuickProbe() {
      const open = useQuickGameOpen();
      return <span data-testid="quick-open">{String(open)}</span>;
    }
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <QuickProbe />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId('quick-open')).toHaveTextContent('null');

    // Authoritative update arrives before the initial query rejects
    act(() => {
      useSupporterStore.getState().applyStatus({
        unlocked: true,
        quick_game: true,
        themes_locked: false,
        checkout_available: true,
        supporter_since: '2027-01-01 10:00:00',
      });
      initial.reject(new Error('offline'));
    });
    await waitFor(() => expect(client.isFetching()).toBe(0));

    expect(screen.getByTestId('quick-open')).toHaveTextContent('true');
    expect(useSupporterStore.getState().unlocked).toBe(true);
  });

  it('validates checkout_url scheme and keeps button busy during redirect until bfcache pageshow', async () => {
    expect(
      SupporterCheckoutResponseSchema.safeParse({ checkout_url: 'https://example.com/pay' })
        .success,
    ).toBe(true);
    expect(
      SupporterCheckoutResponseSchema.safeParse({ checkout_url: 'http://localhost:3000/pay' })
        .success,
    ).toBe(true);
    expect(
      SupporterCheckoutResponseSchema.safeParse({ checkout_url: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      SupporterCheckoutResponseSchema.safeParse({ checkout_url: 'data:text/html,hi' }).success,
    ).toBe(false);
    expect(SupporterCheckoutResponseSchema.safeParse({ checkout_url: '/relative' }).success).toBe(
      false,
    );

    const assignSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });

    try {
      act(() => useUiStore.getState().openSupporter('settings'));
      renderModals();

      mockState.checkoutImpl = async () => ({ checkout_url: 'javascript:alert(1)' });
      fireEvent.click(screen.getByTestId('supporter-checkout-button'));
      await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
      expect(assignSpy).not.toHaveBeenCalled();
      expect(screen.getByTestId('supporter-checkout-button')).not.toBeDisabled();

      mockState.checkoutImpl = async () => ({ checkout_url: 'https://checkout.example/session' });
      fireEvent.click(screen.getByTestId('supporter-checkout-button'));
      await waitFor(() =>
        expect(assignSpy).toHaveBeenCalledWith('https://checkout.example/session'),
      );
      expect(screen.getByTestId('supporter-checkout-button')).toBeDisabled();

      act(() => {
        const event = new Event('pageshow') as PageTransitionEvent;
        Object.defineProperty(event, 'persisted', { value: true });
        window.dispatchEvent(event);
      });
      expect(screen.getByTestId('supporter-checkout-button')).not.toBeDisabled();
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
    }
  });

  it('shows checking-payment state once on ?supporter=success return without double fetching', async () => {
    const check = deferred<SupporterStatusResponse>();
    mockState.fetchImpl = () => check.promise;
    window.history.replaceState({}, '', '/?supporter=success');

    renderModals();

    expect(screen.getByTestId('supporter-checking-payment')).toBeInTheDocument();
    expect(screen.getByText('Tarkistetaan maksua...')).toBeInTheDocument();
    expect(
      screen.getByText('Jos maksu valmistui juuri, sen päivittyminen voi kestää hetken.'),
    ).toBeInTheDocument();
    expect(mockState.fetchCalls).toBe(1);

    await act(async () => {
      check.resolve({
        unlocked: true,
        quick_game: true,
        themes_locked: false,
        checkout_available: true,
        supporter_since: '2027-01-01 10:00:00',
      });
      await check.promise;
    });

    await waitFor(() => expect(screen.getByTestId('supporter-active-card')).toBeInTheDocument());
    expect(mockState.fetchCalls).toBe(1);
  });
});
