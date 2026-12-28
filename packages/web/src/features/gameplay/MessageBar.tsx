export interface MessageBarProps {
  message: string;
  type: 'ok' | 'error' | 'special';
  secondaryMessage?: string;
  secondaryType?: 'ok' | 'error' | 'special';
}

function Chip({
  text,
  type,
}: {
  text: string;
  type: 'ok' | 'error' | 'special';
}): React.JSX.Element {
  return (
    <span
      data-type={type}
      className="message-chip"
      style={{
        background: `var(--color-message-${type})`,
        color: `var(--color-on-message-${type})`,
      }}
    >
      {text}
    </span>
  );
}

/** Immediate word-submission feedback bar rendered below WordInput. */
export function MessageBar({
  message,
  type,
  secondaryMessage,
  secondaryType = 'ok',
}: MessageBarProps): React.JSX.Element {
  const visible = !!(message || secondaryMessage);
  return (
    <div
      className="flex justify-center items-center gap-2 text-sm font-semibold min-h-[1.5rem] transition-opacity duration-300"
      style={{ opacity: visible ? 1 : 0 }}
      role="status"
      aria-live="polite"
      data-testid="message-bar"
    >
      {message ? <Chip text={message} type={type} /> : null}
      {secondaryMessage ? <Chip text={secondaryMessage} type={secondaryType} /> : null}
      {!visible && '\u00A0'}
    </div>
  );
}
