import { useEffect, useRef, useState } from 'react';
import { RANKS, type ThemeId } from '@sanakenno/shared';
import { CheckIcon, ChevronRightIcon, LockIcon, PaletteIcon } from '../gameplay/icons.js';
import { rankColor } from './rank-colors.js';
import { useDisplaySettingsStore } from './useDisplaySettingsStore.js';
import {
  ACCENT_THEME_IDS,
  PALETTE_LABELS,
  RANK_THEME_ID,
  swatchColor,
  usePaletteStore,
} from './usePaletteStore.js';

/** Every other rank, so that the dots fit beside the label. */
const RANK_DOTS = RANKS.filter((_, i) => i % 2 === 1)
  .map((rank) => rank.name)
  .reverse();

const LOCKED_PREVIEW_RANKS = RANKS.filter((_, i) => i % 2 === 1).map((rank) => rank.name);

export interface ColorChoicesProps {
  themeId: ThemeId;
  onSelect: (id: ThemeId) => void;
  itemRole?: 'radio' | 'menuitemradio';
  /** Called when the player taps the locked color themes hint button. */
  onOpenSupporter?: () => void;
}

/**
 * The color choices of ThemeSelector and SettingsModal:
 * - Unlocked: "Pelin mukaan" or "Oma väri", and a swatch for each own color while "Oma väri" is chosen.
 * - Locked: "Pelin mukaan" and "Hiili" stay free, plus a "Lisää värejä" button opening supporter info.
 */
export function ColorChoices({
  themeId,
  onSelect,
  itemRole = 'radio',
  onOpenSupporter,
}: ColorChoicesProps): React.JSX.Element {
  const locked = usePaletteStore((s) => s.locked);
  const ownColor = useDisplaySettingsStore((s) => s.ownColor);
  const byRank = themeId === RANK_THEME_ID;
  const groupRole = itemRole === 'radio' ? 'radiogroup' : 'group';

  if (locked) {
    const freeChoices: readonly ThemeId[] = [RANK_THEME_ID, 'mono'];
    return (
      <div className="space-y-1.5">
        <div role={groupRole} aria-label="Väri" className="grid grid-cols-2 gap-1.5">
          {freeChoices.map((id) => {
            const selected = id === themeId;
            return (
              <button
                key={id}
                type="button"
                role={itemRole}
                aria-checked={selected}
                onClick={() => {
                  if (!selected) onSelect(id);
                }}
                className="h-9 px-1.5 flex items-center justify-center gap-2 rounded-lg cursor-pointer text-xs font-semibold whitespace-nowrap transition-transform active:scale-95 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
                style={{
                  backgroundColor: selected ? 'var(--color-selected)' : 'var(--color-raised)',
                  border: `var(--border-width) solid ${selected ? 'var(--color-selected-border)' : 'var(--color-outline)'}`,
                  boxShadow: selected ? 'var(--shadow-selected)' : undefined,
                  color: selected ? 'var(--color-on-selected)' : 'var(--color-text-primary)',
                }}
              >
                {id === RANK_THEME_ID ? (
                  selected && (
                    <span className="flex gap-0.5" aria-hidden="true">
                      {RANK_DOTS.map((rank) => (
                        <span
                          key={rank}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: rankColor(rank) }}
                        />
                      ))}
                    </span>
                  )
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: 'var(--color-mono)',
                      border: 'var(--border-width) solid var(--color-border)',
                    }}
                  />
                )}
                <span>{PALETTE_LABELS[id]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role={itemRole === 'menuitemradio' ? 'menuitem' : undefined}
          data-testid="locked-themes-button"
          onClick={onOpenSupporter}
          className="w-full h-9 px-2.5 flex items-center justify-between gap-2 rounded-lg cursor-pointer text-xs font-semibold transition-opacity hover:opacity-90 active:scale-[0.99] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
          style={{
            backgroundColor: 'var(--color-raised)',
            border: 'var(--border-width-strong) dashed var(--color-mark-open)',
            color: 'var(--color-text-primary)',
          }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
              {LOCKED_PREVIEW_RANKS.map((rank) => (
                <span
                  key={rank}
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: rankColor(rank) }}
                />
              ))}
            </span>
            <span className="truncate">Lisää värejä</span>
          </span>
          <span
            className="flex items-center gap-1 shrink-0"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <LockIcon size={12} />
            <ChevronRightIcon size={14} strokeWidth={2.5} />
          </span>
        </button>
      </div>
    );
  }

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
        <div role={groupRole} aria-label="Oma väri" className="grid grid-cols-9 gap-1">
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
                className="w-full h-9 flex items-center justify-center rounded-lg cursor-pointer p-0 transition-transform active:scale-95"
                style={{
                  backgroundColor: swatchColor(id),
                  border: selected
                    ? 'var(--border-width-strong) solid var(--color-text-primary)'
                    : 'var(--border-width) solid var(--color-outline)',
                  boxShadow: selected ? 'inset 0 0 0 1.5px var(--color-bg-primary)' : undefined,
                  boxSizing: 'border-box',
                }}
              >
                {selected && (
                  <CheckIcon
                    size={14}
                    strokeWidth={3}
                    style={{ color: 'var(--color-on-center)' }}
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
  onOpenSupporter?: () => void;
}

/**
 * Render the color-palette selector button and popover.
 */
export function ThemeSelector({
  themeId: propThemeId,
  setThemeId: propSetThemeId,
  onOpenSupporter,
}: ThemeSelectorProps = {}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const storeThemeId = usePaletteStore((s) => s.themeId);
  const storeSetThemeId = usePaletteStore((s) => s.setThemeId);

  const themeId = propThemeId !== undefined ? propThemeId : storeThemeId;
  const setThemeId = propSetThemeId !== undefined ? propSetThemeId : storeSetThemeId;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const shouldRestoreFocus = wrapperRef.current?.contains(document.activeElement) ?? false;
        setOpen(false);
        if (shouldRestoreFocus) triggerRef.current?.focus();
      }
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
        ref={triggerRef}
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
              itemRole="menuitemradio"
              onSelect={setThemeId}
              onOpenSupporter={
                onOpenSupporter
                  ? () => {
                      setOpen(false);
                      onOpenSupporter();
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
