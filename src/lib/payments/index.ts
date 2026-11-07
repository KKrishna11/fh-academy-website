import { PAYMENTS_ENABLED } from '../../config/env';
import type { PaymentProvider } from './types';

export type { PaymentProvider, CheckoutRequest, CheckoutResponse } from './types';

/**
 * Returns the active payment provider, or null while payments are off.
 * To go live: implement PaymentProvider in a new file (e.g. razorpay.ts) that POSTs to your own
 * backend endpoint (same origin, e.g. /api/checkout), then return it here. Do not call a gateway's
 * secret-key API from the browser.
 */
export function getPaymentProvider(): PaymentProvider | null {
    if (!PAYMENTS_ENABLED) return null;
    return null;
}
