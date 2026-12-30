import type { QuickDay } from '@sanakenno/shared';
import { postSyncQuickDay } from '../../api/client.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { applyServerQuickDays } from '../quick-game/quick-storage.js';

/**
 * Send a day and store the answer, which has the other devices' tries too. Returns whether that
 * changed the stored day.
 * Progress deleted while the request was under way is not brought back.
 */
export async function sendQuickDay(token: string, day: QuickDay): Promise<boolean> {
  const marker = readClearMarker();
  const winner = await postSyncQuickDay(token, day);
  return readClearMarker() === marker && applyServerQuickDays([winner]);
}
