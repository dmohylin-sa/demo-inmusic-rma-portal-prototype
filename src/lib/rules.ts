// The automated request checks (WBS row 38) and the proof-of-purchase check (row 72), simulated in the browser.
// evaluateRequest() returns the decision with every check, so screens can say exactly why a request was
// approved at once or queued for an agent.
import { dayjs, nowIso } from './format';
import { decodeSerial } from './serial';
import type { Evaluation, Organisation, PopCheck, Product, RuleCheck, Territory, Warranty, WorkOrder, Condition } from '../data/types';

const WARRANTY_MONTHS: Record<string, number> = {
  US: 12, CA: 12, JP: 12, AU: 12, UK: 24, IE: 24, NL: 24, BE: 24, LU: 24, DE: 24, AT: 24, CH: 24, ES: 24, PT: 24, SE: 24,
};
const TERRITORY: Record<string, Territory> = {
  US: 'USA', CA: 'Canada', JP: 'Japan', AU: 'Australia',
  UK: 'Europe', IE: 'Europe', NL: 'Europe', BE: 'Europe', LU: 'Europe', DE: 'Europe', AT: 'Europe', CH: 'Europe', ES: 'Europe', PT: 'Europe', SE: 'Europe',
};

export const territoryOf = (country: string): Territory => TERRITORY[country] || 'USA';

/** Ship-to service centre by return country. */
export function centreForCountry(country: string) {
  switch (country) {
    case 'UK': case 'IE': return 'UK-ASV';
    case 'CA': return 'CA-3P';
    case 'DE': case 'AT': case 'CH': return 'DE-3P';
    case 'NL': case 'BE': case 'LU': return 'BNL-3P';
    case 'ES': case 'PT': return 'ES-3P';
    default: return 'US-RNO';
  }
}

export function productBySerial(products: Product[], serial: string) {
  const d = decodeSerial(serial);
  if (!d || !d.valid) return null;
  return products.find((p) => p.pid === d.pid) || null;
}

/** Warranty from the purchase date, else from the build date in the serial plus 3 months' grace (row 38). */
export function warrantyFor({ country, purchaseDate, serial }: { country: string; purchaseDate?: string | null; serial?: string | null }) {
  const months = WARRANTY_MONTHS[country] || 12;
  if (purchaseDate) {
    const age = dayjs().diff(dayjs(purchaseDate), 'month');
    return { inWarranty: age < months, ageMonths: age, months, basis: 'purchase date' };
  }
  const d = decodeSerial(serial);
  if (d && d.valid && d.built) {
    const age = dayjs().diff(dayjs(d.built), 'month');
    return { inWarranty: age < months + 3, ageMonths: age, months, basis: 'build date in the serial' };
  }
  return { inWarranty: null as boolean | null, ageMonths: null as number | null, months, basis: 'unknown' };
}

/**
 * Row 72: the client's Azure AI document check on a proof of purchase. Simulated from the file name, so the demo
 * can show each outcome: a name with "blurry" or "photo" reads as unreadable, "edited" or "copy" as suspicious.
 */
export function checkPop(fileName: string): PopCheck {
  const n = fileName.toLowerCase();
  if (/blurry|photo|scan-low/.test(n)) {
    return { verdict: 'unreadable', confidence: 0.41, findings: ['Text could not be read reliably', 'Retailer name and date not found'], checkedAt: nowIso() };
  }
  if (/edited|copy|modified/.test(n)) {
    return { verdict: 'suspicious', confidence: 0.58, findings: ['Date field shows signs of editing', 'Font differs from the rest of the receipt'], checkedAt: nowIso() };
  }
  return { verdict: 'valid', confidence: 0.96, findings: ['Retailer, date, product and price found', 'No signs of editing'], checkedAt: nowIso() };
}

export interface RequestInput {
  org: Organisation | null;
  proforma: boolean;
  country: string;
  serial: string;
  productId: string | null;
  purchaseDate: string | null;
  popFile: string | null;
  popCheck: PopCheck | null;
  workOrder: WorkOrder;
  condition: Condition;
}

export function evaluateRequest(req: RequestInput, products: Product[]): Evaluation {
  const checks: RuleCheck[] = [];
  const reasons: string[] = [];
  const add = (id: string, label: string, pass: boolean | 'flag', detail: string, reasonIfFail?: string) => {
    checks.push({ id, label, pass, detail });
    if (pass === false && reasonIfFail) reasons.push(reasonIfFail);
  };

  // Row 38: distributors do not return units to inMusic.
  if (req.org?.type === 'distributor' || (req.org && !req.org.returnRights)) {
    add('R1', 'Return rights', false, 'This organisation has no return rights', 'This organisation cannot raise RMAs');
    return { decision: 'denied', approved: false, checks, reasons, warranty: null, serviceCentreId: null };
  }
  add('R1', 'Return rights', true, req.proforma ? 'PROFORMA contact raised by CX' : 'Organisation may raise RMAs');

  const d = decodeSerial(req.serial);
  const product = products.find((p) => p.id === req.productId) || productBySerial(products, req.serial);
  if (d?.tba) add('R2', 'Serial number', false, 'Serial given as TBA', 'Serial number is TBA');
  else if (!d || !d.valid) add('R2', 'Serial number', false, 'Not in the inMusic serial format', 'Serial number format not recognised');
  else if (!products.some((p) => p.pid === d.pid)) add('R2', 'Serial number', false, `Product ID ${d.pid} is unknown`, 'Serial number does not match a known product');
  else if (product && product.pid !== d.pid) add('R2', 'Serial number', false, `Serial belongs to product ID ${d.pid}, not ${product.name}`, 'Serial number does not match the selected product');
  else add('R2', 'Serial number', true, `${d.label}, product ID ${d.pid}`);

  if (!req.popFile) add('R3', 'Proof of purchase', false, 'No file attached', 'Proof of purchase missing');
  else if (req.popCheck && req.popCheck.verdict !== 'valid') {
    add('R3', 'Proof of purchase', false, `AI check: ${req.popCheck.verdict} (${Math.round(req.popCheck.confidence * 100)}% confidence)`,
      `Proof of purchase flagged as ${req.popCheck.verdict} by the AI check`);
  } else add('R3', 'Proof of purchase', true, req.popCheck ? `AI check: valid (${Math.round(req.popCheck.confidence * 100)}% confidence)` : req.popFile);

  const w = warrantyFor({ country: req.country, purchaseDate: req.purchaseDate, serial: req.serial });
  let warranty: Warranty = 'Warranty';
  if (w.inWarranty === false) {
    warranty = 'Cost Estimate';
    add('R4', 'Warranty', false, `${w.ageMonths} months old by ${w.basis}; warranty is ${w.months} months`, `Out of warranty (${w.ageMonths} months) - agent to choose GOGW or a cost estimate`);
  } else if (w.inWarranty === null) {
    add('R4', 'Warranty', false, 'No purchase date and no readable serial', 'Warranty could not be worked out');
  } else add('R4', 'Warranty', true, `${w.ageMonths} months old by ${w.basis}; warranty is ${w.months} months`);

  if (req.proforma) add('R5', 'Repair rights', false, 'PROFORMA contacts are always reviewed by an agent', 'PROFORMA contact - agent approval');
  else {
    const rights = !!req.org?.repairRights;
    const brandOk = !product || !req.org || req.org.brands.includes(product.brand);
    add('R5', 'Repair rights', rights && brandOk,
      !rights ? 'Repair rights are off for this organisation' : !brandOk ? `${product?.brand} is not supplied to this organisation` : 'Organisation has repair rights for this brand',
      !rights ? 'Organisation has no automatic repair rights' : `${product?.brand} is not supplied to this organisation`);
  }

  const territory = territoryOf(req.country);
  if (product) {
    const dnr = !!product.dnr[territory];
    add('R6', 'Do Not Repair', !dnr, dnr ? `${product.name} is Do Not Repair in ${territory}` : `Repairable in ${territory}`,
      `${product.name} is Do Not Repair in ${territory} - agent to choose replacement or credit`);
    checks.push({ id: 'R7', label: 'Recall', pass: product.recall ? 'flag' : true, detail: product.recall ? 'Active recall - shown to the technician' : 'No active recall' });
  }

  const wo = req.workOrder;
  add('R8', 'Work order', wo === 'Repair' || wo === 'Re-Repair', `Requested: ${wo}`, `Work order "${wo}" needs an agent decision`);
  if (req.proforma && wo === 'Credit') reasons.push('Credit is not available for PROFORMA contacts');
  if (req.condition === 'Damaged') { checks.push({ id: 'R9', label: 'Condition', pass: false, detail: 'Reported as Damaged' }); reasons.push('Condition reported as Damaged'); }

  const serviceCentreId = centreForCountry(req.country);
  checks.push({ id: 'R10', label: 'Routing', pass: true, detail: `Ships to ${serviceCentreId}` });
  const approved = reasons.length === 0;
  return { decision: approved ? 'approved' : 'pending', approved, checks, reasons, warranty, serviceCentreId };
}
