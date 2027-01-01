import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export interface PaymentWebhookEvent {
  provider: string;
  providerPaymentId: string;
  playerId: number;
  amountCents: number | null;
  currency: string | null;
  status: 'completed' | 'refunded';
}

export interface CreateCheckoutInput {
  playerId: number;
  amountCents?: number;
  returnPath: '/' | '/pikakenno';
  baseUrl: string;
}

export interface CreateCheckoutOutput {
  checkoutUrl: string;
  demoToken?: string;
}

export type WebhookParseResult = PaymentWebhookEvent | null | 'invalid_signature';

export interface PaymentProvider {
  readonly name: string;
  readonly enabled: boolean;
  createCheckoutSession(input: CreateCheckoutInput): Promise<CreateCheckoutOutput>;
  verifyAndParseWebhook(rawBody: string, headers: Headers): Promise<WebhookParseResult>;
}

const DEMO_TOKEN_TTL_MS = 15 * 60 * 1000;
const DEMO_DEFAULT_AMOUNT_CENTS = 500;
/** Process-local secret so demo tokens can never be forged or replayed across instances. */
const DEMO_SECRET = randomBytes(32);

const DemoPayloadSchema = z.object({
  playerId: z.number().int().positive(),
  nonce: z.string().min(8).max(64),
  exp: z.number().int().positive(),
  amountCents: z.number().int().min(100).max(500_000),
});

const GenericWebhookSchema = z.object({
  event_id: z.string().min(1).max(200),
  player_id: z.number().int().positive(),
  status: z.enum(['completed', 'refunded']),
  amount_cents: z.number().int().nonnegative().nullable().optional(),
  currency: z.string().min(3).max(8).nullable().optional(),
});

function signHmacHex(secret: string | Buffer, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function signHmacBase64Url(secret: string | Buffer, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** True only in real production runtime (not local dev, test, or staging). */
export function isProductionEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'production' && env.APP_ENV !== 'staging';
}

/** Mint a signed 15-minute demo checkout token bound to a single player. */
export function createDemoToken(playerId: number, amountCents = DEMO_DEFAULT_AMOUNT_CENTS): string {
  const payload = {
    playerId,
    nonce: randomBytes(12).toString('hex'),
    exp: Date.now() + DEMO_TOKEN_TTL_MS,
    amountCents,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signHmacBase64Url(DEMO_SECRET, encoded);
  return `${encoded}.${sig}`;
}

/** Verify a staging/dev demo checkout token against its owner player ID and expiry. */
export function verifyDemoToken(
  token: string,
  expectedPlayerId: number,
  nowMs = Date.now(),
): { paymentId: string; amountCents: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signHmacBase64Url(DEMO_SECRET, encoded);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = DemoPayloadSchema.safeParse(
      JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')),
    );
    if (!parsed.success) return null;
    if (parsed.data.exp <= nowMs || parsed.data.playerId !== expectedPlayerId) return null;
    return {
      paymentId: `demo_${parsed.data.nonce}`,
      amountCents: parsed.data.amountCents,
    };
  } catch {
    return null;
  }
}

function verifyHmacWebhook(
  providerName: string,
  rawBody: string,
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): WebhookParseResult {
  const secret = env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) return 'invalid_signature';
  const provided = headers.get('x-sanakenno-signature') ?? headers.get('x-webhook-signature') ?? '';
  const normalized = provided.replace(/^sha256=/i, '').trim();
  if (!normalized || !safeEqual(normalized, signHmacHex(secret, rawBody))) {
    return 'invalid_signature';
  }
  try {
    const parsed = GenericWebhookSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) return null;
    return {
      provider: providerName,
      providerPaymentId: parsed.data.event_id,
      playerId: parsed.data.player_id,
      amountCents: parsed.data.amount_cents ?? null,
      currency: parsed.data.currency ?? null,
      status: parsed.data.status,
    };
  } catch {
    return null;
  }
}

const NULL_PROVIDER: PaymentProvider = {
  name: 'none',
  enabled: false,
  async createCheckoutSession() {
    throw new Error('Payment provider is not configured');
  },
  async verifyAndParseWebhook() {
    return 'invalid_signature';
  },
};

function createDemoProvider(env: NodeJS.ProcessEnv): PaymentProvider {
  return {
    name: 'demo',
    enabled: true,
    async createCheckoutSession(input) {
      const token = createDemoToken(input.playerId, input.amountCents ?? DEMO_DEFAULT_AMOUNT_CENTS);
      const base = /^https?:\/\//i.test(input.baseUrl)
        ? input.baseUrl.replace(/\/+$/, '')
        : 'https://sanakenno.fi';
      const url = new URL(`${base}${input.returnPath}`);
      url.searchParams.set('supporter', 'demo');
      url.searchParams.set('token', token);
      return {
        checkoutUrl: url.toString(),
        demoToken: token,
      };
    },
    async verifyAndParseWebhook(rawBody, headers) {
      return verifyHmacWebhook('demo', rawBody, headers, env);
    },
  };
}

/**
 * Resolve the active payment provider from environment configuration.
 * Demo mode is strictly refused in production even if `PAYMENT_PROVIDER=demo` is set.
 * Plug live providers (e.g. 'polar' or 'stripe') into this switch once credentials are ready.
 */
export function getPaymentProvider(env: NodeJS.ProcessEnv = process.env): PaymentProvider {
  switch (env.PAYMENT_PROVIDER) {
    case 'demo':
      return isProductionEnv(env) ? NULL_PROVIDER : createDemoProvider(env);
    default:
      return NULL_PROVIDER;
  }
}

export function isCheckoutAvailable(env: NodeJS.ProcessEnv = process.env): boolean {
  return getPaymentProvider(env).enabled;
}
