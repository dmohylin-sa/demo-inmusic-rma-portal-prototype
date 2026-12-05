// The unfinished New RMA request, kept per person in this browser (ux-behaviour B12). The form writes it;
// the dashboards read it to offer "Continue your request".
export interface DraftEnvelope<T> { at: string; units: T[] }

export const draftKey = (userId: string) => `inmusic-rma-portal-v2:draft:${userId}`;

export function readDraft<T>(userId: string): DraftEnvelope<T> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(userId)) || 'null') as DraftEnvelope<T> | null;
    return saved?.units?.length ? saved : null;
  } catch { return null; }
}
export function writeDraft<T>(userId: string, units: T[]) {
  try { localStorage.setItem(draftKey(userId), JSON.stringify({ at: new Date().toISOString(), units })); } catch { /* ignore */ }
}
export function clearDraft(userId: string) {
  try { localStorage.removeItem(draftKey(userId)); } catch { /* ignore */ }
}

/** What the dashboards need from a saved unit; the New RMA form stores more. */
export interface DraftUnitSummary { customerRef: string; productId: string | null }
