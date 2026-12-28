import { useEffect, useRef, useState } from 'react';
import { RANKS, type ThemeId, type ThemePreference } from '@sanakenno/shared';
import { CheckIcon, PaletteIcon } from '../gameplay/icons.js';
import { rankColor } from './rank-colors.js';
import { useDisplaySettingsStore } from './useDisplaySettingsStore.js';
import {
  ACCENT_THEME_IDS,
  PALETTE_LABELS,
  paletteAccent,
  RANK_THEME_ID,
  usePaletteStore,
} from './usePaletteStore.js';
import { resolveScheme, useThemePreferenceStore } from './useThemePreferenceStore.js';

/** Every other rank, so that the dots fit beside the label. */
const RANK_DOTS = RANKS.filter((_, i) => i % 2 === 1)
  .map((rank) => rank.name)
  .reverse();

export interface ColorChoicesProps {
  themeId: ThemeId;
  scheme: 'light' | 'dark';
  onSelect: (id: ThemeId) => void;
  itemRole?: 'radio' | 'menuitemradio';
}

/**
 * The color choices of ThemeSelector and SettingsModal: "Tason mukaan" or "Oma väri", and a swatch
 * for each own color while "Oma väri" is chosen.
 */
export function ColorChoices({
  themeId,
  scheme,
  onSelect,
  itemRole = 'radio',
}: ColorChoicesProps): React.JSX.Element {
  const ownColor = useDisplaySettingsStore((s) => s.ownColor);
  const byRank = themeId === RANK_THEME_ID;
  const groupRole = itemRole === 'radio' ? 'radiogroup' : 'group';
  return (
    <div className="space-y-2">
      <div role={groupRole} aria-label="Väri" className="grid grid-cols-2 gap-1.5">
        {[true, false].map((forRank) => {
          const selected = forRank === byRank;
          return (
            <button
              key={String(forRank)}
              type="button"
              role={itemRole}
              aria-checked={selected}
              onClick={() => {
                if (!selected) onSelect(forRank ? RANK_THEME_ID : ownColor);
              }}
              className="h-9 px-1.5 flex items-center justify-center gap-2 rounded-lg cursor-pointer text-xs font-semibold whitespace-nowrap transition-transform active:scale-95"
              style={{
                backgroundColor: selected ? 'var(--color-selected)' : 'var(--color-raised)',
                border: `var(--border-width) solid ${selected ? 'var(--color-selected-border)' : 'var(--color-outline)'}`,
                boxShadow: selected ? 'var(--shadow-selected)' : undefined,
                color: selected ? 'var(--color-on-selected)' : 'var(--color-text-primary)',
              }}
            >
              {forRank && byRank && (
                <span className="flex gap-0.5" aria-hidden="true">
                  {RANK_DOTS.map((rank) => (
                    <span
                      key={rank}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: rankColor(rank) }}
                    />
                  ))}
                </span>
              )}
              <span>{forRank ? PALETTE_LABELS[RANK_THEME_ID] : 'Oma väri'}</span>
            </button>
          );
        })}
      </div>

      {!byRank && (
        <div role={groupRole} aria-label="Oma väri" className="grid grid-cols-6 gap-1.5">
          {ACCENT_THEME_IDS.map((id) => {
            const selected = id === themeId;
            return (
              <button
                key={id}
                type="button"
                role={itemRole}
                aria-checked={selected}
                aria-label={PALETTE_LABELS[id]}
                onClick={() => onSelect(id)}
                className="w-full min-w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer p-0 transition-transform active:scale-95"
                style={{
                  backgroundColor: paletteAccent(id, scheme),
                  border: selected
                    ? 'var(--border-width-strong) solid var(--color-text-primary)'
                    : 'var(--border-width) solid var(--color-outline)',
                  boxShadow: selected ? 'inset 0 0 0 1.5px var(--color-bg-primary)' : undefined,
                  boxSizing: 'border-box',
                }}
              >
                {selected && (
                  <CheckIcon
                    size={16}
                    strokeWidth={3}
                    style={{ color: 'var(--color-on-action)' }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface ThemeSelectorProps {
  themeId?: ThemeId;
  setThemeId?: (id: ThemeId) => void;
  preference?: ThemePreference;
}

/**
 * Render the color-palette selector button and popover.
 */
export function ThemeSelector({
  themeId: propThemeId,
  setThemeId: propSetThemeId,
  preference: propPreference,
}: ThemeSelectorProps = {}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const storeThemeId = usePaletteStore((s) => s.themeId);
  const storeSetThemeId = usePaletteStore((s) => s.setThemeId);
  const storeResolvedScheme = useThemePreferenceStore((s) => s.resolvedScheme);

  const themeId = propThemeId !== undefined ? propThemeId : storeThemeId;
  const setThemeId = propSetThemeId !== undefined ? propSetThemeId : storeSetThemeId;
  const scheme = propPreference !== undefined ? resolveScheme(propPreference) : storeResolvedScheme;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="py-2 px-1 rounded-lg bg-transparent border-none cursor-pointer flex items-center"
        style={{ color: 'var(--color-text-primary)' }}
        aria-label="Valitse väriteema"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <PaletteIcon size={20} strokeWidth={2.5} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Väriteema"
          className="absolute right-0 top-full mt-2 rounded-lg border p-2.5 shadow-lg"
          style={{
            zIndex: 80,
            backgroundColor: 'var(--color-bg-primary)',
            borderColor: 'var(--color-border)',
            boxShadow: '0 12px 30px var(--color-button-shadow)',
          }}
        >
          <div className="w-64">
            <ColorChoices
              themeId={themeId}
              scheme={scheme}
              itemRole="menuitemradio"
              onSelect={setThemeId}
            />
          </div>
        </div>
      )}
    </div>
  );
}
