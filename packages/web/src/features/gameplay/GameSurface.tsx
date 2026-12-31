import { useRef, type ReactNode } from 'react';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { usePhoneLandscape } from './usePhoneLandscape.js';
import { useRotationReset } from './useRotationReset.js';
import { useScrollBoundaryGuard } from './useScrollBoundaryGuard.js';

export interface GameSurfaceProps {
  /** Whether the board is on screen, which fills the width of a phone on its side. */
  hasBoard: boolean;
  /** Whether the keys are in the honeycomb, whatever layout the player has chosen. */
  keysInComb?: boolean;
  children: ReactNode;
}

/** The scrolling area below the top bar of both games. */
export function GameSurface({
  hasBoard,
  keysInComb = false,
  children,
}: GameSurfaceProps): React.JSX.Element {
  const controlLayout = useDisplaySettingsStore((s) => s.controlLayout);
  const landscape = usePhoneLandscape();
  const scrollRef = useRef<HTMLElement | null>(null);
  useScrollBoundaryGuard(scrollRef);
  useRotationReset(scrollRef);

  return (
    <main
      ref={scrollRef}
      data-game-scroll
      data-keys={keysInComb ? 'comb' : controlLayout}
      data-landscape={landscape || undefined}
      className="absolute left-0 right-0 bottom-0 z-10 overflow-y-auto overscroll-contain game-scroll-surface"
      style={{
        top: `calc(env(safe-area-inset-top) + ${landscape ? '2.75rem' : '3rem'})`,
        backgroundColor: 'var(--color-bg-primary)',
      }}
    >
      {landscape && hasBoard ? (
        <div
          className="landscape-sides h-full"
          style={{ touchAction: 'manipulation', paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {children}
        </div>
      ) : (
        <div
          className="w-full max-w-[440px] mx-auto px-3.5 sm:px-4 pt-1"
          style={{
            touchAction: 'manipulation',
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)',
          }}
        >
          {children}
        </div>
      )}
    </main>
  );
}
