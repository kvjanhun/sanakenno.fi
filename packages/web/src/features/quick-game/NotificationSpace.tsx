import { AnnouncementBanner } from '../gameplay/AnnouncementBanner.js';

/** The height of what is above the space, so that it has the same place in the game and its result. */
export const TOP_CLASS = 'h-[60px] mb-2';

/** An empty space of the banner's height, so that a banner neither covers nor moves anything. */
export function NotificationSpace(): React.JSX.Element {
  return (
    <div className="@container relative z-10 h-[56px]" data-testid="notification-space">
      {/* The banner hangs a little below its anchor */}
      <div className="absolute inset-x-0 -top-[0.35rem]">
        <AnnouncementBanner />
      </div>
    </div>
  );
}
