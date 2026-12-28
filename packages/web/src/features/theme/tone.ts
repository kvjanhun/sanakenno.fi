import type { CSSProperties } from 'react';

/** Pass the color of a tier or of the game to the toned surfaces in tokens.css. */
export function toneStyle(tone: string | undefined): CSSProperties {
  return { '--tone': tone } as CSSProperties;
}
