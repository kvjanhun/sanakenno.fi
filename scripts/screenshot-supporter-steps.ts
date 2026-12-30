import type { TargetEvalStep } from './screenshot-targets.js';

export const isSupporterAction = (action: string): boolean =>
  action.startsWith('view-bonus-words') || action.startsWith('view-quick');

/** Steps for the supporter features. The modules come from the dev server that runs the page. */
export function supporterSteps(action: string): TargetEvalStep[] {
  if (action.startsWith('view-bonus-words')) {
    // The seed has no bonus words, so put found ones straight into the store
    return [
      {
        expression: `(async () => {
          const { useBonusWordsStore } = await import('/src/features/bonus-words/useBonusWordsStore.ts');
          const { useGameStore } = await import('/src/features/gameplay/useGameStore.ts');
          const slot = useGameStore.getState().puzzle.puzzle_number;
          useBonusWordsStore.setState({ puzzle: { game: 'sanakenno', number: slot }, found: ['rilli', 'dodo', 'giga'] });
        })()`,
        awaitPromise: true,
        delayAfterMs: 300,
      },
    ];
  }

  const play = `
    document.querySelector('[data-testid="quick-start"] button').click();
    await waitFor('[role="timer"]');
    const { useQuickGameStore } = await import('/src/features/quick-game/useQuickGameStore.ts');
    for (const word of useQuickGameStore.getState().game.words.filter((w, i) => i % 3 === 0).slice(0, 9)) {
      useQuickGameStore.setState({ typed: word });
      useQuickGameStore.getState().submit();
    }`;
  const open = (label: string) => `document.querySelector('[aria-label="${label}"]').click();`;
  const finish = `useQuickGameStore.getState().finish();`;
  return [
    {
      expression: `(async () => {
        const waitFor = async (selector) => {
          for (let i = 0; i < 40 && !document.querySelector(selector); i++) {
            await new Promise((r) => setTimeout(r, 100));
          }
        };
        (await import('/src/features/quick-game/quick-game-route.ts')).openPath('/pikakenno');
        await waitFor('[data-testid="quick-start"]');
        ${/start/.test(action) ? '' : play}
        ${/result|archive|stats/.test(action) ? finish : ''}
        ${action.includes('archive') ? open('Arkisto') : action.includes('stats') ? open('Tilastot') : ''}
      })()`,
      awaitPromise: true,
      delayAfterMs: 400,
    },
  ];
}
