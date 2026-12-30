export interface ShareCopiedProps {
  show: boolean;
  /** The edge of the key to start from, for a key at that edge of the screen. */
  align?: 'left' | 'center' | 'right';
  /** Above the key, for a key at the bottom of the screen. */
  above?: boolean;
}

/** "Kopioitu!" under or above the share key. The parent must be positioned. */
export function ShareCopied({
  show,
  align = 'center',
  above = false,
}: ShareCopiedProps): React.JSX.Element {
  return (
    <div role="status">
      {show && (
        <div
          className="text-xs font-medium"
          style={{
            position: 'absolute',
            ...(above
              ? { bottom: '100%', marginBottom: '0.5rem' }
              : { top: '100%', marginTop: '0.5rem' }),
            ...(align === 'center'
              ? { left: '50%', transform: 'translateX(-50%)' }
              : { [align]: 0 }),
            zIndex: 20,
            background: 'var(--color-bg-primary)',
            border: 'var(--border-width) solid var(--color-border)',
            borderRadius: '6px',
            padding: '0.2rem 0.6rem',
            color: 'var(--color-text-primary)',
            boxShadow: '0 2px 8px rgb(0 0 0 / 0.15)',
            whiteSpace: 'nowrap',
          }}
        >
          Kopioitu!
        </div>
      )}
    </div>
  );
}
