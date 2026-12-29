import { useQuery } from '@tanstack/react-query';
import { adminGetSlots } from './api/admin-client.js';

/** Display number of today's puzzle (null when there is none) and the number of active puzzles. */
export function useTodayNumberQuery(csrfToken: string | null) {
  return useQuery({
    queryKey: ['admin', 'today-number', csrfToken],
    enabled: Boolean(csrfToken),
    queryFn: async () => {
      const res = await adminGetSlots(csrfToken!);
      const slots = res.slots as { slot: number; display_number: number }[];
      return {
        today: slots.find((s) => s.slot === res.today_slot)?.display_number ?? null,
        total: res.total_puzzles,
      };
    },
  });
}
