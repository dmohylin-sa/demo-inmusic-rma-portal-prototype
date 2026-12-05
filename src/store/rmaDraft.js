// The unfinished New RMA request, kept per person in this browser (ux-behaviour B12).
// NewRma writes it; the dashboards read it to offer "Continue your request".
export const draftKey = (userId) => `rma-proto-new-rma-draft:${userId}`;

export const hasInput = (x) => !!(x.customerRef.trim() || x.serial.trim() || x.productId || x.faultDescription.trim() || x.popFile
  || x.media.length || x.conditionComment.trim() || x.notes.trim());

export function readDraft(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(userId)) || 'null');
    return saved?.drafts?.length ? saved : null;
  } catch { return null; }
}

export function clearDraft(userId) {
  try { localStorage.removeItem(draftKey(userId)); } catch { /* storage unavailable */ }
}
