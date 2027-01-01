import { APP_VERSION } from '@sanakenno/shared';
import {
  ExternalLinkIcon,
  GitHubIcon,
  HeartIcon,
  HelpCircleIcon,
  HistoryIcon,
  ScaleIcon,
  UserRoundPenIcon,
} from '../gameplay/icons.js';
import { ColorIcon, pairIcons } from '../theme/ColorIcon.js';
import { Collapsible } from './Collapsible.js';
import { OPEN_LICENSES } from './licenses.js';
import { MenuRow } from './MenuRow.js';
import { PrivacySection } from './PrivacySection.js';

const SupporterIcon = pairIcons(HeartIcon, 'heart', 24);
const SupportIcon = pairIcons(HelpCircleIcon, 'support', 24);
const LicensesIcon = pairIcons(ScaleIcon, 'license', 24);
const VersionHistoryIcon = pairIcons(HistoryIcon, 'clock', 24);

export interface SettingsFooterCardProps {
  supporterUnlocked?: boolean;
  onOpenSupporter?: () => void;
  onOpenSupport?: () => void;
  onOpenVersionHistory?: () => void;
}

/**
 * Footer card of SettingsModal containing supporter, support, privacy, licenses, version history, and external links.
 */
export function SettingsFooterCard({
  supporterUnlocked = false,
  onOpenSupporter,
  onOpenSupport,
  onOpenVersionHistory,
}: SettingsFooterCardProps): React.JSX.Element {
  return (
    <div
      data-testid="settings-footer-card"
      className="p-2.5 rounded-xl flex flex-col gap-1.5"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
    >
      <MenuRow
        icon={SupporterIcon}
        label="Tue Sanakennoa"
        testId="open-supporter-button"
        onClick={onOpenSupporter}
        meta={
          supporterUnlocked ? (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
              style={{
                backgroundColor: 'var(--color-message-ok)',
                color: 'var(--color-on-message-ok)',
              }}
            >
              Aktiivinen
            </span>
          ) : undefined
        }
      />

      <MenuRow
        icon={SupportIcon}
        label="Tuki ja palaute"
        testId="open-support-button"
        onClick={onOpenSupport}
      />

      <PrivacySection />

      <Collapsible icon={LicensesIcon} title="Lisenssit">
        <div id="settings-licenses-panel" className="flex flex-col gap-2">
          <p className="text-[10px]" style={{ color: 'var(--color-text-primary)' }}>
            Sanakenno käyttää seuraavia avoimen lähdekoodin kirjastoja ja aineistoja:
          </p>
          <div className="flex flex-col gap-1">
            {OPEN_LICENSES.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between gap-4 py-1.5 border-b last:border-b-0"
                style={{
                  borderColor: 'color-mix(in srgb, var(--color-border) 40%, transparent)',
                }}
              >
                <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-1.5">
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[10.5px] hover:underline"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {entry.name}
                  </a>
                  <span className="text-[8.5px]" style={{ color: 'var(--color-text-primary)' }}>
                    {entry.copyright}
                  </span>
                </div>
                <span
                  className="font-mono text-[7.5px] font-bold tracking-wide shrink-0"
                  style={{ color: 'var(--color-link)' }}
                >
                  {entry.license}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Collapsible>

      <MenuRow
        icon={VersionHistoryIcon}
        label="Versiohistoria"
        testId="open-version-history-button"
        onClick={onOpenVersionHistory}
        meta={
          <span
            className="font-mono text-[11px] tabular-nums"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {APP_VERSION}
          </span>
        }
      />

      <div className="grid grid-cols-2 gap-1.5">
        <a
          href="https://erez.ac"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[13px] font-semibold no-underline transition-opacity hover:opacity-85 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
          style={{
            backgroundColor: 'var(--color-raised)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <ColorIcon
              line={UserRoundPenIcon}
              flat="web-page"
              size={16}
              colorSize={24}
              className="shrink-0"
              style={{ color: 'var(--color-icon)' }}
            />
            <span className="truncate">erez.ac</span>
          </span>
          <ExternalLinkIcon
            size={12}
            className="shrink-0"
            style={{ color: 'var(--color-text-secondary)' }}
          />
        </a>
        <a
          href="https://github.com/kvjanhun/sanakenno.fi"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[13px] font-semibold no-underline transition-opacity hover:opacity-85 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
          style={{
            backgroundColor: 'var(--color-raised)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <GitHubIcon size={16} className="shrink-0" style={{ color: 'var(--color-icon)' }} />
            <span className="truncate">GitHub</span>
          </span>
          <ExternalLinkIcon
            size={12}
            className="shrink-0"
            style={{ color: 'var(--color-text-secondary)' }}
          />
        </a>
      </div>
    </div>
  );
}
