export interface ShareCopiedProps {
  show: boolean;
  /** The edge of the key to start from, for a key at that edge of the screen. */
  align?: 'left' | 'center' | 'right';
}

/** "Kopioitu!" under the share key. The parent must be positioned. */
export function ShareCopied({ show, align = 'center' }: ShareCopiedProps): React.JSX.Element {
  return (
    <div role="status">
      {show && (
        <div
          className="text-xs font-medium"
          style={{
            position: 'absolute',
            top: '100%',
            ...(align === 'center'
              ? { left: '50%', transform: 'translateX(-50%)' }
              : { [align]: 0 }),
            marginTop: '0.5rem',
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
