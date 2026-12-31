import type { ReactNode } from 'react';
import { CheckIcon, CloseIcon } from '../gameplay/icons.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { useModalDialog } from '../modals/useModalDialog.js';
import { ExampleComb, HexagonRow, LetterCell, PangramComb } from './WelcomeDrawings.js';
import { markWelcomeSeen, type WelcomeGame } from './welcome-storage.js';

function Rule({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <span aria-hidden="true" className="flex w-[84px] shrink-0 justify-center">
        {picture}
      </span>
      <span className="min-w-0 text-[15px] leading-snug">{children}</span>
    </li>
  );
}

const Strong = ({ children }: { children: ReactNode }) => (
  <strong className="font-bold">{children}</strong>
);

function BaseFormExample(): React.JSX.Element {
  return (
    <span className="flex flex-col gap-0.5 text-[13px] font-bold">
      <span className="flex items-center gap-1" style={{ color: 'var(--color-on-message-ok)' }}>
        <CheckIcon size={14} strokeWidth={3} />
        KENNO
      </span>
      <span className="flex items-center gap-1" style={{ color: 'var(--color-on-message-error)' }}>
        <CloseIcon size={14} strokeWidth={3} />
        KENNOT
      </span>
    </span>
  );
}

function ExtraTime(): React.JSX.Element {
  return (
    <span className="flex w-full flex-col items-center gap-1.5">
      <span
        className="rounded-md px-2 py-0.5 text-sm font-bold"
        style={{ backgroundColor: 'var(--color-rank-track)' }}
      >
        +5 s
      </span>
      <span
        className="flex h-3 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--color-rank-track)' }}
      >
        <span className="w-3/5" style={{ backgroundColor: 'var(--color-center)' }} />
        <span className="w-1/5 opacity-45" style={{ backgroundColor: 'var(--color-center)' }} />
      </span>
    </span>
  );
}

/** Three tries as bars, the best one in color. */
function Tries(): React.JSX.Element {
  return (
    <span className="flex items-end gap-1 text-[13px] font-bold tabular-nums">
      {[
        { points: 22, height: 26 },
        { points: 41, height: 44 },
        { points: 33, height: 36 },
      ].map(({ points, height }) => (
        <span
          key={points}
          className="flex w-[26px] items-center justify-center rounded-md"
          style={{
            height,
            backgroundColor: points === 41 ? 'var(--color-center)' : 'var(--color-rank-track)',
            color: points === 41 ? 'var(--color-on-center)' : undefined,
          }}
        >
          {points}
        </span>
      ))}
    </span>
  );
}

const CONTENT = {
  sanakenno: {
    title: 'Tee sanoja kennon kirjaimista',
    outer: ['K', 'E', 'I', 'R', 'O', 'T'],
    reward: '+5 p',
    start: 'Pelaa',
    rules: (
      <>
        <Rule picture={<LetterCell letter="N" />}>
          <Strong>Keskimmäinen kirjain</Strong> on pakollinen.
        </Rule>
        <Rule picture={<HexagonRow count={4} />}>
          <Strong>Vähintään 4 kirjainta.</Strong> Samaa kirjainta voi käyttää monta kertaa.
        </Rule>
        <Rule picture={<BaseFormExample />}>
          Sanan on oltava <Strong>perusmuodossa.</Strong>
        </Rule>
        <Rule picture={<PangramComb outer={6} />}>
          <Strong>Pangrammissa</Strong> on kaikki 7 kirjainta. Siitä saa 7 lisäpistettä.
        </Rule>
      </>
    ),
  },
  pikakenno: {
    title: 'Viisi kirjainta, minuutti aikaa!',
    outer: ['K', 'E', 'U', 'O'],
    reward: '+5 s',
    start: 'Aloita',
    rules: (
      <>
        <Rule picture={<LetterCell letter="N" />}>
          <Strong>Keskimmäinen kirjain</Strong> on pakollinen. Sanassa on vähintään 4 kirjainta.
        </Rule>
        <Rule picture={<ExtraTime />}>
          <Strong>Jokainen sana</Strong> antaa 5 sekuntia lisää aikaa.
        </Rule>
        <Rule picture={<PangramComb outer={4} />}>
          <Strong>Pangrammissa</Strong> on kaikki 5 kirjainta. Se antaa 15 sekuntia.
        </Rule>
        <Rule picture={<Tries />}>
          <Strong>Kolme yritystä</Strong> päivässä. Paras tulos jää voimaan.
        </Rule>
      </>
    ),
  },
} as const;

/**
 * The rules in one picture on the first visit to a game, and again from the full rules, when its
 * button only closes it. It fills an upright phone.
 */
export function WelcomeModal({
  game,
  onStart,
}: {
  game: WelcomeGame;
  /** Runs after the button that starts the game has closed the welcome. */
  onStart?: () => void;
}): React.JSX.Element {
  const { title, outer, reward, start, rules } = CONTENT[game];
  const fromRules = useUiStore((s) => s.welcomeFromRules);
  const close = () => {
    if (!fromRules) markWelcomeSeen(game);
    useUiStore.setState({ showWelcome: false, welcomeFromRules: false });
  };
  const { dialogRef, backdropProps } = useModalDialog(true, close);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="welcome-title"
      tabIndex={-1}
      data-testid="welcome-modal"
      className="welcome phone-side-modal overflow-hidden p-0 shadow-xl outline-none backdrop:bg-black/60"
      style={{
        backgroundColor: 'var(--color-bg-primary)',
        color: 'var(--color-text-primary)',
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      {...backdropProps}
    >
      <div className="welcome-content">
        <h2 id="welcome-title" className="welcome-title">
          {title}
        </h2>
        <div className="welcome-example">
          <div className="flex h-9 items-center justify-center gap-2.5">
            <span className="text-[26px] font-bold tracking-wide">KENNO</span>
            <span
              className="rounded-md px-2 py-0.5 text-[15px] font-bold"
              style={{ backgroundColor: 'var(--color-rank-track)' }}
            >
              {reward}
            </span>
          </div>
          <ExampleComb outer={outer} />
        </div>
        <ul className="welcome-rules">{rules}</ul>
      </div>
      <div className="welcome-actions">
        <button
          type="button"
          onClick={() => {
            close();
            if (!fromRules) onStart?.();
          }}
          className="h-12 w-full cursor-pointer rounded-xl border-none text-base font-bold active:scale-[0.98]"
          style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
        >
          {fromRules ? 'Sulje' : start}
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            useUiStore.getState().setShowRules(true);
          }}
          className="h-9 cursor-pointer border-none bg-transparent px-3 text-sm font-semibold underline underline-offset-2"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Kaikki ohjeet
        </button>
      </div>
    </dialog>
  );
}
