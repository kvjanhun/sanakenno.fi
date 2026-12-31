/** Start as a player who has already closed the rules of the first visit in both games. */
export function skipWelcome(): void {
  for (const game of ['sanakenno', 'pikakenno']) {
    window.localStorage.setItem(`sanakenno_welcome_seen_${game}`, '"2026-01-01"');
  }
}
