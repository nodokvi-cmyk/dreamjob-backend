import { setTimeout as delay } from 'node:timers/promises';
import type { Model } from 'mongoose';
import { isDuplicateKeyError } from '../shared/mongo/is-duplicate-key-error.js';
import type { Payment } from './schema/payment.schema.js';

const CLAIM_IN_PROGRESS_MS = 15 * 60 * 1000;
const CLAIM_WAIT_MS = 5000;
const CLAIM_POLL_MS = 500;

export const PAYMENT_IN_PROGRESS =
  'Payment is being processed, try again in a moment';

export async function claimPayment(
  paymentModel: Model<Payment>,
  sessionId: string,
  record: Omit<Payment, 'stripeSessionId'>,
): Promise<boolean> {
  try {
    const existing = await paymentModel.findOneAndUpdate(
      { stripeSessionId: sessionId },
      { $setOnInsert: record },
      { upsert: true, returnDocument: 'before' },
    );
    return existing === null;
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) return false;
    throw error;
  }
}

async function claimState(
  paymentModel: Model<Payment>,
  sessionId: string,
): Promise<'busy' | 'finished'> {
  const claim = await paymentModel
    .findOne({ stripeSessionId: sessionId })
    .select('inProgress')
    .lean<Pick<Payment, 'inProgress'>>();
  return !claim || claim.inProgress ? 'busy' : 'finished';
}

export async function takeOverStaleClaim(
  paymentModel: Model<Payment>,
  sessionId: string,
): Promise<'taken' | 'busy' | 'finished'> {
  const taken = await paymentModel.collection.findOneAndUpdate(
    {
      stripeSessionId: sessionId,
      inProgress: true,
      createdAt: { $lte: new Date(Date.now() - CLAIM_IN_PROGRESS_MS) },
    },
    { $set: { createdAt: new Date() } },
  );
  return taken !== null ? 'taken' : claimState(paymentModel, sessionId);
}

export async function waitForClaim(
  paymentModel: Model<Payment>,
  sessionId: string,
): Promise<boolean> {
  const giveUpAt = Date.now() + CLAIM_WAIT_MS;
  while (Date.now() < giveUpAt) {
    if ((await claimState(paymentModel, sessionId)) === 'finished') return true;
    await delay(CLAIM_POLL_MS);
  }
  return false;
}
