// Enrol page settings. Nothing here is a business fact the Academy has not given us.
// Course groupings come from the Academy's own design mock-up; change them here if they are wrong.
export type Category = 'Cutting & Colour' | 'Styling' | 'Barbering' | 'Editorial';
export const CATEGORY_CHIPS: Category[] = ['Cutting & Colour', 'Styling', 'Barbering', 'Editorial'];
export const CATEGORY_BY_COURSE: Record<number, Category> = {
    1: 'Cutting & Colour', 2: 'Cutting & Colour', 3: 'Styling', 4: 'Editorial', 5: 'Editorial', 6: 'Barbering', 7: 'Styling',
};
/** The one course shown as a dark "signature" card. */
export const SIGNATURE_COURSE = 4;
/** Test-only courses (Rs 1 / Rs 10) have course numbers 98 and 99. They never show on the live site. */
export const isTestCourse = (n: number) => n >= 90;

/** Items the Academy has confirmed are included with every course. */
export const INCLUDED = ['Florian Hurel Hair Academy certificate'];

/**
 * GST is ADDED ON TOP of the listed course price (confirmed by the Academy). The server works out the fee, the GST
 * and the total payable and sends all three; this page only shows them and never calculates an amount.
 * Test courses carry no GST (the server sends gstPercent 0 for them).
 */
