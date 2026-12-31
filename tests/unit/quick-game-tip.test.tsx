import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  QUICK_TIP_DELAY_MS,
  QUICK_TIP_VISIBLE_MS,
  QuickGameTip,
} from '../../packages/web/src/features/gameplay/QuickGameTip.js';
import { useUiStore } from '../../packages/web/src/features/gameplay/useUiStore.js';

const tip = () => screen.queryByText('Kokeile uutta Pikakennoa!');
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** Open Sanakenno again and wait until the tip would be there. */
const visit = (puzzleNumber = 1) => {
  const view = render(<QuickGameTip puzzleNumber={puzzleNumber} />);
  pass(QUICK_TIP_DELAY_MS);
  return view;
};

describe('Tip about Pikakenno (Spec 120)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    useUiStore.getState().resetUi();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows once a day and goes away by itself', () => {
    const { unmount } = visit();
    expect(tip()).toBeInTheDocument();
    pass(QUICK_TIP_VISIBLE_MS);
    expect(tip()).toBeNull();
    unmount();

    const again = visit();
    expect(tip()).toBeNull();
    // 23:30 in UTC is already the next day in Helsinki, and the page has been open all along
    vi.setSystemTime(new Date('2027-01-10T23:30:00Z'));
    again.rerender(<QuickGameTip puzzleNumber={2} />);
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeInTheDocument();
  });

  it('closes with its button, and returns the next day', () => {
    const first = visit();
    fireEvent.click(screen.getByRole('button', { name: 'Sulje vinkki' }));
    expect(tip()).toBeNull();
    first.unmount();

    vi.setSystemTime(new Date('2027-01-11T10:00:00Z'));
    visit();
    expect(tip()).toBeInTheDocument();
  });

  it('never returns after the box is checked', () => {
    const { unmount } = visit();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Älä näytä uudelleen.' }));
    expect(tip()).toBeNull();
    unmount();
    vi.setSystemTime(new Date('2027-01-12T10:00:00Z'));
    visit();
    expect(tip()).toBeNull();
  });

  it('is not for a player who has tried Pikakenno', () => {
    const day = { date: '2027-01-08', found: [], tries: 1, most_words: 0 };
    window.localStorage.setItem('sanakenno_quick_2027-01-08', JSON.stringify(day));
    visit();
    expect(tip()).toBeNull();
  });

  it('waits behind a modal without using up the day, and gives way to one', () => {
    useUiStore.getState().setShowRules(true);
    visit();
    expect(tip()).toBeNull();
    act(() => useUiStore.getState().setShowRules(false));
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeInTheDocument();
    act(() => useUiStore.getState().setShowSettings(true));
    expect(tip()).toBeNull();
  });

  it.each([
    ['the rank list', { showRanks: true }, { showRanks: false }],
    ['the hint nudge', { hintNudgeVisible: true }, { hintNudgeVisible: false }],
  ])('waits behind %s', (_name, busy, free) => {
    useUiStore.setState(busy);
    visit();
    expect(tip()).toBeNull();
    act(() => useUiStore.setState(free));
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeInTheDocument();
  });

  it('waits behind a modal of the game view', () => {
    const { rerender } = render(<QuickGameTip puzzleNumber={1} isBehind />);
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeNull();
    rerender(<QuickGameTip puzzleNumber={1} />);
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeInTheDocument();
  });

  it('waits until the player comes back to a hidden page', () => {
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    visit();
    pass(60_000);
    expect(tip()).toBeNull();
    state.mockRestore();
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeInTheDocument();
  });

  it('keeps its promise when the browser stores nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    visit();
    expect(tip()).toBeInTheDocument();
    act(() => useUiStore.getState().setShowRules(true));
    act(() => useUiStore.getState().setShowRules(false));
    pass(QUICK_TIP_DELAY_MS);
    expect(tip()).toBeNull();
    setItem.mockRestore();
  });

  it('opens Pikakenno', () => {
    visit();
    fireEvent.click(screen.getByRole('button', { name: 'Pelaa nyt!' }));
    expect(window.location.pathname).toBe('/pikakenno');
  });
});
