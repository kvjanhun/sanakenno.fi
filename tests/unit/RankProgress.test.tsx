import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RANKS, rankForScore } from '@sanakenno/shared';
import { RankProgress } from '../../packages/web/src/features/gameplay/RankProgress.js';
import { usePaletteStore } from '../../packages/web/src/features/theme/usePaletteStore.js';

describe('RankProgress Component', () => {
  it('renders RankProgress score, rank pill, and expandable rank thresholds with no-hint points', () => {
    const onToggleRanks = vi.fn();
    const { rerender } = render(
      <RankProgress
        score={25}
        maxScore={100}
        rank="Hyvä"
        showRanks={false}
        onToggleRanks={onToggleRanks}
        scoreBeforeHints={25}
        hasUnlockedHints={false}
      />,
    );

    expect(screen.getByTestId('score-display')).toHaveTextContent('25 pistettä');
    expect(screen.getByTestId('milestone-pip-25')).toBeInTheDocument();
    expect(screen.getByTestId('milestone-pip-50')).toBeInTheDocument();
    expect(screen.getByTestId('milestone-pip-70')).toBeInTheDocument();
    const rankBtn = screen.getByTestId('rank-button');
    expect(rankBtn).toHaveTextContent('Hyvä');
    expect(rankBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(rankBtn);
    expect(onToggleRanks).toHaveBeenCalledTimes(1);

    rerender(
      <RankProgress
        score={25}
        maxScore={100}
        rank="Hyvä"
        showRanks={true}
        onToggleRanks={onToggleRanks}
        scoreBeforeHints={18}
        hasUnlockedHints={true}
      />,
    );

    const panel = screen.getByTestId('rank-thresholds-panel');
    // No-hint pips stay visible after hints are used; unreached ones turn "lost"
    expect(screen.getByTestId('milestone-pip-25')).toHaveAttribute('data-state', 'lost');
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveTextContent('Täysi kenno');
    expect(panel).toHaveTextContent('Ällistyttävä');
    expect(panel).toHaveTextContent('18 p.');
  });

  it('uses the singular "piste" for a score of one', () => {
    render(
      <RankProgress
        score={1}
        maxScore={100}
        rank="Etsi sanoja!"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={1}
        hasUnlockedHints={false}
      />,
    );

    expect(screen.getByTestId('score-display').textContent).toBe('1 piste');
  });

  it('renders 0-100% total progress bar with intermediate rank notches, open blips, and no percentage labels', () => {
    const { container } = render(
      <RankProgress
        score={30}
        maxScore={150}
        rank="Nyt mennään!"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={30}
        hasUnlockedHints={false}
      />,
    );

    const progressBar = screen.getByRole('progressbar', { name: 'Pistetilanne' });
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveAttribute('aria-valuenow', '30');
    expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '150');

    // Total progress 30 / 150 = 20%
    const fill = screen.getByTestId('rank-progress-fill');
    expect(fill).toHaveStyle({ width: '20%' });

    // 6 intermediate rank notches: 2%, 10%, 20%, 40%, 55%, 70%
    const expectedNotches = [
      { pct: 2, rank: 'Hyvä alku', filled: true },
      { pct: 10, rank: 'Nyt mennään!', filled: true },
      { pct: 20, rank: 'Onnistuja', filled: false },
      { pct: 40, rank: 'Sanavalmis', filled: false },
      { pct: 55, rank: 'Sanataituri', filled: false },
      { pct: 70, rank: 'Ällistyttävä', filled: false },
    ];
    for (const { pct, rank: notchRank, filled } of expectedNotches) {
      const notch = screen.getByTestId(`rank-notch-${pct}`);
      expect(notch).toHaveAttribute('data-rank', notchRank);
      expect(notch).toHaveAttribute('data-filled', filled ? 'true' : 'false');
      expect(notch).toHaveClass('top-0', 'bottom-0');
      expect(notch).toHaveStyle({
        backgroundColor: filled ? 'var(--color-rank-notch-filled)' : 'var(--color-rank-notch)',
      });
    }

    // 3 unassisted milestone blips beside the bar
    expect(screen.getByTestId('milestone-pip-25')).toHaveAttribute('data-state', 'open');
    expect(screen.getByTestId('milestone-pip-50')).toHaveAttribute('data-state', 'open');
    expect(screen.getByTestId('milestone-pip-70')).toHaveAttribute('data-state', 'open');

    expect(screen.getByRole('img', { name: 'Ilman apuja: 0 / 3 saavutusta' })).toBeInTheDocument();

    // No percentage text labels are rendered
    expect(container.textContent).not.toMatch(/25\s*%/);
    expect(container.textContent).not.toMatch(/50\s*%/);
    expect(container.textContent).not.toMatch(/70\s*%/);
    expect(container.textContent).not.toMatch(/100\s*%/);
  });

  it('renders unassisted summary at the top of the rank modal followed by the ranks list', () => {
    render(
      <RankProgress
        score={32}
        maxScore={186}
        rank="Nyt mennään!"
        showRanks={true}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={32}
        hasUnlockedHints={false}
      />,
    );

    const panel = screen.getByTestId('rank-thresholds-panel');
    const noHintsSection = screen.getByTestId('rank-panel-no-hints');
    const ranksList = panel.querySelector('ul');

    expect(noHintsSection).toBeInTheDocument();
    expect(ranksList).toBeInTheDocument();

    // Verify order: noHintsSection comes BEFORE ranksList in DOM order
    expect(panel.firstElementChild).toBe(noHintsSection);
    expect(noHintsSection.compareDocumentPosition(ranksList!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('correctly handles unassisted blip state transitions (open, reached, lost)', () => {
    // Stage 1: Score reaches 25% milestone without hints
    const { rerender } = render(
      <RankProgress
        score={50}
        maxScore={100}
        rank="Sanavalmis"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={50}
        hasUnlockedHints={false}
      />,
    );

    // 25% (25 pts) and 50% (50 pts) reached, 70% (70 pts) open
    expect(screen.getByTestId('milestone-pip-25')).toHaveAttribute('data-state', 'reached');
    expect(screen.getByTestId('milestone-pip-50')).toHaveAttribute('data-state', 'reached');
    expect(screen.getByTestId('milestone-pip-70')).toHaveAttribute('data-state', 'open');

    // Stage 2: Hints unlocked after reaching 50% milestone
    rerender(
      <RankProgress
        score={50}
        maxScore={100}
        rank="Sanavalmis"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={50}
        hasUnlockedHints={true}
      />,
    );

    // Previously reached milestones stay reached; unreached 70% turns lost
    expect(screen.getByTestId('milestone-pip-25')).toHaveAttribute('data-state', 'reached');
    expect(screen.getByTestId('milestone-pip-50')).toHaveAttribute('data-state', 'reached');
    expect(screen.getByTestId('milestone-pip-70')).toHaveAttribute('data-state', 'lost');

    // Stage 3: Hints unlocked at start (scoreBeforeHints = 0)
    rerender(
      <RankProgress
        score={10}
        maxScore={100}
        rank="Nyt mennään!"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={0}
        hasUnlockedHints={true}
      />,
    );

    expect(screen.getByTestId('milestone-pip-25')).toHaveAttribute('data-state', 'lost');
    expect(screen.getByTestId('milestone-pip-50')).toHaveAttribute('data-state', 'lost');
    expect(screen.getByTestId('milestone-pip-70')).toHaveAttribute('data-state', 'lost');
  });

  it('guarantees zero duplicate milestone pips in the DOM when rank panel toggles open', () => {
    const { rerender } = render(
      <RankProgress
        score={40}
        maxScore={100}
        rank="Sanavalmis"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={40}
        hasUnlockedHints={false}
      />,
    );

    // When closed, exactly 1 set of 3 milestone pips exists in the DOM
    expect(screen.getAllByTestId('milestone-pip-25')).toHaveLength(1);
    expect(screen.getAllByTestId('milestone-pip-50')).toHaveLength(1);
    expect(screen.getAllByTestId('milestone-pip-70')).toHaveLength(1);

    // Open the modal
    rerender(
      <RankProgress
        score={40}
        maxScore={100}
        rank="Sanavalmis"
        showRanks={true}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={40}
        hasUnlockedHints={false}
      />,
    );

    // When opened, still exactly 1 set of 3 milestone pips exists in the DOM (no duplicates)
    expect(screen.getAllByTestId('milestone-pip-25')).toHaveLength(1);
    expect(screen.getAllByTestId('milestone-pip-50')).toHaveLength(1);
    expect(screen.getAllByTestId('milestone-pip-70')).toHaveLength(1);

    // Verify the pips are now inside the modal's top header
    const panelNoHints = screen.getByTestId('rank-panel-no-hints');
    expect(panelNoHints).toContainElement(screen.getByTestId('milestone-pip-25'));
  });

  it.each([
    [0, 'Hyvä alku', 3],
    [2, 'Hyvä alku', 1],
    [3, 'Nyt mennään!', 10],
    [89, 'Ällistyttävä', 1],
    [90, 'Täysi kenno', 38],
    [127, 'Täysi kenno', 1],
    [128, null, 0],
  ])(
    'says at %i / 128 points how many are missing from the next rank only (Spec 96)',
    (score, next, missing) => {
      render(
        <RankProgress
          score={score}
          maxScore={128}
          rank={rankForScore(score, 128)}
          showRanks={true}
          onToggleRanks={vi.fn()}
          scoreBeforeHints={score}
          hasUnlockedHints={false}
        />,
      );

      const rows = within(screen.getByTestId('rank-thresholds-panel')).getAllByRole('listitem');
      const withMissing = rows.filter((row) => row.textContent!.includes('vielä'));
      expect(withMissing.map((row) => row.textContent)).toEqual(
        next === null ? [] : [`${next}vielä ${missing} p.${score + missing}`],
      );
    },
  );

  describe('medals for points without hints (Spec 93)', () => {
    const initialThemeId = usePaletteStore.getState().themeId;
    afterEach(() => act(() => usePaletteStore.getState().setLocal(initialThemeId)));

    it.each([
      ['moni', 'beside the bar', false],
      ['moni', 'in the open rank list', true],
      ['meri', 'beside the bar', false],
      ['meri', 'in the open rank list', true],
    ] as const)('says the same in %s %s and shows medals only in moni', (palette, _where, open) => {
      act(() => usePaletteStore.getState().setLocal(palette));
      const progress = (hasUnlockedHints: boolean) => (
        <RankProgress
          score={30}
          maxScore={100}
          rank="Onnistuja"
          showRanks={open}
          onToggleRanks={vi.fn()}
          scoreBeforeHints={30}
          hasUnlockedHints={hasUnlockedHints}
        />
      );
      const marks = () => {
        const group = screen.getByRole('img', { name: 'Ilman apuja: 1 / 3 saavutusta' });
        return [...group.children].map((mark) => [
          mark.getAttribute('title'),
          mark.querySelector('img')?.dataset.flat ?? null,
        ]);
      };
      const reached = [
        'Omin avuin (25% pisteistä): Saavutettu',
        palette === 'moni' ? 'medal-bronze' : null,
      ];

      const { rerender } = render(progress(false));
      expect(marks()).toEqual([
        reached,
        ['Avuitta taitava (50% pisteistä): Tavoite ilman apuja', null],
        ['Ällistyttävä ilman apuja (70% pisteistä): Tavoite ilman apuja', null],
      ]);

      rerender(progress(true));
      expect(marks()).toEqual([
        reached,
        ['Avuitta taitava (50% pisteistä): Ei enää saavutettavissa (avut käytössä)', null],
        ['Ällistyttävä ilman apuja (70% pisteistä): Ei enää saavutettavissa (avut käytössä)', null],
      ]);
    });
  });

  it('gives each limit without hints its own medal (Spec 93)', () => {
    const initialThemeId = usePaletteStore.getState().themeId;
    act(() => usePaletteStore.getState().setLocal('moni'));
    render(
      <RankProgress
        score={70}
        maxScore={100}
        rank="Ällistyttävä"
        showRanks={false}
        onToggleRanks={vi.fn()}
        scoreBeforeHints={70}
        hasUnlockedHints={false}
      />,
    );
    const medals = screen
      .getByRole('img', { name: 'Ilman apuja: 3 / 3 saavutusta' })
      .querySelectorAll('img');
    expect([...medals].map((medal) => medal.dataset.flat)).toEqual([
      'medal-bronze',
      'medal-silver',
      'medal-gold',
    ]);
    act(() => usePaletteStore.getState().setLocal(initialThemeId));
  });

  describe('rank dots (Spec 89)', () => {
    const initialThemeId = usePaletteStore.getState().themeId;
    afterEach(() => act(() => usePaletteStore.getState().setLocal(initialThemeId)));

    it('marks every rank in the list with its own color, only in the multi-color palette', () => {
      act(() => usePaletteStore.getState().setLocal('moni'));
      render(
        <RankProgress
          score={45}
          maxScore={100}
          rank="Sanavalmis"
          showRanks={true}
          onToggleRanks={vi.fn()}
          scoreBeforeHints={45}
          hasUnlockedHints={false}
        />,
      );

      const dots = screen.getAllByTestId('rank-dot');
      expect(dots.map((dot) => dot.parentElement!.textContent)).toEqual(
        [...RANKS].reverse().map((rank) => rank.name),
      );
      expect(new Set(dots.map((dot) => dot.style.backgroundColor)).size).toBe(RANKS.length);

      act(() => usePaletteStore.getState().setLocal('meri'));
      expect(screen.queryAllByTestId('rank-dot')).toHaveLength(0);
    });

    it('changes the dot in the rank button together with the bar at a new rank (Spec 94)', () => {
      act(() => usePaletteStore.getState().setLocal('moni'));
      const progress = (score: number) => (
        <RankProgress
          score={score}
          maxScore={100}
          rank={rankForScore(score, 100)}
          showRanks={false}
          onToggleRanks={vi.fn()}
          scoreBeforeHints={score}
          hasUnlockedHints={false}
        />
      );
      const colors = () => {
        const button = screen.getByTestId('rank-button');
        return [
          button.textContent,
          within(button).getByTestId('rank-button-dot').style.backgroundColor,
          screen.getByTestId('rank-progress-fill').style.backgroundColor,
        ];
      };

      const { rerender } = render(progress(39));
      expect(colors()).toEqual(['Onnistuja', 'var(--color-rank-20)', 'var(--color-rank-20)']);

      rerender(progress(40));
      expect(colors()).toEqual(['Sanavalmis', 'var(--color-rank-40)', 'var(--color-rank-40)']);

      act(() => usePaletteStore.getState().setLocal('meri'));
      expect(screen.queryByTestId('rank-button-dot')).not.toBeInTheDocument();
    });
  });
});
