import { useDisplaySettingsStore } from '../theme/useDisplaySettingsStore.js';
import { ControlButton } from './ControlButton.js';
import { CheckIcon, DeleteIcon, ShareIcon, ShuffleIcon } from './icons.js';
import { ShareCopied } from './ShareCopied.js';
import { usePhoneLandscape } from './usePhoneLandscape.js';
import { usePreventTouch } from './usePressAction.js';

export interface GameControlsProps {
  onDelete: () => void;
  onClear: () => void;
  onShuffle: () => void;
  /** Left out when there is nothing to share yet, and then there is no share key. */
  onShare?: () => void;
  shareCopied?: boolean;
  onSubmit: () => void;
  disabled?: boolean;
}

/** The keys in a row below the honeycomb ("Kennon alla"), in reverse order for the left hand. */
export function GameControls({
  onDelete,
  onClear,
  onShuffle,
  onShare,
  shareCopied = false,
  onSubmit,
  disabled = false,
}: GameControlsProps): React.JSX.Element {
  const ref = usePreventTouch<HTMLDivElement>();
  const landscape = usePhoneLandscape();
  const leftHanded = useDisplaySettingsStore((s) => s.leftHanded);
  const keys = [
    <ControlButton
      key="delete"
      label="Poista"
      variant="neutral"
      Icon={DeleteIcon}
      className="w-20 h-11"
      onAction={onDelete}
      onLongPress={onClear}
      disabled={disabled}
    />,
    <ControlButton
      key="shuffle"
      label="Sekoita"
      variant="neutral"
      Icon={ShuffleIcon}
      className="w-12 h-11"
      onAction={onShuffle}
      disabled={disabled}
    />,
    onShare && (
      <div key="share" style={{ position: 'relative' }}>
        <ControlButton
          label="Jaa"
          variant="neutral"
          Icon={ShareIcon}
          className="w-12 h-11"
          onAction={onShare}
        />
        <ShareCopied show={shareCopied} above={landscape} />
      </div>
    ),
    <ControlButton
      key="ok"
      label="OK"
      variant="accent"
      Icon={CheckIcon}
      className="w-20 h-11"
      onAction={onSubmit}
      disabled={disabled}
    />,
  ];
  return (
    <div
      ref={ref}
      className="flex items-center justify-center gap-2.5 sm:gap-3"
      style={{ touchAction: 'none' }}
    >
      {leftHanded ? keys.reverse() : keys}
    </div>
  );
}
