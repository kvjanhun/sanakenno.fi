import {
  EyeIcon,
  ListChecksIcon,
  RepeatIcon,
  ShareIcon,
  TrophyIcon,
  ZapIcon,
} from '../gameplay/icons.js';
import { ModalShell } from '../modals/ModalShell.js';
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
      <div
        className="text-[13px] leading-snug space-y-2.5"
        style={{ color: 'var(--color-text-primary)' }}
      >
        <RulesCard id="quick-rules-time" icon={ZapIcon} flat="clock" title="Aika">
          <dl className="m-0">
            <SplitRow label="Alussa" value={<PointsBadge>1:00</PointsBadge>} />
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

        <RulesCard id="quick-rules-day" icon={ListChecksIcon} flat="planner" title="Päivän peli">
          <IconRows>
            <RuleRow icon={ListChecksIcon}>
              Uusi Pikakenno ilmestyy <Strong>joka päivä</Strong> keskiyöllä.
            </RuleRow>
            <RuleRow icon={RepeatIcon}>
              Yritä <Strong>niin monta kertaa kuin haluat</Strong>. Päivän tulos on paras
              yrityksesi.
            </RuleRow>
            <RuleRow icon={EyeIcon}>
              <Strong>Vastausten paljastaminen</Strong> lukitsee päivän tuloksen. Sen jälkeen voit
              pelata samaa kennoa huviksesi.
            </RuleRow>
            <RuleRow icon={ShareIcon}>Jaettavassa tuloksessa näkyy myös yritystesi määrä.</RuleRow>
          </IconRows>
        </RulesCard>

        <WordRules />

        <RulesCard id="quick-rules-scoring" icon={TrophyIcon} flat="rating" title="Pisteytys">
          <dl className="m-0">
            <SplitRow label="4 kirjaimen sana" value={<PointsBadge>1 p</PointsBadge>} />
            <SplitRow label="Pidempi sana" value={<PointsBadge>1 p / kirjain</PointsBadge>} />
            <SplitRow label="Pangrammi" value={<PointsBadge pangram>+7 p</PointsBadge>} />
          </dl>
        </RulesCard>

        <GeneralRules hasArchive={hasArchive} />
      </div>
    </ModalShell>
  );
}
