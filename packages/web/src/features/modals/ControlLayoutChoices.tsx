import {
  CONTROL_LAYOUTS,
  useDisplaySettingsStore,
  type ControlLayout,
} from '../theme/useDisplaySettingsStore.js';

/** A small honeycomb: the outer cells and the center. */
const OUTER_CELLS =
  'M25.3 11.5L25.3 16.5L21.0 19.0L16.7 16.5L16.7 11.5L21.0 9.0ZM35.3 11.5L35.3 16.5L31.0 19.0L26.7 16.5L26.7 11.5L31.0 9.0ZM20.3 22.5L20.3 27.5L16.0 30.0L11.7 27.5L11.7 22.5L16.0 20.0ZM40.3 22.5L40.3 27.5L36.0 30.0L31.7 27.5L31.7 22.5L36.0 20.0ZM25.3 33.5L25.3 38.5L21.0 41.0L16.7 38.5L16.7 33.5L21.0 31.0ZM35.3 33.5L35.3 38.5L31.0 41.0L26.7 38.5L26.7 33.5L31.0 31.0Z';
const CENTER_CELL = 'M30.3 22.5L30.3 27.5L26.0 30.0L21.7 27.5L21.7 22.5L26.0 20.0Z';

/** The keys in the drawing. `field` is the typed word of the word bar. */
const LAYOUTS: Record<
  ControlLayout,
  { label: string; keys: string; field?: string; combY: number }
> = {
  below: {
    label: 'Kennon alla',
    keys: 'M8 41h9v5H8zm11 0h6v5h-6zm8 0h6v5h-6zm8 0h9v5h-9z',
    combY: -4,
  },
  side: {
    label: 'Kennon vieressä',
    keys: 'M42 11h7v9h-7zm3 11h4v6h-4zm-3 8h7v9h-7zM3 11h6v5H3zm0 23h6v5H3z',
    combY: 0,
  },
  word: {
    label: 'Sanan vieressä',
    keys: 'M4 0h7v5H4zm37 0h7v5h-7z',
    field: 'M13 0h26v5H13z',
    combY: 3,
  },
};

/** "Pelipainikkeet" in the settings: where the keys of the game are. */
export function ControlLayoutChoices(): React.JSX.Element {
  const layout = useDisplaySettingsStore((s) => s.controlLayout);
  const setLayout = useDisplaySettingsStore((s) => s.setControlLayout);
  return (
    <div role="radiogroup" aria-label="Pelipainikkeet" className="grid grid-cols-3 gap-1.5">
      {CONTROL_LAYOUTS.map((id) => {
        const { label, keys, field, combY } = LAYOUTS[id];
        const selected = id === layout;
        const soft = { fill: 'currentColor', opacity: 0.25 };
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setLayout(id)}
            className="flex flex-col items-center gap-1.5 rounded-lg px-1 pt-2.5 pb-2 cursor-pointer text-[11px] font-semibold leading-tight transition-transform active:scale-95"
            style={{
              backgroundColor: selected ? 'var(--color-selected)' : 'var(--color-raised)',
              border: `var(--border-width) solid ${selected ? 'var(--color-selected-border)' : 'var(--color-outline)'}`,
              boxShadow: selected ? 'var(--shadow-selected)' : undefined,
              color: selected ? 'var(--color-on-selected)' : 'var(--color-text-primary)',
            }}
          >
            <svg viewBox="0 0 52 48" width="52" height="48" aria-hidden="true">
              <g transform={`translate(0 ${combY})`}>
                <path d={OUTER_CELLS} style={soft} />
                <path d={CENTER_CELL} style={{ fill: 'currentColor', opacity: 0.55 }} />
              </g>
              {field && <path d={field} style={soft} />}
              <path d={keys} style={{ fill: 'currentColor' }} />
            </svg>
            {label}
          </button>
        );
      })}
    </div>
  );
}
