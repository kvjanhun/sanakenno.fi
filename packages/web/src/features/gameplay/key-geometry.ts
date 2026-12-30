/** Shapes of the honeycomb and of the keys beside it, shared with the drawings in the settings. */
export interface HexCell {
  x: number;
  y: number;
  letter: string;
  isCenter: boolean;
}

export function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export function hexPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

export function computeHexes(center: string, outerLetters: string[]): HexCell[] {
  const R = 50;
  const dx = R * Math.sqrt(3);
  const dy = R * 1.5;
  const cx = 150;
  const cy = 150;
  const ol = outerLetters;

  // The five letters of Pikakenno: the four outer ones above and below the center
  if (ol.length === 4) {
    return [
      { x: cx - dx / 2, y: cy - dy, letter: ol[0]!, isCenter: false },
      { x: cx + dx / 2, y: cy - dy, letter: ol[1]!, isCenter: false },
      { x: cx, y: cy, letter: center, isCenter: true },
      { x: cx - dx / 2, y: cy + dy, letter: ol[2]!, isCenter: false },
      { x: cx + dx / 2, y: cy + dy, letter: ol[3]!, isCenter: false },
    ];
  }

  return [
    { x: cx - dx / 2, y: cy - dy, letter: ol[0] ?? '', isCenter: false },
    { x: cx + dx / 2, y: cy - dy, letter: ol[1] ?? '', isCenter: false },
    { x: cx - dx, y: cy, letter: ol[2] ?? '', isCenter: false },
    { x: cx, y: cy, letter: center, isCenter: true },
    { x: cx + dx, y: cy, letter: ol[3] ?? '', isCenter: false },
    { x: cx - dx / 2, y: cy + dy, letter: ol[4] ?? '', isCenter: false },
    { x: cx + dx / 2, y: cy + dy, letter: ol[5] ?? '', isCenter: false },
  ];
}

/** Drawings in px from the corner of the key. The honeycomb is drawn at the same scale. */
export const SIDE_KEY_SHAPES = {
  // A cell of radius 38, where letters have 46, so that the gap to the letters is 14 px and not 7.
  // Its outer side is a rounded rectangle.
  hexagon: {
    width: 88,
    height: 76,
    path: 'M32.9 0H76Q88 0 88 12V64Q88 76 76 76H32.9L0 57V19Z',
    iconX: 49,
  },
  narrow: {
    width: 45,
    height: 46,
    path: 'M12 0H33Q45 0 45 12V34Q45 46 33 46H12Q0 46 0 34V12Q0 0 12 0Z',
    iconX: 22.5,
  },
  small: {
    width: 48,
    height: 44,
    path: 'M12 0H36Q48 0 48 12V32Q48 44 36 44H12Q0 44 0 32V12Q0 0 12 0Z',
    iconX: 24,
  },
  // As large as a letter
  cell: { width: 80, height: 92, path: hexPath(40, 46, 46), iconX: 40 },
  smallCell: { width: 50, height: 56, path: hexPath(25, 28, 28), iconX: 25 },
} as const;

/** Places of the keys in the honeycomb of five letters, in px from its corner. */
export const COMB_KEY_CENTERS = {
  left: { x: 45.4, y: 132 },
  right: { x: 218.6, y: 132 },
  lowerLeft: { x: 11.6, y: 201.5 },
  lowerRight: { x: 252.4, y: 201.5 },
} as const;

/** The honeycomb is 264 px wide, and its center is 185 px from the outer edge of the larger keys. */
export const COMB_LARGE_KEY_SIDE_PX = 185 - 264 / 2;
