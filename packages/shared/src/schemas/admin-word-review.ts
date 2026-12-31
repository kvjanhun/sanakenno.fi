import { z } from 'zod';

/** `accepted`: free for everyone, `bonus`: only for supporters, `rejected`: not a word. */
export const WordDecisionSchema = z.enum(['accepted', 'bonus', 'rejected']);
export type WordDecision = z.infer<typeof WordDecisionSchema>;

export const AdminWordReviewNextQuerySchema = z
  .object({
    sort: z.enum(['count', 'days']).optional(),
    skip: z.string().optional(),
  })
  .optional();

export const AdminWordReviewCandidateSchema = z.object({
  word: z.string(),
  total_count: z.number(),
  days_count: z.number(),
  first_seen: z.string(),
  last_seen: z.string(),
  affected_puzzles: z.number(),
  is_likely_inflection: z.boolean(),
});

export const AdminWordReviewNextResponseSchema = z.object({
  candidate: AdminWordReviewCandidateSchema.nullable(),
  remaining_count: z.number(),
});
export type AdminWordReviewNextResponse = z.infer<typeof AdminWordReviewNextResponseSchema>;

export const AdminWordReviewDecisionPayloadSchema = z.object({
  word: z.string().trim().min(1),
  decision: WordDecisionSchema,
});

export const AdminWordReviewDecisionResponseSchema = z.object({
  word: z.string(),
  decision: WordDecisionSchema,
  affected_puzzles: z.number(),
  affected_quick_games: z.number(),
});

export const AdminWordReviewListQuerySchema = z
  .object({
    decision: WordDecisionSchema.optional(),
  })
  .optional();

export const AdminWordReviewDecisionItemSchema = z.object({
  word: z.string(),
  decision: WordDecisionSchema,
  decided_at: z.string(),
});
export type AdminWordReviewDecisionItem = z.infer<typeof AdminWordReviewDecisionItemSchema>;

export const AdminWordReviewListResponseSchema = z.object({
  decisions: z.array(AdminWordReviewDecisionItemSchema),
});
export type AdminWordReviewListResponse = z.infer<typeof AdminWordReviewListResponseSchema>;
