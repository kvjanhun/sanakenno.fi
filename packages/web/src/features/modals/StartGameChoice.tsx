import { useState } from 'react';
import { readStartGame, saveStartGame, type StartGame } from '../quick-game/start-game.js';
import { choiceStyle } from './ControlLayoutChoices.js';

const GAMES: ReadonlyArray<{ id: StartGame; label: string }> = [
  { id: 'sanakenno', label: 'Sanakenno' },
  { id: 'pikakenno', label: 'Pikakenno' },
];

/** "Aloituspeli" in the settings of the installed app: the game that it opens. */
export function StartGameChoice(): React.JSX.Element {
  const [startGame, setStartGame] = useState(() => readStartGame());
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
        Aloituspeli
      </h3>
      <div
        className="flex flex-col gap-2 p-2.5 rounded-xl"
        style={{ backgroundColor: 'var(--color-bg-secondary)' }}
      >
        <div role="radiogroup" aria-label="Aloituspeli" className="grid grid-cols-2 gap-1.5">
          {GAMES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === startGame}
              onClick={() => {
                saveStartGame(id);
                setStartGame(id);
              }}
              className="rounded-lg px-1.5 py-1.5 text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={choiceStyle(id === startGame)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[11px]" style={{ color: 'var(--color-text-primary)' }}>
          Sovellus avautuu tähän peliin.
        </p>
      </div>
    </div>
  );
}
