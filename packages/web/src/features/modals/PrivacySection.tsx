import { ShieldIcon } from '../gameplay/icons.js';
import { pairIcons } from '../theme/ColorIcon.js';
import { Collapsible } from './Collapsible.js';

const PrivacyIcon = pairIcons(ShieldIcon, 'data-protection', 24);

/**
 * Collapsible privacy and data management disclosure tile for SettingsModal.
 * Informs users about GDPR data controller info, transit logging in Resend,
 * localStorage usage, and erasure rights.
 */
export function PrivacySection(): React.JSX.Element {
  return (
    <Collapsible icon={PrivacyIcon} title="Tietosuoja ja evästeet">
      <div
        className="space-y-2.5 text-[11px] leading-relaxed"
        style={{ color: 'var(--color-text-primary)' }}
      >
        <div>
          <h3
            className="font-semibold m-0 text-[11.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Rekisterinpitäjä ja tarkoitus
          </h3>
          <p className="m-0 mt-0.5">
            Sanakenno on voittoa tavoittelematon avoimen lähdekoodin sanapeli. Tietoja käsitellään
            ainoastaan pelitilanteen tallentamiseen ja synkronoimiseen laitteidesi välillä.
          </p>
        </div>

        <div>
          <h3
            className="font-semibold m-0 text-[11.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Sähköpostit ja Resend-palvelu
          </h3>
          <p className="m-0 mt-0.5">
            Jos pyydät yhdistämislinkin sähköpostiisi, osoite välitetään Resend-sähköpostipalvelun
            kautta. Sähköpostiosoitteita ei tallenneta Sanakennon tietokantaan. Resend säilyttää
            viestin sisällön ja tekniset lähetyslokit enintään 30 päivää toimituksen varmistusta ja
            vikatilanteiden selvitystä varten, minkä jälkeen tiedot poistetaan automaattisesti.{' '}
            <a
              href="https://resend.com/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:opacity-80"
              style={{ color: 'var(--color-link)' }}
            >
              Resendin tietosuojaseloste
            </a>
            .
          </p>
        </div>

        <div>
          <h3
            className="font-semibold m-0 text-[11.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Selaimen paikallinen muisti (localStorage)
          </h3>
          <p className="m-0 mt-0.5">
            Pelin edistyminen, sanalöydöt, tilastot ja ulkoasuasetukset tallennetaan selaimesi
            paikalliseen muistiin (localStorage). Sivusto ei käytä markkinointi- tai
            seurantaevästeitä.
          </p>
        </div>

        <div>
          <h3
            className="font-semibold m-0 text-[11.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Tietojen poisto ja omat oikeutesi
          </h3>
          <p className="m-0 mt-0.5">
            Voit milloin tahansa poistaa kaikki paikalliset tietosi käyttämällä synkronointivalikon
            toimintoa &quot;Nollaa tämän laitteen pelitiedot&quot; tai tyhjentämällä selaimesi
            sivustokohtaiset tiedot.
          </p>
        </div>
      </div>
    </Collapsible>
  );
}
