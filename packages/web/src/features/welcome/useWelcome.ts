import { useEffect } from 'react';
import { useUiStore } from '../gameplay/useUiStore.js';
import { shouldWelcome, type WelcomeGame } from './welcome-storage.js';

/** Open the welcome of a game on the first visit, once the game is ready. */
export function useWelcome(game: WelcomeGame, isReady: boolean): void {
  useEffect(() => {
    if (!isReady || !shouldWelcome(game)) return;
    useUiStore.setState({ showWelcome: true, welcomeFromRules: false });
    // The other game shares the store, and must not open with this welcome
    return () => useUiStore.setState({ showWelcome: false, welcomeFromRules: false });
  }, [game, isReady]);
}
