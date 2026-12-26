import type { ReactNode } from 'react';
import { CheckIcon } from '../gameplay/icons.js';
import { ModalShell } from './ModalShell.js';
import { NextPuzzleCountdown } from './NextPuzzleCountdown.js';

const KOTUS_WORDLIST_URL =
  'https://kotus.fi/sanakirjat/kielitoimiston-sanakirja/nykysuomen-sana-aineistot/nykysuomen-sanalista';

export interface RulesModalProps {
  show: boolean;
  onClose: () => void;
}

function RulesCard({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <section
      aria-labelledby={id}
      className="rounded-xl px-3.5 py-3"
      style={{ backgroundColor: 'var(--color-bg-secondary)' }}
    >
      <h3 id={id} className="m-0 mb-2 text-[15px] font-bold leading-tight">
        {title}
      </h3>
      {children}
    </section>
  );
}

function RuleItem({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <li className="flex items-start gap-2">
      <span className="h-[1.375em] flex items-center shrink-0">
        <CheckIcon size={14} style={{ color: 'var(--color-accent)' }} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Two-column row separated by a hairline: what on the left, value or key on the right. */
function SplitRow({ label, value }: { label: ReactNode; value: ReactNode }): React.JSX.Element {
  return (
    <div
      className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 last:pb-0"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <dt>{label}</dt>
      <dd className="m-0 shrink-0 font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** Bold term with its explanation in regular weight underneath. */
function TermRow({ term, children }: { term: string; children: ReactNode }): React.JSX.Element {
  return (
    <div>
      <dt className="font-bold">{term}</dt>
      <dd className="m-0">{children}</dd>
    </div>
  );
}

/** Browser menu item quoted exactly as the browser shows it, kept on one line. */
function MenuItem({ children }: { children: string }): React.JSX.Element {
  return <span className="whitespace-nowrap">”{children}”</span>;
}

function Key({ label, children }: { label?: string; children: ReactNode }): React.JSX.Element {
  return (
    <kbd
      aria-label={label}
      className="inline-flex items-center justify-center min-w-[1.5rem] px-1.5 py-1 rounded-md border font-mono text-sm font-semibold leading-none bg-[var(--color-bg-primary)]"
      style={{ borderColor: 'var(--color-border)' }}
    >
      {children}
    </kbd>
  );
}

/**
 * Render a modal overlay presenting the Finnish game rules, app install steps and keyboard keys.
 */
export function RulesModal({ show, onClose }: RulesModalProps): React.JSX.Element {
  return (
    <ModalShell
      show={show}
      title="Pelin säännöt"
      titleId="rules-modal-title"
      onClose={onClose}
      headerMeta={<NextPuzzleCountdown active={show} />}
    >
      <div
        className="text-[13px] leading-snug space-y-2.5"
        style={{ color: 'var(--color-text-primary)' }}
      >
        <RulesCard id="rules-words" title="Mikä sana kelpaa?">
          <ul className="space-y-1.5 pl-0 m-0 list-none">
            <RuleItem>
              Sanassa on kennon <strong className="font-bold">keskimmäinen kirjain</strong>.
            </RuleItem>
            <RuleItem>
              Sanassa on <strong className="font-bold">vähintään 4 kirjainta</strong>.
            </RuleItem>
            <RuleItem>
              Sana koostuu vain kennon kirjaimista. Samaa kirjainta voi käyttää monta kertaa.
            </RuleItem>
            <RuleItem>
              Sana on perusmuodossa ja löytyy{' '}
              <a
                href={KOTUS_WORDLIST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
                style={{
                  color: 'var(--color-text-primary)',
                  textDecorationColor: 'var(--color-accent)',
                }}
              >
                Kotuksen sanalistasta
              </a>
              .
            </RuleItem>
            <RuleItem>
              Myös yhdyssanat kelpaavat. Yhdysviivan voi jättää pois:{' '}
              <strong className="font-bold whitespace-nowrap">palo-ovi</strong> tai{' '}
              <strong className="font-bold">paloovi</strong>.
            </RuleItem>
          </ul>
        </RulesCard>

        <RulesCard id="rules-scoring" title="Pisteet">
          <dl className="m-0 -mt-1.5">
            <SplitRow label="4 kirjaimen sana" value="1 p" />
            <SplitRow label="Pidempi sana" value="1 p / kirjain" />
            <SplitRow label="Pangrammi eli kaikki 7 kirjainta" value="+7 p" />
          </dl>
        </RulesCard>

        <RulesCard id="rules-hints" title="Avut">
          <dl className="m-0 space-y-2">
            <TermRow term="Matriisi">
              Näet, montako sanaa on jäljellä milläkin alkukirjaimella ja kuinka pitkiä ne ovat.
            </TermRow>
            <TermRow term="Vihjeet">
              Näet pangrammien alkukirjaimet ja pituudet sekä jäljellä olevien sanojen yleisimmät
              alkuparit ja päätteet.
            </TermRow>
          </dl>
        </RulesCard>

        <RulesCard id="rules-app" title="Pelaa sovelluksena">
          <p className="m-0 mb-2">
            Lisää Sanakenno laitteellesi, niin se avautuu omasta kuvakkeestaan kuin mikä tahansa
            sovellus.
          </p>
          <dl className="m-0 space-y-2">
            <TermRow term="iPhone ja iPad">
              Avaa Safarissa Jaa-valikko ja valitse <MenuItem>Lisää Koti-valikkoon</MenuItem>.
            </TermRow>
            <TermRow term="Android">
              Avaa Chromen valikko (⋮) ja valitse <MenuItem>Asenna</MenuItem> tai{' '}
              <MenuItem>Lisää aloitusnäytölle</MenuItem>.
            </TermRow>
            <TermRow term="Tietokone">
              Klikkaa Chromen tai Edgen osoitepalkin asennuskuvaketta. Macin Safarissa avaa
              Jaa-valikko ja valitse <MenuItem>Lisää Dockiin</MenuItem>.
            </TermRow>
          </dl>
          <dl
            className="m-0 mt-2.5 pt-2.5 border-t space-y-2"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <TermRow term="Pelaaminen ilman verkkoyhteyttä">
              Viimeksi avattuja kennoja voi pelata ilman yhteyttä. Uuden kennon lataaminen ja
              synkronointi vaativat yhteyden.
            </TermRow>
            <TermRow term="Eikö edistymisesi näy sovelluksessa?">
              Luo yhdistämiskoodi siinä selaimessa, jossa pelasit (Asetukset › Synkronointi), ja
              syötä se samassa kohdassa sovellukseen.
            </TermRow>
          </dl>
        </RulesCard>

        <RulesCard id="rules-keyboard" title="Pelaa näppäimistöllä">
          <dl className="m-0 -mt-1.5">
            <SplitRow label="Lähetä sana" value={<Key label="Enter">↵</Key>} />
            <SplitRow label="Sekoita kirjaimet" value={<Key label="Välilyönti">␣</Key>} />
            <SplitRow label="Poista kirjain" value={<Key label="Askelpalautin">⌫</Key>} />
            <SplitRow
              label="Tyhjennä sana"
              value={
                <span className="inline-flex items-center gap-1">
                  <Key>Ctrl</Key>/<Key label="Command">⌘</Key>+<Key label="Askelpalautin">⌫</Key>
                </span>
              }
            />
          </dl>
          <p className="m-0 mt-2">
            Kosketusnäytöllä tyhjennät sanan pitämällä Poista-painiketta pohjassa.
          </p>
        </RulesCard>
      </div>
    </ModalShell>
  );
}
