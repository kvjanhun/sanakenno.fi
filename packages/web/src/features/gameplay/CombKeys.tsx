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
 * center, and a smaller shuffle between delete and the letter below it. The other way round for the
 * left hand.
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
  const acceptBorder = useDisplaySettingsStore((s) => s.acceptBorder);
  const deleteBorder = useDisplaySettingsStore((s) => s.deleteBorder);
  const { left, right, lowerLeft, lowerRight } = COMB_KEY_CENTERS;
  return (
    <div className="comb-keys relative mx-auto h-[264px] w-[264px]" data-testid="comb-keys">
      {children}
      <SideKey
        label="Poista"
        shape="cell"
        look="quiet"
        border={deleteBorder && 'var(--color-time-red-fill)'}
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
        look="quiet"
        border={acceptBorder && 'var(--color-time-green-fill)'}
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
        style={centeredAt(mirrored ? lowerRight : lowerLeft, 'smallCell')}
        onAction={onShuffle}
        disabled={disabled}
      />
    </div>
  );
}
