interface AffectedGames {
  affected_puzzles: number;
  affected_quick_games: number;
}

export const blockedWordMessage = (word: string, res: AffectedGames): string =>
  `Sana "${word}" estetty: poistuu ${res.affected_puzzles} tulevasta Sanakennosta ja ${res.affected_quick_games} Pikakennosta.`;

export const unblockedWordMessage = (res: AffectedGames): string =>
  `Esto poistettu: sana palaa ${res.affected_puzzles} tulevaan Sanakennoon ja ${res.affected_quick_games} Pikakennoon.`;

export const acceptedWordMessage = (word: string, res: AffectedGames): string =>
  `Sana "${word}" hyväksytty sanastoon: lisätään ${res.affected_puzzles} tulevaan Sanakennoon ja ${res.affected_quick_games} Pikakennoon.`;
