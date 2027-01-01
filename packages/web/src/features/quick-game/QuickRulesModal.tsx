import {
  EyeIcon,
  ListChecksIcon,
  RepeatIcon,
  SparklesIcon,
  TrophyIcon,
  ZapIcon,
} from '../gameplay/icons.js';
import { ModalShell } from '../modals/ModalShell.js';
import { SideBySide } from '../modals/SideBySide.js';
import { ShortRulesRow } from '../welcome/ShortRulesRow.js';
import { NextPuzzleCountdown } from '../modals/NextPuzzleCountdown.js';
import {
  GeneralRules,
  IconRows,
  PointsBadge,
  RuleRow,
  RulesCard,
  SplitRow,
  Strong,
  WordRules,
} from '../modals/RulesParts.js';

/** The rules of Pikakenno. What counts as a word is the same as in Sanakenno. */
export function QuickRulesModal({
  show,
  hasArchive,
  onClose,
}: {
  show: boolean;
  hasArchive: boolean;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <ModalShell
      show={show}
      title="Pikakennon ohjeet"
      titleId="quick-rules-modal-title"
      onClose={onClose}
      headerMeta={<NextPuzzleCountdown active={show} />}
    >
      <div className="text-[13px] leading-snug" style={{ color: 'var(--color-text-primary)' }}>
        <ShortRulesRow />
        <SideBySide
          gap="gap-2.5"
          first={
            <>
              <WordRules />

              <RulesCard id="quick-rules-time" icon={ZapIcon} flat="clock" title="Aika">
                <dl className="m-0">
                  <SplitRow label="Alussa" value={<PointsBadge>1 min</PointsBadge>} />
                  <SplitRow label="Löydetty sana" value={<PointsBadge>+5 s</PointsBadge>} />
                  <SplitRow
                    label={
                      <>
                        <Strong>Pangrammi</Strong> eli kaikki 5 kirjainta
                      </>
                    }
                    value={<PointsBadge pangram>+15 s</PointsBadge>}
                  />
                </dl>
                <p className="m-0 mt-2.5">
                  Kello pysähtyy ja kirjaimet peittyvät, kun poistut pelistä tai avaat valikon.
                </p>
              </RulesCard>
            </>
          }
          second={
            <>
              <RulesCard id="quick-rules-scoring" icon={TrophyIcon} flat="rating" title="Pisteytys">
                <dl className="m-0">
                  <SplitRow label="4 kirjaimen sana" value={<PointsBadge>1 p</PointsBadge>} />
                  <SplitRow label="Pidempi sana" value={<PointsBadge>1 p / kirjain</PointsBadge>} />
                  <SplitRow label="Pangrammi" value={<PointsBadge pangram>+7 p</PointsBadge>} />
                </dl>
              </RulesCard>

              <RulesCard
                id="quick-rules-day"
                icon={ListChecksIcon}
                flat="planner"
                title="Päivän peli"
              >
                <IconRows>
                  <RuleRow icon={ListChecksIcon}>
                    Uusi Pikakenno ilmestyy <Strong>joka päivä</Strong> keskiyöllä.
                  </RuleRow>
                  <RuleRow icon={RepeatIcon}>
                    Sinulla on <Strong>kolme yritystä</Strong> päivässä. Paras tuloksesi jää
                    voimaan.
                  </RuleRow>
                  <RuleRow icon={EyeIcon}>
                    Näet sanat <Strong>kolmannen yrityksen</Strong> jälkeen tai kun{' '}
                    <Strong>paljastat vastaukset</Strong>. Päivän tulos lukittuu, ja voit pelata
                    samaa kennoa harjoitukseksi.
                  </RuleRow>
                </IconRows>
              </RulesCard>

              {hasArchive && (
                <RulesCard
                  id="quick-rules-bonus"
                  icon={SparklesIcon}
                  flat="sparkles"
                  title="Lisäsanat"
                  collapsible
                >
                  <p className="m-0">
                    Lisäsanat näkyvät löydettyjen sanojen joukossa (n/N), ja voit näyttää tai
                    piilottaa ne listan napista. Lisäsanoilla on oma yhteenveto ja oma saavutus,
                    eivätkä ne anna lisäaikaa tai vaikuta pelin pisteisiin, tasoon tai päivän
                    tulokseen. Harjoituspelien lisäsanoja ei tallenneta.
                  </p>
                </RulesCard>
              )}

              <GeneralRules hasArchive={hasArchive} />
            </>
          }
        />
      </div>
    </ModalShell>
  );
}
