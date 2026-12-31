import type { QuickGameLetters } from './quick-game-generator.js';

/**
 * The curated games that the calendar uses first, in order: five letters and the center of each.
 * They are encoded only so that the letters of coming days can't be read at a glance here, because
 * the repository is public.
 */
const ENCODED_GAMES = [
  'cHR5w6TDtnQsYWprbXNhLGFub3BycCxpbG9wdGksZW1zdHV1LGxtb3R1byxpbm9ydG4samtvdHV1LGVpcnN1cyxl',
  'aWttbmksZWhrb3RvLG1yc3nDpHMsZWlub3NpLGtub3J1ayxhaWpsbWwsaGlrcsOkayxqa3R5w6R0LGVpbG3DpG0s',
  'YWpub3RvLGFoa3V2dixrc3R5w7Z5LGVpbHJ2aSxhcHJ1dmEsaXBzdHlwLGFoanByYSxpbnN1dmksZWtsdHV1LGls',
  'cHPDpHAsYWRvdHV0LGFpbW51bSxub3N0dXQsaGtsb3VrLGVpa3J0cixkZWlsbmUsa3JzdHV1LGlvcHN1cCxhZWhy',
  'dGEsZWtuc8Okw6QsaW1udMOkaSxtb3JzdXUsYWVpcHJwLGFucnN1bixhaW9ydnYsa2xzecOkeSxhaGlucmEsaWxt',
  'cHVpLGFlbnR1dSxuc3TDpMO2w6QsYWtub3ZhLGFqbG91bCxhaG1vdHQsaWtvdXZrLGFpam9wcCxlbnB0w6TDpCxh',
  'aW1wdnAsZWh0ecOkdCxha3B0w6RrLGVoaW7DpG4saWt0w6TDtnQsYWVoa25h',
].join('');

export const BASE_QUICK_GAMES: readonly QuickGameLetters[] = Buffer.from(ENCODED_GAMES, 'base64')
  .toString('utf8')
  .split(',')
  .map((game) => ({ letters: [...game.slice(0, 5)].sort().join(','), center: game.slice(5) }));
