import type { TargetEvalStep } from './screenshot-targets.js';

export const isSupporterAction = (action: string): boolean =>
  action.startsWith('view-bonus-words') ||
  action.startsWith('view-quick') ||
  action.startsWith('view-settings-locked') ||
  action.startsWith('view-supporter') ||
  action.startsWith('view-support');

/** Steps for the supporter features. The modules come from the dev server that runs the page. */
export function supporterSteps(action: string): TargetEvalStep[] {
  if (action.startsWith('view-settings-locked')) {
    return [
      {
        expression: `(async () => {
          const { usePaletteStore } = await import('/src/features/theme/usePaletteStore.ts');
          const { useSupporterStore } = await import('/src/features/supporter/useSupporterStatus.ts');
          const { useUiStore } = await import('/src/features/gameplay/useUiStore.ts');
          useSupporterStore.setState({ unlocked: false, themesLocked: true, checkoutAvailable: true, supporterSince: null });
          usePaletteStore.getState().setLocked(true);
          useUiStore.getState().setShowSettings(true);
        })()`,
        awaitPromise: true,
        delayAfterMs: 300,
      },
    ];
  }

  if (action.startsWith('view-supporter')) {
    const unlocked = action.includes('unlocked');
    return [
      {
        expression: `(async () => {
          const { usePaletteStore } = await import('/src/features/theme/usePaletteStore.ts');
          const { useSupporterStore } = await import('/src/features/supporter/useSupporterStatus.ts');
          const { useUiStore } = await import('/src/features/gameplay/useUiStore.ts');
          useSupporterStore.setState({
            unlocked: ${unlocked},
            themesLocked: ${!unlocked},
            checkoutAvailable: true,
            supporterSince: ${unlocked ? "'2027-01-01 10:00:00'" : 'null'},
          });
          usePaletteStore.getState().setLocked(${!unlocked});
          useUiStore.getState().openSupporter('settings');
        })()`,
        awaitPromise: true,
        delayAfterMs: 300,
      },
    ];
  }

  if (action.startsWith('view-support')) {
    return [
      {
        expression: `(async () => {
          const { useUiStore } = await import('/src/features/gameplay/useUiStore.ts');
          useUiStore.getState().openSupport('settings');
        })()`,
        awaitPromise: true,
        delayAfterMs: 300,
      },
    ];
  }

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

  if (action.startsWith('view-quick-tip')) {
    return [{ expression: 'undefined', awaitPromise: false, delayAfterMs: 1_800 }];
  }

  const play = `
    document.querySelector('[data-testid="quick-start"] button').click();
    await waitFor('[role="timer"]');
    const { useQuickGameStore } = await import('/src/features/quick-game/useQuickGameStore.ts');
    for (const word of useQuickGameStore.getState().game.words.filter((w, i) => i % 3 === 0).slice(0, 9)) {
      useQuickGameStore.setState({ typed: word });
      useQuickGameStore.getState().submit();
    }
    // The seed has no extra words, so words that were not found stand in for them
    const { useBonusWordsStore } = await import('/src/features/bonus-words/useBonusWordsStore.ts');
    for (let i = 0; i < 40 && !useBonusWordsStore.getState().puzzle; i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    useBonusWordsStore.setState({
      found: useQuickGameStore.getState().game.words.filter((w, i) => i % 3 === 1).slice(0, 3),
    });`;
  const announce = `
    const { achievementUnlocked } = await import('/src/features/gameplay/announcements.ts');
    const { useUiStore } = await import('/src/features/gameplay/useUiStore.ts');
    const { QUICK_EXTRA_WORDS_ACHIEVEMENT: achievement } = await import('/@fs/' + '${process.cwd()}/packages/shared/src/achievements.ts');
    useUiStore.getState().enqueueAnnouncement(achievementUnlocked(achievement, achievement.tiers[0]));
    useQuickGameStore.setState({ typed: 'kakku' });`;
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
        ${/result|archive|stats|unlock|revealed|ask/.test(action) ? finish : ''}
        ${action.includes('revealed') ? 'useQuickGameStore.getState().reveal();' : ''}
        ${action.includes('ask') ? `await waitFor('[data-testid="quick-reveal"]'); document.querySelector('[data-testid="quick-reveal"]').click();` : ''}
        ${action.includes('glow') ? 'useQuickGameStore.setState({ typed: "" }); useQuickGameStore.getState().tick(2000); { const { game, found } = useQuickGameStore.getState(); const { quickGameTotalMs } = await import("/@fs/" + "' + process.cwd() + '/packages/shared/src/quick-game.ts"); useQuickGameStore.setState({ elapsedMs: quickGameTotalMs(found, game.letters) - 4900, remainingSeconds: 5 }); }' : ''}
        ${action.includes('archive') ? open('Arkisto') : action.includes('stats') ? open('Tilastot') : ''}
        ${/achievements|stats-all/.test(action) ? `await waitFor('[role="tab"]'); document.querySelectorAll('[role="tab"]')[${action.includes('all') ? 1 : 2}].click();` : ''}
        ${action.includes('announcement') ? announce : ''}
      })()`,
      awaitPromise: true,
      delayAfterMs: 400,
    },
  ];
}
