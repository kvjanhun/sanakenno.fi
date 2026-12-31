import type { ReactNode } from 'react';

const COLUMN =
  'contents phone-side:min-[640px]:flex phone-side:min-[640px]:min-w-0 phone-side:min-[640px]:flex-col phone-side:min-[640px]:gap-[inherit]';

/** The content of a screen in two parts, one below the other, or side by side on a phone on its side if it is wide enough. */
export function SideBySide({
  gap = 'gap-2',
  first,
  second,
}: {
  /** The space between all the items. */
  gap?: string;
  first: ReactNode;
  second: ReactNode;
}): React.JSX.Element {
  return (
    <div
      className={`flex flex-col phone-side:min-[640px]:grid phone-side:min-[640px]:grid-cols-2 phone-side:min-[640px]:items-start ${gap}`}
    >
      <div className={COLUMN}>{first}</div>
      <div className={COLUMN}>{second}</div>
    </div>
  );
}
