import { useEffect, useRef, useState } from 'react';
import { SupporterCheckoutResponseSchema } from '@sanakenno/shared';
import { postSupporterCheckout, postSupporterDemoComplete } from '../../api/client.js';
import { playerErrorMessage } from '../player-sync/player-error-message.js';
import { useAuthStore } from '../player-sync/useAuthStore.js';
import { useSupporterStore } from './useSupporterStatus.js';

export interface UseSupporterCheckoutOptions {
  show: boolean;
  returnPath: '/' | '/pikakenno';
  initialDemoToken: string | null;
  checkingPayment: boolean;
  refresh: () => Promise<void>;
  onClearDemoState?: () => void;
}

/**
 * Manages supporter checkout state, online/bfcache transitions, refresh-on-open,
 * checkout URL validation, error hygiene, and staging demo confirmation without reverting unlocks.
 */
export function useSupporterCheckout({
  show,
  returnPath,
  initialDemoToken,
  checkingPayment,
  refresh,
  onClearDemoState,
}: UseSupporterCheckoutOptions) {
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [demoToken, setDemoToken] = useState<string | null>(initialDemoToken);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasRefreshedForOpenRef = useRef(false);

  useEffect(() => {
    setDemoToken(initialDemoToken);
    setError(null);
  }, [initialDemoToken]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setError(null);
    };
    const online = navigator.onLine;
    setIsOnline(online);
    if (!online) setError(null);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsBusy(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    if (!show) {
      hasRefreshedForOpenRef.current = false;
      setIsBusy(false);
      setError(null);
      return;
    }
    if (checkingPayment) {
      // The ?supporter=success return handler already triggered this open's refresh.
      hasRefreshedForOpenRef.current = true;
      return;
    }
    if (hasRefreshedForOpenRef.current || !isOnline) return;
    hasRefreshedForOpenRef.current = true;
    void refresh();
  }, [show, checkingPayment, isOnline, refresh]);

  const handleCancelDemo = () => {
    setError(null);
    setDemoToken(null);
    onClearDemoState?.();
  };

  const handleStartCheckout = async () => {
    setError(null);
    onClearDemoState?.();
    setIsBusy(true);
    let redirecting = false;
    try {
      const token = await useAuthStore.getState().ensurePlayerInitialized();
      if (!token) {
        setError('Yhteys palvelimeen epäonnistui. Yritä hetken kuluttua uudelleen.');
        return;
      }
      const res = await postSupporterCheckout(token, { return_path: returnPath });
      const parsed = SupporterCheckoutResponseSchema.safeParse(res);
      if (!parsed.success) {
        setError('Maksusivun osoite on virheellinen. Yritä hetken kuluttua uudelleen.');
        return;
      }
      if (parsed.data.demo_token) {
        setDemoToken(parsed.data.demo_token);
        return;
      }
      window.location.assign(parsed.data.checkout_url);
      redirecting = true;
    } catch (err) {
      redirecting = false;
      setError(playerErrorMessage(err, 'Maksun aloittaminen epäonnistui.'));
    } finally {
      if (!redirecting) setIsBusy(false);
    }
  };

  const handleConfirmDemo = async () => {
    if (!demoToken) return;
    setError(null);
    setIsBusy(true);
    try {
      const token = await useAuthStore.getState().ensurePlayerInitialized();
      if (!token) {
        setError('Yhteys palvelimeen epäonnistui. Yritä hetken kuluttua uudelleen.');
        return;
      }
      const res = await postSupporterDemoComplete(token, demoToken);
      if (res.unlocked === true) {
        const current = useSupporterStore.getState();
        current.applyStatus({
          unlocked: true,
          quick_game: current.quickGame,
          themes_locked: false,
          checkout_available: current.checkoutAvailable,
          supporter_since: res.supporter_since ?? current.supporterSince,
        });
        setDemoToken(null);
        onClearDemoState?.();
        void refresh();
        return;
      }
      setError('Tukijaetujen aktivointi epäonnistui.');
    } catch (err) {
      setError(playerErrorMessage(err, 'Tukijaetujen aktivointi epäonnistui.'));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    isOnline,
    demoToken,
    isBusy,
    error,
    handleCancelDemo,
    handleStartCheckout,
    handleConfirmDemo,
  };
}
