// Facts the legal pages need. Anything the business has not confirmed is left as a TO CONFIRM marker
// so nothing is invented. Fill these in, rebuild, and the Privacy, Terms and Refund pages update.
// The pages must be complete before CCAvenue goes live (they review them).
export const TBC = (what: string) => `[TO CONFIRM: ${what}]`;

export const LEGAL = {
    brand: 'Florian Hurel Hair Academy',
    parent: 'Florian Hurel Hair Couture & Spa',
    legalEntity: TBC('registered company name'),
    address: TBC('registered / academy address'),
    email: 'info@florianhurelhaircouture.com',
    phone: TBC('academy phone number'),
    gstNote: TBC('whether course fees include GST, and the GSTIN'),
    refundRule: TBC('refund and cancellation rule, e.g. how many days before the batch a student can cancel and what is refunded'),
    refundDays: TBC('number of working days to process an approved refund'),
    transferRule: TBC('whether a student can move to another batch, and any fee'),
    academyCancelRule: TBC('what happens if the Academy cancels or reschedules a batch (full refund or move to another batch)'),
    grievanceName: TBC('name of the person who handles complaints'),
    jurisdiction: TBC('city whose courts apply, e.g. Mumbai'),
    updated: '27 October 2026',
};
