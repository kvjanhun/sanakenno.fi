import { APP_VERSION } from '@sanakenno/shared';
import { ExternalLinkIcon, HelpCircleIcon, LinkIcon } from '../gameplay/icons.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { ModalShell } from './ModalShell.js';
import { SideBySide } from './SideBySide.js';

export const SUPPORT_CONTACT_URL = 'https://erez.ac/contact';

export interface SupportModalProps {
  show: boolean;
  onClose: () => void;
  onBack?: () => void;
  backLabel?: string;
  onOpenSync?: () => void;
}

/**
 * Support and feedback modal linking players to the external contact page (`https://erez.ac/contact`).
 */
export function SupportModal({
  show,
  onClose,
  onBack,
  backLabel = 'Takaisin',
  onOpenSync,
}: SupportModalProps): React.JSX.Element {
  return (
    <ModalShell
      show={show}
      title="Tuki ja palaute"
      titleId="support-modal-title"
      onClose={onClose}
      onBack={onBack}
      backLabel={backLabel}
      headerMeta={
        <span
          className="font-mono text-xs font-medium tabular-nums px-2 py-0.5 rounded-md border"
          style={{
            backgroundColor: 'var(--color-chip)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          {APP_VERSION}
        </span>
      }
    >
      <SideBySide
        gap="gap-3"
        first={
          <div
            className="p-3 rounded-xl flex flex-col gap-3"
            style={{ backgroundColor: 'var(--color-bg-secondary)' }}
          >
            <div className="flex items-center gap-2">
              <ColorIcon
                line={HelpCircleIcon}
                flat="support"
                size={16}
                colorSize={22}
                style={{ color: 'var(--color-link)' }}
              />
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Ota yhteyttä
              </h3>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
              Huomasitko vian pelissä, haluatko ehdottaa sanaa tai onko sinulla kysyttävää
              tukijaeduista tai maksamisesta? Lähetä viesti osoitteessa erez.ac/contact.
            </p>
            <a
              href={SUPPORT_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="support-contact-link"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold no-underline transition-opacity hover:opacity-90 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]"
              style={{
                backgroundColor: 'var(--color-action)',
                color: 'var(--color-on-action)',
              }}
            >
              <span>Avaa yhteydenottosivu</span>
              <ExternalLinkIcon size={13} className="shrink-0" />
            </a>
          </div>
        }
        second={
          <div
            className="p-3 rounded-xl flex flex-col gap-3"
            style={{ backgroundColor: 'var(--color-bg-secondary)' }}
          >
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Vinkit ennen viestiä
            </h3>
            <ul
              className="list-disc pl-4 flex flex-col gap-1.5 text-xs leading-snug marker:text-[var(--color-text-tertiary)]"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <li>
                Virheraporteissa kannattaa mainita pelin versio{' '}
                <span className="font-mono font-semibold">{APP_VERSION}</span> sekä käyttämäsi laite
                ja selain.
              </li>
              <li>Tukijaedut ja pelitilanne siirtyvät toiselle laitteelle synkronoinnin avulla.</li>
            </ul>
            {onOpenSync && (
              <button
                type="button"
                onClick={onOpenSync}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--color-raised)',
                  borderColor: 'var(--color-outline)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <ColorIcon
                  line={LinkIcon}
                  flat="multiple-devices"
                  size={13}
                  colorSize={19}
                  style={{ color: 'var(--color-icon)' }}
                />
                <span>Avaa synkronointi</span>
              </button>
            )}
          </div>
        }
      />
    </ModalShell>
  );
}
