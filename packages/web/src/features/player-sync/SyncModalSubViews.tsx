import type { CSSProperties } from 'react';

export type SyncSubViewMode =
  'email' | 'sent' | 'confirmUnlink' | 'confirmRemoveOthers' | 'confirmReset';

/** The button that sends a field, while the field is empty. */
export const EMPTY_FIELD_ACTION_STYLE: CSSProperties = {
  backgroundColor: 'var(--color-action-empty)',
  color: 'var(--color-on-action-empty)',
  opacity: 'var(--opacity-action-empty)',
};

export interface SyncModalSubViewsProps {
  mode: SyncSubViewMode;
  emailInput: string;
  onEmailInputChange: (value: string) => void;
  error: string | null;
  isLoading: boolean;
  onReturnToOptions: () => void;
  onSendEmail: () => Promise<void>;
  onUnlink: (clearLocalProgress: boolean) => Promise<void>;
  onRemoveOthers: () => Promise<void>;
}

export function SyncModalSubViews({
  mode,
  emailInput,
  onEmailInputChange,
  error,
  isLoading,
  onReturnToOptions,
  onSendEmail,
  onUnlink,
  onRemoveOthers,
}: SyncModalSubViewsProps): React.JSX.Element {
  if (mode === 'email') {
    return (
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void onSendEmail();
        }}
        className="space-y-4 text-sm"
        style={{ color: 'var(--color-text-primary)' }}
      >
        <p style={{ color: 'var(--color-text-primary)' }}>
          Lähetämme yhdistämislinkin sähköpostiisi. Voit avata sen toisella laitteella jatkaaksesi
          peliäsi.
        </p>
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg text-sm font-medium"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              color: 'var(--color-error)',
            }}
          >
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <label
            htmlFor="sync-email-input"
            className="text-xs font-bold uppercase tracking-wider block"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Sähköpostiosoite
          </label>
          <input
            id="sync-email-input"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            placeholder="nimi@esimerkki.fi"
            value={emailInput}
            onChange={(e) => onEmailInputChange(e.target.value)}
            className="w-full min-h-10 px-3 py-2 rounded-lg text-base sm:text-sm border focus:border-[var(--color-link)]"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onReturnToOptions}
            className="min-h-9 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            Takaisin
          </button>
          <button
            type="submit"
            disabled={isLoading || !emailInput.trim()}
            className="min-h-9 px-3 py-1.5 rounded-lg border-none text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center"
            style={
              emailInput.trim()
                ? { backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }
                : EMPTY_FIELD_ACTION_STYLE
            }
          >
            {isLoading ? 'Lähetetään...' : 'Lähetä linkki'}
          </button>
        </div>
      </form>
    );
  }

  if (mode === 'sent') {
    return (
      <div className="space-y-4 text-sm text-center" style={{ color: 'var(--color-text-primary)' }}>
        <p className="font-medium">Linkki lähetetty osoitteeseen {emailInput}!</p>
        <p style={{ color: 'var(--color-text-primary)' }}>
          Avaa linkki sillä laitteella tai selaimella, johon haluat siirtää sanapelisi.
        </p>
        <button
          type="button"
          onClick={onReturnToOptions}
          className="min-h-9 px-4 py-2 rounded-lg border-none text-xs font-semibold cursor-pointer inline-flex items-center justify-center"
          style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
        >
          Valmis
        </button>
      </div>
    );
  }

  if (mode === 'confirmUnlink') {
    return (
      <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
        <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          Haluatko irrottaa tämän laitteen?
        </p>
        <p
          style={{
            color: 'var(--color-text-primary)',
            fontSize: '0.78rem',
            lineHeight: '1.4',
          }}
        >
          Pelitilanteesi ja tilastosi säilyvät tällä laitteella, mutta se ei enää päivity muiden
          laitteiden kanssa. Muiden laitteiden synkronointi ei muutu.
        </p>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onReturnToOptions}
            className="min-h-9 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            Peruuta
          </button>
          <button
            type="button"
            onClick={() => void onUnlink(false)}
            disabled={isLoading}
            className="min-h-9 px-3 py-1.5 rounded-lg border-none text-xs font-semibold cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-sign-out-action)',
              color: 'var(--color-on-sign-out-action)',
            }}
          >
            {isLoading ? 'Irrotetaan...' : 'Irrota tämä laite'}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'confirmRemoveOthers') {
    return (
      <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
        <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          Haluatko poistaa muut laitteet?
        </p>
        <p
          style={{
            color: 'var(--color-text-primary)',
            fontSize: '0.78rem',
            lineHeight: '1.4',
          }}
        >
          Vain tämä laite jää synkronointiin. Muut laitteet pitävät omat pelitietonsa, mutta ne
          eivät enää päivity tämän kanssa. Aiemmin luodut koodit ja linkit lakkaavat toimimasta.
        </p>
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg text-sm font-medium"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              color: 'var(--color-error)',
            }}
          >
            {error}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onReturnToOptions}
            className="min-h-9 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderColor: 'var(--color-outline)',
              color: 'var(--color-text-primary)',
            }}
          >
            Peruuta
          </button>
          <button
            type="button"
            onClick={() => void onRemoveOthers()}
            disabled={isLoading}
            className="min-h-9 px-3 py-1.5 rounded-lg border-none text-xs font-semibold cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-sign-out-action)',
              color: 'var(--color-on-sign-out-action)',
            }}
          >
            {isLoading ? 'Poistetaan...' : 'Poista muut laitteet'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm" style={{ color: 'var(--color-text-primary)' }}>
      <p className="font-semibold" style={{ color: 'var(--color-error)' }}>
        Haluatko varmasti nollata tämän laitteen pelitiedot?
      </p>
      <p
        style={{
          color: 'var(--color-text-primary)',
          fontSize: '0.78rem',
          lineHeight: '1.4',
        }}
      >
        Kaikki tämän laitteen löydetyt sanat, pistetilanne ja tilastot tyhjennetään pysyvästi. Tätä
        toimintoa ei voi perua.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onReturnToOptions}
          className="min-h-9 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center justify-center"
          style={{
            backgroundColor: 'var(--color-bg-secondary)',
            borderColor: 'var(--color-outline)',
            color: 'var(--color-text-primary)',
          }}
        >
          Peruuta
        </button>
        <button
          type="button"
          onClick={() => void onUnlink(true)}
          disabled={isLoading}
          className="min-h-9 px-3 py-1.5 rounded-lg border-none text-xs font-semibold cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
          style={{
            backgroundColor: 'var(--color-error)',
            color: 'var(--color-on-error)',
          }}
        >
          {isLoading ? 'Nollataan...' : 'Nollaa pelitiedot'}
        </button>
      </div>
    </div>
  );
}
