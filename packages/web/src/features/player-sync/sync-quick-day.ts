import type { QuickDay } from '@sanakenno/shared';
import { postSyncQuickDay } from '../../api/client.js';
import { readClearMarker } from '../gameplay/clear-marker.js';
import { applyServerQuickDays } from '../quick-game/quick-storage.js';

/**
 * Send a first try and store the one that counts. Returns whether that changed the stored one.
 * Progress deleted while the request was under way is not brought back.
 */
export async function sendQuickDay(token: string, day: QuickDay): Promise<boolean> {
  const marker = readClearMarker();
  const winner = await postSyncQuickDay(token, day);
  return readClearMarker() === marker && applyServerQuickDays([winner]);
}
