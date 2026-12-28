export interface ShareCopiedProps {
  show: boolean;
  /** Start from the left edge of the key, for a key at the edge of the screen. */
  alignLeft?: boolean;
}

/** "Kopioitu!" under the share key. The parent must be positioned. */
export function ShareCopied({ show, alignLeft = false }: ShareCopiedProps): React.JSX.Element {
  return (
    <div role="status">
      {show && (
        <div
          className="text-xs font-medium"
          style={{
            position: 'absolute',
            top: '100%',
            left: alignLeft ? 0 : '50%',
            transform: alignLeft ? undefined : 'translateX(-50%)',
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
