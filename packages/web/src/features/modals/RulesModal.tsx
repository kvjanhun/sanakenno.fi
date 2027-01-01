import { BulbIcon, EyeIcon, Grid3x3Icon, SparklesIcon, TrophyIcon } from '../gameplay/icons.js';
import { ColorIcon } from '../theme/ColorIcon.js';
import { ShortRulesRow } from '../welcome/ShortRulesRow.js';
import { ModalShell } from './ModalShell.js';
import { SideBySide } from './SideBySide.js';
import { NextPuzzleCountdown } from './NextPuzzleCountdown.js';
import {
  GeneralRules,
  IconRows,
  PointsBadge,
  RuleRow,
  RulesCard,
  SplitRow,
  Strong,
  WordRules,
} from './RulesParts.js';

export interface RulesModalProps {
  show: boolean;
  hasBonusWords?: boolean;
  onClose: () => void;
}

/**
 * Render a modal overlay presenting the Finnish game rules, app install steps and keyboard keys.
 */
export function RulesModal({
  show,
  hasBonusWords = false,
  onClose,
}: RulesModalProps): React.JSX.Element {
  return (
    <ModalShell
      show={show}
      title="Peliohjeet"
      titleId="rules-modal-title"
      onClose={onClose}
      headerMeta={<NextPuzzleCountdown active={show} />}
    >
      <div className="text-[13px] leading-snug" style={{ color: 'var(--color-text-primary)' }}>
        <ShortRulesRow />
        <SideBySide
          gap="gap-2.5"
          first={<WordRules />}
          second={
            <>
              <RulesCard id="rules-scoring" icon={TrophyIcon} flat="rating" title="Pisteytys">
                <dl className="m-0">
                  <SplitRow label="4 kirjaimen sana" value={<PointsBadge>1 p</PointsBadge>} />
                  <SplitRow label="Pidempi sana" value={<PointsBadge>1 p / kirjain</PointsBadge>} />
                  <SplitRow
                    label={
                      <>
                        <Strong>Pangrammi</Strong> eli kaikki 7 kirjainta
                      </>
                    }
                    value={
                      <PointsBadge pangram>
                        <ColorIcon
                          line={SparklesIcon}
                          flat="flash-on"
                          size={13}
                          colorSize={16}
                          style={{ color: 'var(--color-on-badge)' }}
                        />
                        +7 p
                      </PointsBadge>
                    }
                  />
                </dl>
              </RulesCard>
              <RulesCard id="rules-hints" icon={BulbIcon} flat="idea" title="Avut" collapsible>
                <IconRows>
                  <RuleRow icon={Grid3x3Icon}>
                    <span className="block font-bold">Matriisi</span>
                    Jäljellä olevien sanojen määrä alkukirjaimen ja pituuden mukaan.
                  </RuleRow>
                  <RuleRow icon={EyeIcon}>
                    <span className="block font-bold">Vihjeet</span>
                    Pangrammien alkukirjaimet ja pituudet sekä yleisimmät alkuparit ja päätteet.
                  </RuleRow>
                </IconRows>
              </RulesCard>

              {hasBonusWords && (
                <RulesCard
                  id="rules-bonus"
                  icon={SparklesIcon}
                  flat="sparkles"
                  title="Lisäsanat"
                  collapsible
                >
                  <p className="m-0">
                    Lisäsanat näkyvät löydettyjen sanojen joukossa (n/N), ja voit näyttää tai
                    piilottaa ne listan napista. Avut (Matriisi ja Vihjeet) koskevat vain pelin
                    varsinaisia sanoja. Voit jatkaa jäljellä olevien lisäsanojen etsimistä myös
                    Täyden kennon jälkeen. Lisäsanoilla on oma yhteenveto ja oma saavutus, eivätkä
                    ne vaikuta pelin pisteisiin, tasoon, apuihin tai putkeen.
                  </p>
                </RulesCard>
              )}

              <GeneralRules />
            </>
          }
        />
      </div>
    </ModalShell>
  );
}
