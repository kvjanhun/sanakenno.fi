export interface SettingSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

/** A row with a switch for a setting that is on or off. */
export function SettingSwitch({
  label,
  description,
  checked,
  onChange,
}: SettingSwitchProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full min-h-9 flex items-center justify-between gap-3 p-0 bg-transparent border-none rounded-lg cursor-pointer text-left"
      style={{ color: 'var(--color-text-primary)' }}
    >
      <span className="min-w-0 text-[13px] leading-snug">
        <span className="block font-semibold">{label}</span>
        {description && <span className="block text-xs">{description}</span>}
      </span>
      <span
        aria-hidden="true"
        className="relative shrink-0 w-10 h-6 rounded-full transition-colors"
        style={{ backgroundColor: checked ? 'var(--color-link)' : 'var(--color-switch-off)' }}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform ${checked ? 'translate-x-4' : ''}`}
          style={{ backgroundColor: 'var(--color-switch-knob)' }}
        />
      </span>
    </button>
  );
}
