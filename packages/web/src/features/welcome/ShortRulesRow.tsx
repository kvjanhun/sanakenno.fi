import { HexagonIcon } from '../gameplay/icons.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { MenuRow } from '../modals/MenuRow.js';
import { pairIcons } from '../theme/ColorIcon.js';

const ShortRulesIcon = pairIcons(HexagonIcon, 'full-comb', 24);

/** Shows the welcome of the game on screen again, in place of the full rules. */
export function ShortRulesRow(): React.JSX.Element {
  return (
    <div
      className="mb-2.5 rounded-xl p-1.5"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
    >
      <MenuRow
        icon={ShortRulesIcon}
        label="Säännöt lyhyesti"
        onClick={() =>
          useUiStore.setState({ showRules: false, showWelcome: true, welcomeFromRules: true })
        }
      />
    </div>
  );
}
