import type { CSSProperties } from 'react';
import { CONTROL_LAYOUTS, type ControlLayout } from '@sanakenno/shared';
import { computeHexes, hexPath, SIDE_KEY_SHAPES } from '../gameplay/key-geometry.js';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { SettingSwitch } from './SettingSwitch.js';

const LABELS: Record<ControlLayout, string> = {
  below: 'Kennon alla',
  side: 'Kennon vieressä',
  word: 'Sanan vieressä',
};

const HANDS = [
  { label: 'Vasenkätinen', left: true },
  { label: 'Oikeakätinen', left: false },
];

/** The drawings are the game at a small scale: 370 px wide, with the honeycomb in the middle. */
const COMB_LEFT = (370 - 264) / 2;
const CELLS = computeHexes('', []).map(({ x, y, isCenter }) => ({
  // The honeycomb of the game starts at 18, 18
  path: hexPath(x - 18, y - 18, 46),
  isCenter,
}));

const KEY_OPACITY = 0.62;
const SOFT_OPACITY = 0.2;

interface KeyProps {
  x: number;
  y: number;
  /** The accept key has the color of the center. */
  accent?: string;
}

function RowKey({ x, y, accent, width, height }: KeyProps & { width: number; height: number }) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={14}
      style={{ fill: accent ?? 'currentColor', opacity: accent ? 1 : KEY_OPACITY }}
    />
  );
}

function BesideKey({ x, y, accent, shape }: KeyProps & { shape: keyof typeof SIDE_KEY_SHAPES }) {
  return (
    <path
      d={SIDE_KEY_SHAPES[shape].path}
      transform={`translate(${x} ${y})`}
      style={{ fill: accent ?? 'currentColor', opacity: accent ? 1 : KEY_OPACITY }}
    />
  );
}

/** The typed word as a line. */
function Word({ y }: { y: number }) {
  return (
    <rect
      x={135}
      y={y}
      width={100}
      height={16}
      rx={8}
      style={{ fill: 'currentColor', opacity: KEY_OPACITY }}
    />
  );
}

interface LayoutDrawingProps {
  layout: ControlLayout;
  accent: string;
  mirrored: boolean;
}

function LayoutDrawing({ layout, accent, mirrored }: LayoutDrawingProps) {
  // The whole drawing is centered, so a layout that saves height has space around it
  const combTop = { below: 34, side: 62, word: 74 }[layout];
  return (
    <svg
      viewBox="0 0 370 356"
      className="w-full max-w-[86px] h-auto px-0.5"
      style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      {layout === 'word' ? (
        <>
          <RowKey x={0} y={14} width={58} height={48} />
          <rect
            x={68}
            y={14}
            width={234}
            height={48}
            rx={14}
            style={{ fill: 'currentColor', opacity: SOFT_OPACITY }}
          />
          <Word y={30} />
          <RowKey x={312} y={14} width={58} height={48} accent={accent} />
        </>
      ) : (
        <Word y={combTop - 24} />
      )}
      <g transform={`translate(${COMB_LEFT} ${combTop})`}>
        {CELLS.map(({ path, isCenter }) => (
          <path
            key={path}
            d={path}
            style={{
              fill: isCenter ? accent : 'currentColor',
              opacity: isCenter ? 1 : SOFT_OPACITY,
            }}
          />
        ))}
      </g>
      {layout === 'below' && (
        <>
          <RowKey x={42} y={304} width={80} height={46} />
          <RowKey x={132} y={304} width={48} height={46} />
          <RowKey x={190} y={304} width={48} height={46} />
          <RowKey x={248} y={304} width={80} height={46} accent={accent} />
        </>
      )}
      {layout === 'side' && (
        <>
          <BesideKey shape="small" x={0} y={combTop + 19} />
          <BesideKey shape="small" x={0} y={combTop + 201} />
          <BesideKey shape="hexagon" x={282} y={combTop + 19} />
          <BesideKey shape="narrow" x={325} y={combTop + 109} />
          <BesideKey shape="hexagon" x={282} y={combTop + 169} accent={accent} />
        </>
      )}
    </svg>
  );
}

export function choiceStyle(selected: boolean): CSSProperties {
  return {
    backgroundColor: selected ? 'var(--color-selected)' : 'var(--color-raised)',
    border: `var(--border-width) solid ${selected ? 'var(--color-selected-border)' : 'var(--color-outline)'}`,
    boxShadow: selected ? 'var(--shadow-selected)' : undefined,
    color: selected ? 'var(--color-on-selected)' : 'var(--color-text-primary)',
  };
}

/**
 * "Pelipainikkeet" in the settings: where the keys of the game are, and for which hand. The keys of
 * Pikakenno are always in the honeycomb, and their borders can be turned off.
 */
export function ControlLayoutChoices({
  inQuickGame = false,
}: {
  inQuickGame?: boolean;
}): React.JSX.Element {
  const layout = useDisplaySettingsStore((s) => s.controlLayout);
  const setLayout = useDisplaySettingsStore((s) => s.setControlLayout);
  const leftHanded = useDisplaySettingsStore((s) => s.leftHanded);
  const setLeftHanded = useDisplaySettingsStore((s) => s.setLeftHanded);
  const acceptBorder = useDisplaySettingsStore((s) => s.acceptBorder);
  const setAcceptBorder = useDisplaySettingsStore((s) => s.setAcceptBorder);
  const deleteBorder = useDisplaySettingsStore((s) => s.deleteBorder);
  const setDeleteBorder = useDisplaySettingsStore((s) => s.setDeleteBorder);
  return (
    <div className="space-y-2">
      {!inQuickGame && (
        <div role="radiogroup" aria-label="Pelipainikkeet" className="grid grid-cols-3 gap-1.5">
          {CONTROL_LAYOUTS.map((id) => {
            const selected = id === layout;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setLayout(id)}
                className="flex flex-col items-center gap-2 rounded-lg px-1 pt-2.5 text-center pb-2 cursor-pointer text-[11px] font-semibold leading-tight transition-transform active:scale-95"
                style={choiceStyle(selected)}
              >
                <LayoutDrawing
                  layout={id}
                  mirrored={leftHanded}
                  accent={selected ? 'var(--color-selected-mark)' : 'var(--color-center)'}
                />
                {LABELS[id]}
              </button>
            );
          })}
        </div>
      )}
      <div role="radiogroup" aria-label="Kätisyys" className="grid grid-cols-2 gap-1.5">
        {HANDS.map(({ label, left }) => {
          const selected = left === leftHanded;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setLeftHanded(left)}
              className="rounded-lg px-1.5 py-1.5 text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={choiceStyle(selected)}
            >
              {label}
            </button>
          );
        })}
      </div>
      {inQuickGame && (
        <>
          <SettingSwitch
            label="Hyväksy-painikkeen vihreä reuna"
            checked={acceptBorder}
            onChange={setAcceptBorder}
          />
          <SettingSwitch
            label="Poista-painikkeen punainen reuna"
            checked={deleteBorder}
            onChange={setDeleteBorder}
          />
        </>
      )}
    </div>
  );
}
