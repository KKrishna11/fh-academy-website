// Tiny in-memory hand-off so a link on a sub-page can send the visitor
// to a section of the landing page (e.g. Enquire) after navigating home.
let pending: string | null = null;
export const setPendingScroll = (id: string) => { pending = id; };
export const takePendingScroll = () => { const p = pending; pending = null; return p; };

// Optional course pre-selection for the enquiry form (set by the course finder).
let prefillCourse: string | null = null;
export const setPrefillCourse = (name: string | null) => { prefillCourse = name; };
export const takePrefillCourse = () => { const p = prefillCourse; prefillCourse = null; return p; };
