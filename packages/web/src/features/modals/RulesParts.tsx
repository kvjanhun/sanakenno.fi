import type { ComponentType, ReactNode } from 'react';
import {
  AndroidIcon,
  BookOpenIcon,
  ChevronDownIcon,
  CommandIcon,
  CornerDownLeftIcon,
  DeleteIcon,
  DownloadIcon,
  EllipsisVerticalIcon,
  HexagonIcon,
  KeyboardIcon,
  LaptopIcon,
  LinkIcon,
  ListChecksIcon,
  MonitorDownIcon,
  RefreshCwIcon,
  RepeatIcon,
  RulerIcon,
  ShareIcon,
  SpaceIcon,
  SquarePlusIcon,
  TabletSmartphoneIcon,
  WifiOffIcon,
  type IconProps,
} from '../gameplay/icons.js';
import { IconTile, type FlatIconName } from '../theme/ColorIcon.js';
import { useColorIcons } from '../theme/useDisplaySettingsStore.js';
import { Collapsible } from './Collapsible.js';

const KOTUS_WORDLIST_URL =
  'https://kotus.fi/sanakirjat/kielitoimiston-sanakirja/nykysuomen-sana-aineistot/nykysuomen-sanalista';

type Icon = ComponentType<IconProps>;

/** The filled centre cell of the honeycomb. */
export function CenterHexagonIcon(props: IconProps): React.JSX.Element {
  return (
    <HexagonIcon
      {...props}
      className="fill-current"
      style={{ ...props.style, color: 'var(--color-center)' }}
    />
  );
}

/** A section of the rules. A collapsible one starts closed and then shows only its heading. */
export function RulesCard({
  id,
  icon,
  flat,
  title,
  collapsible = false,
  children,
}: {
  id: string;
  icon: Icon;
  flat: FlatIconName;
  title: string;
  collapsible?: boolean;
  children: ReactNode;
}): React.JSX.Element {
  const style = { backgroundColor: 'var(--color-bg-secondary)' };
  const heading = (
    <>
      <IconTile
        line={icon}
        flat={flat}
        background="var(--color-action)"
        color="var(--color-on-action)"
        strokeWidth={2.5}
      />
      <h3 id={id} className="m-0 text-[15px] font-bold leading-tight">
        {title}
      </h3>
    </>
  );

  if (!collapsible) {
    return (
      <section aria-labelledby={id} className="rounded-xl p-3" style={style}>
        <div className="flex items-center gap-2.5 mb-2.5">{heading}</div>
        {children}
      </section>
    );
  }
  return (
    // A named group, because an open section must not turn the chevrons of the rows inside it
    <details className="group/section rounded-xl" style={style}>
      <summary className="flex items-center gap-2.5 rounded-xl p-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden transition-opacity hover:opacity-85 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-link)]">
        {heading}
        <ChevronDownIcon
          size={14}
          strokeWidth={2.5}
          className="ml-auto mr-1 shrink-0 transition-transform duration-150 group-open/section:rotate-180 text-[var(--color-text-secondary)] group-open/section:text-[var(--color-link)]"
        />
      </summary>
      <div className="collapsible-content px-3 pb-3">{children}</div>
    </details>
  );
}

/** The other cells of the honeycomb, the bullets that go with color icons. */
export function OuterHexagonIcon(props: IconProps): React.JSX.Element {
  return (
    <HexagonIcon
      {...props}
      className="fill-current"
      style={{ ...props.style, color: 'var(--color-mark-open)' }}
    />
  );
}

/** Icon beside a short text whose key term is bold. */
export function IconRow({
  icon: Icon,
  size = 16,
  children,
}: {
  icon: Icon;
  size?: number;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className="w-7 h-[1.375em] flex items-center justify-center shrink-0"
        style={{ color: 'var(--color-icon)' }}
      >
        <Icon size={size} style={{ marginLeft: 0 }} />
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** A rule of the game: a line icon, or a cell of the honeycomb with color icons. */
export function RuleRow({
  icon,
  children,
}: {
  icon: Icon;
  children: ReactNode;
}): React.JSX.Element {
  const inColor = useColorIcons();
  const hexagon = icon === CenterHexagonIcon ? icon : OuterHexagonIcon;
  return (
    <IconRow icon={inColor ? hexagon : icon} size={inColor ? 13 : 16}>
      {children}
    </IconRow>
  );
}

export function IconRows({ children }: { children: ReactNode }): React.JSX.Element {
  return <ul className="space-y-2 pl-0 m-0 list-none">{children}</ul>;
}

/** What on the left, value or key on the right. */
export function SplitRow({
  label,
  value,
}: {
  label: ReactNode;
  value: ReactNode;
}): React.JSX.Element {
  return (
    <div
      className="flex items-center justify-between gap-3 py-1.5 border-b first:pt-0 last:border-b-0 last:pb-0"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <dt>{label}</dt>
      <dd className="m-0 shrink-0">{value}</dd>
    </div>
  );
}

export function PointsBadge({
  pangram = false,
  children,
}: {
  pangram?: boolean;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold tabular-nums"
      style={{
        backgroundColor: pangram ? 'var(--color-points-pangram)' : 'var(--color-points)',
        color: pangram ? 'var(--color-on-word-pangram)' : undefined,
      }}
    >
      {children}
    </span>
  );
}

/** Numbered install steps. */
export function Steps({ steps }: { steps: readonly ReactNode[] }): React.JSX.Element {
  return (
    <ol role="list" className="space-y-2 pl-0 m-0 list-none">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2">
          <span
            className="w-[1.375em] h-[1.375em] rounded-full flex items-center justify-center shrink-0 text-[13px] leading-none"
            style={{
              backgroundColor: 'var(--color-badge)',
            }}
          >
            <span className="text-[11px] font-bold">{i + 1}</span>
          </span>
          <span className="min-w-0">{step}</span>
        </li>
      ))}
    </ol>
  );
}

export function Strong({ children }: { children: ReactNode }): React.JSX.Element {
  return <strong className="font-bold">{children}</strong>;
}

/** Browser button or menu item, with the icon the browser shows for it. */
export function BrowserItem({
  icon: Icon,
  children,
}: {
  icon?: Icon;
  children?: string;
}): React.JSX.Element {
  return (
    <strong className="font-bold whitespace-nowrap">
      {children}
      {Icon && (
        <Icon
          size={15}
          className={`inline-block align-[-0.2em] ${children ? 'ml-1' : ''}`}
          style={{ color: 'var(--color-icon)' }}
        />
      )}
    </strong>
  );
}

/** Keyboard key showing its icon, or its label when it has no icon. */
export function Key({ label, icon: Icon }: { label: string; icon?: Icon }): React.JSX.Element {
  return (
    // `relative` keeps the sr-only text inside the scrolling modal body.
    <kbd
      className="relative inline-flex items-center justify-center min-w-9 h-8 px-2 rounded-md border font-sans text-sm font-bold leading-none bg-[var(--color-raised)]"
      style={{ borderColor: 'var(--color-outline)' }}
    >
      {Icon ? (
        <>
          <Icon size={20} strokeWidth={2.25} />
          <span className="sr-only">{label}</span>
        </>
      ) : (
        label
      )}
    </kbd>
  );
}

/** What counts as a word. The same in both games. */
export function WordRules(): React.JSX.Element {
  return (
    <RulesCard id="rules-words" icon={ListChecksIcon} flat="rules" title="Pelin säännöt">
      <IconRows>
        <RuleRow icon={CenterHexagonIcon}>
          Käytä vain kennon kirjaimia. <Strong>Keskimmäinen kirjain</Strong> on pakollinen.
        </RuleRow>
        <RuleRow icon={RulerIcon}>
          Sanassa on oltava <Strong>vähintään 4 kirjainta</Strong>.
        </RuleRow>
        <RuleRow icon={RepeatIcon}>
          <Strong>Samaa kirjainta</Strong> voi käyttää monta kertaa.
        </RuleRow>
        <RuleRow icon={BookOpenIcon}>
          Sanan on oltava <Strong>perusmuodossa</Strong> ja löydyttävä{' '}
          <a
            href={KOTUS_WORDLIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2"
            style={{
              color: 'var(--color-text-primary)',
              textDecorationColor: 'var(--color-link)',
            }}
          >
            Kotuksen sanalistasta
          </a>
          .
        </RuleRow>
        <RuleRow icon={LinkIcon}>
          <Strong>Yhdyssanatkin</Strong> kelpaavat. Yhdysviivan voi jättää pois:{' '}
          <span className="font-semibold whitespace-nowrap">palo-ovi</span> ja{' '}
          <span className="font-semibold">paloovi</span> ovat molemmat hyväksyttäviä.
        </RuleRow>
      </IconRows>
    </RulesCard>
  );
}

/** Installing the app and playing with a keyboard. The same in both games. */
export function GeneralRules({
  hasArchive = true,
}: {
  /** Whether the game has an archive to mention. */
  hasArchive?: boolean;
}): React.JSX.Element {
  return (
    <>
      <RulesCard
        id="rules-app"
        icon={DownloadIcon}
        flat="multiple-devices"
        title="Asenna sovelluksena"
        collapsible
      >
        <p className="m-0 mb-2">Asenna Sanakenno laitteellesi.</p>
        <div className="space-y-1.5">
          <Collapsible icon={TabletSmartphoneIcon} title="iPhone ja iPad" group="install-device">
            <Steps
              steps={[
                <>
                  Avaa sanakenno.fi <Strong>Safarissa</Strong>.
                </>,
                <>
                  Paina <BrowserItem icon={ShareIcon}>Jaa</BrowserItem>. Jos painiketta ei näy,
                  paina ensin{' '}
                  {/* `relative` keeps the sr-only text inside the scrolling modal body. */}
                  <strong className="relative font-bold">
                    <span aria-hidden="true">•••</span>
                    <span className="sr-only">kolmen pisteen painiketta</span>
                  </strong>
                  .
                </>,
                <>
                  Valitse <BrowserItem icon={SquarePlusIcon}>Lisää Koti-valikkoon</BrowserItem>.
                </>,
              ]}
            />
          </Collapsible>
          <Collapsible icon={AndroidIcon} title="Android" group="install-device">
            <Steps
              steps={[
                <>
                  Avaa sanakenno.fi <Strong>Chromessa</Strong>.
                </>,
                <>
                  Avaa selaimen valikko <BrowserItem icon={EllipsisVerticalIcon} />.
                </>,
                <>
                  Valitse <BrowserItem>Asenna</BrowserItem> tai{' '}
                  <BrowserItem>Lisää aloitusnäytölle</BrowserItem>.
                </>,
              ]}
            />
          </Collapsible>
          <Collapsible icon={LaptopIcon} title="Tietokone" group="install-device">
            <dl className="m-0 space-y-2">
              <div>
                <dt className="font-bold">Chrome ja Edge</dt>
                <dd className="m-0">
                  Klikkaa osoitepalkin asennuskuvaketta <BrowserItem icon={MonitorDownIcon} />.
                </dd>
              </div>
              <div>
                <dt className="font-bold">Safari (Mac)</dt>
                <dd className="m-0">
                  Klikkaa <BrowserItem icon={ShareIcon}>Jaa</BrowserItem> ja valitse{' '}
                  <BrowserItem>Lisää Dockiin</BrowserItem>.
                </dd>
              </div>
            </dl>
          </Collapsible>
        </div>
        <div className="mt-3">
          <IconRows>
            <IconRow icon={WifiOffIcon}>
              <span className="block font-bold">Ilman verkkoyhteyttä</span>
              Voit pelata päivän kennoa, jos olet jo avannut sen.{' '}
              {hasArchive ? 'Arkisto, uudet kennot' : 'Uudet kennot'} ja synkronointi vaativat
              yhteyden.
            </IconRow>
            <IconRow icon={RefreshCwIcon}>
              <span className="block font-bold">Eikö edistymisesi näy sovelluksessa?</span>
              Luo selaimessa yhdistämiskoodi kohdassa{' '}
              <span className="whitespace-nowrap">Asetukset › Synkronointi</span> ja syötä se
              sovelluksessa samaan paikkaan.
            </IconRow>
          </IconRows>
        </div>
      </RulesCard>

      <RulesCard
        id="rules-keyboard"
        icon={KeyboardIcon}
        flat="keyboard"
        title="Pelaa näppäimistöllä"
        collapsible
      >
        <dl className="m-0">
          <SplitRow label="Lähetä sana" value={<Key label="Enter" icon={CornerDownLeftIcon} />} />
          <SplitRow label="Sekoita kirjaimet" value={<Key label="Välilyönti" icon={SpaceIcon} />} />
          <SplitRow
            label="Poista kirjain"
            value={<Key label="Askelpalautin" icon={DeleteIcon} />}
          />
          <SplitRow
            label="Tyhjennä sana"
            value={
              <span className="inline-flex items-center gap-1">
                <Key label="Ctrl" />/<Key label="Command" icon={CommandIcon} />+
                <Key label="Askelpalautin" icon={DeleteIcon} />
              </span>
            }
          />
        </dl>
        <p className="m-0 mt-2.5">
          Kosketusnäytöllä tyhjennät sanan pitämällä <Strong>Poista</Strong>-painiketta pohjassa.
        </p>
      </RulesCard>
    </>
  );
}
