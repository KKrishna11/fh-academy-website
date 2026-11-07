// Payment integration contract. The browser NEVER sees gateway secrets or computes prices.
// Flow (see docs/PAYMENTS.md): browser sends only { courseNumber, customer } to YOUR server;
// the server looks up the price from its own catalogue, creates a hosted checkout / order with the
// gateway (Razorpay, Stripe, ...), and returns a redirect URL or an order id. A signed webhook confirms payment.

export type CheckoutCustomer = { name: string; email: string; phone: string };

export type CheckoutRequest = {
    /** Course number from src/data/courses.ts. The price is NOT sent: the server decides it. */
    courseNumber: number;
    customer: CheckoutCustomer;
    /** Random id generated per attempt so retries are idempotent on the server. */
    idempotencyKey: string;
};

export type CheckoutResponse =
    | { kind: 'redirect'; url: string }
    | { kind: 'order'; orderId: string; publicKeyId: string };

export interface PaymentProvider {
    readonly name: string;
    createCheckout(req: CheckoutRequest): Promise<CheckoutResponse>;
}
