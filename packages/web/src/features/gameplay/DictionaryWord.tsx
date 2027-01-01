import type { CSSProperties, ReactNode } from 'react';
import { buildKotusUrl, getCanonicalLemma } from '@sanakenno/shared';

export interface DictionaryWordProps {
  word: string;
  /** False for custom words, which have no Kotus entry to open. */
  hasEntry: boolean;
  className?: string;
  /** Extra classes for hover/focus affordances that only make sense on a link. */
  linkClassName?: string;
  style?: CSSProperties;
  showTitle?: boolean;
  /** Marks an already found word that was submitted again, so that its row can scroll to it. */
  refound?: boolean;
  /** Marks a supporter bonus word rendered inline alongside regular found words. */
  bonus?: boolean;
  children: ReactNode;
}

/** Render a word as a Kotus dictionary link, or as plain text when Kotus has no entry for it. */
export function DictionaryWord({
  word,
  hasEntry,
  className = '',
  linkClassName = '',
  style,
  showTitle = false,
  refound,
  bonus,
  children,
}: DictionaryWordProps): React.JSX.Element {
  if (!hasEntry) {
    return (
      <span
        data-refound={refound || undefined}
        data-bonus={bonus || undefined}
        className={className}
        style={style}
      >
        {children}
      </span>
    );
  }

  const label = `Avaa sanan "${getCanonicalLemma(word)}" määritelmä Kotuksessa`;
  return (
    <a
      data-refound={refound || undefined}
      data-bonus={bonus || undefined}
      href={buildKotusUrl(word)}
      target="_blank"
      rel="noopener noreferrer"
      title={showTitle ? label : undefined}
      aria-label={label}
      className={`${className} ${linkClassName}`.trim()}
      style={{ ...style, textDecoration: 'none' }}
    >
      {children}
    </a>
  );
}
