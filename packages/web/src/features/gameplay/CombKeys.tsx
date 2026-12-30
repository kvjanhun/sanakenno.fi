import type { CSSProperties, ReactNode } from 'react';
import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import type { GameControlsProps } from './GameControls.js';
import { CheckIcon, DeleteIcon, ShuffleIcon } from './icons.js';
import { COMB_KEY_CENTERS, SIDE_KEY_SHAPES } from './key-geometry.js';
import { SideKey } from './SideKeys.js';

function centeredAt(
  { x, y }: { x: number; y: number },
  shape: keyof typeof SIDE_KEY_SHAPES,
): CSSProperties {
  const { width, height } = SIDE_KEY_SHAPES[shape];
  return { left: x - width / 2, top: y - height / 2 };
}

/**
 * The keys as cells of Pikakenno's honeycomb: delete and accept in the two empty places beside the
 * center, the other way round for the left hand, and shuffle between the lowest letters.
 */
export function CombKeys({
  onDelete,
  onClear,
  onShuffle,
  onSubmit,
  disabled = false,
  children,
}: Omit<GameControlsProps, 'onShare' | 'shareCopied'> & {
  /** The honeycomb. */
  children: ReactNode;
}): React.JSX.Element {
  const mirrored = useDisplaySettingsStore((s) => s.leftHanded);
  const { left, right, below } = COMB_KEY_CENTERS;
  return (
    <div className="relative mx-auto h-[302px] w-[264px]" data-testid="comb-keys">
      {children}
      <SideKey
        label="Poista"
        shape="cell"
        look="quiet"
        mirrored={mirrored}
        Icon={DeleteIcon}
        iconSize={26}
        style={centeredAt(mirrored ? right : left, 'cell')}
        onAction={onDelete}
        onLongPress={onClear}
        disabled={disabled}
      />
      <SideKey
        label="OK"
        shape="cell"
        look="edged"
        mirrored={mirrored}
        Icon={CheckIcon}
        iconSize={28}
        style={centeredAt(mirrored ? left : right, 'cell')}
        onAction={onSubmit}
        disabled={disabled}
      />
      <SideKey
        label="Sekoita"
        shape="smallCell"
        look="quiet"
        mirrored={mirrored}
        Icon={ShuffleIcon}
        iconSize={20}
        style={centeredAt(below, 'smallCell')}
        onAction={onShuffle}
        disabled={disabled}
      />
    </div>
  );
}
