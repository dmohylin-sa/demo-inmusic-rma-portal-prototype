// Back-end validation rules from the WBS story "Request Processing (Automated Logic)",
// simulated in the browser. evaluateRequest() returns the decision plus each check,
// so the UI can show exactly why a request was auto-approved or queued.
import { dayjs } from './format.js';
import { decodeSerial } from './serial.js';

const WARRANTY_MONTHS = { US: 12, CA: 12, JP: 12, AU: 12, UK: 24, IE: 24, NL: 24, BE: 24, LU: 24, DE: 24, AT: 24, CH: 24, ES: 24, PT: 24 };
const TERRITORY = { US: 'USA', CA: 'Canada', JP: 'Japan', UK: 'Europe', IE: 'Europe', NL: 'Europe', BE: 'Europe', LU: 'Europe', DE: 'Europe', AT: 'Europe', CH: 'Europe', ES: 'Europe', PT: 'Europe', AU: 'USA' };

export function centreForCountry(country) {
  switch (country) {
    case 'UK': case 'IE': return 'UK-ASV';
    case 'CA': return 'CA-3P';
    case 'DE': case 'AT': case 'CH': return 'DE-3P';
    case 'NL': case 'BE': case 'LU': return 'BNL-3P';
    case 'ES': case 'PT': return 'ES-3P';
    default: return 'US-RNO';
  }
}

export function territoryOf(country) {
  return TERRITORY[country] || 'USA';
}

export function productBySerial(products, serial) {
  const d = decodeSerial(serial);
  if (!d || !d.valid) return null;
  return products.find((p) => p.pid === d.pid) || null;
}

// Warranty from purchase date, else from build date + warranty + 3 months grace.
export function warrantyFor({ country, purchaseDate, serial }) {
  const months = WARRANTY_MONTHS[country] || 12;
  if (purchaseDate) {
    const age = dayjs().diff(dayjs(purchaseDate), 'month');
    return { inWarranty: age < months, ageMonths: age, months, basis: 'purchase date' };
  }
  const d = decodeSerial(serial);
  if (d && d.valid) {
    const age = dayjs().diff(dayjs(d.built), 'month');
    return { inWarranty: age < months + 3, ageMonths: age, months, basis: 'build date (no purchase date)' };
  }
  return { inWarranty: null, ageMonths: null, months, basis: 'unknown' };
}

/**
 * @param {object} req  { accountType, account, proforma, country, serial, productId, purchaseDate, popFile, workOrder, condition }
 * @param {object[]} products
 */
export function evaluateRequest(req, products) {
  const checks = [];
  const reasons = [];
  const add = (id, label, pass, detail, reasonIfFail) => {
    checks.push({ id, label, pass, detail });
    if (pass === false && reasonIfFail) reasons.push(reasonIfFail);
  };

  if (req.accountType === 'distributor') {
    add('R1', 'Distributor block', false, 'Distributors handle returns in their own territory', 'Distributor accounts have no RMA rights');
    return { decision: 'denied', approved: false, checks, reasons, warranty: null, serviceCentreId: null };
  }
  add('R1', 'Distributor block', true, 'Account type is allowed to request RMAs');

  const d = decodeSerial(req.serial);
  const product = products.find((p) => p.id === req.productId) || productBySerial(products, req.serial);
  if (d?.tba) add('R2', 'Serial validation', false, 'Serial given as TBA', 'Serial number is TBA');
  else if (!d || !d.valid) add('R2', 'Serial validation', false, 'Serial does not match the inMusic format', 'Serial number format not recognised');
  else if (!products.some((p) => p.pid === d.pid)) add('R2', 'Serial validation', false, `Product ID ${d.pid} is unknown`, 'Serial number does not match a known product');
  else if (product && product.pid !== d.pid) add('R2', 'Serial validation', false, `Serial belongs to product ID ${d.pid}, not ${product.name}`, 'Serial number does not match the selected product');
  else add('R2', 'Serial validation', true, `${d.label} - product ID ${d.pid}`);

  add('R3', 'Proof of purchase', !!req.popFile, req.popFile ? req.popFile : 'No file attached', 'Proof of purchase missing');

  const w = warrantyFor({ country: req.country, purchaseDate: req.purchaseDate, serial: req.serial });
  let warranty = 'Warranty';
  if (w.inWarranty === false) {
    warranty = 'Out Of Warranty - Cost Estimate';
    add('R4', 'Warranty window', false, `${w.ageMonths} months old by ${w.basis}; window is ${w.months} months`, `Out of warranty (${w.ageMonths} months by ${w.basis}) - set GOGW or cost estimate`);
  } else if (w.inWarranty === null) {
    add('R4', 'Warranty window', false, 'No purchase date and no valid serial', 'Warranty could not be calculated');
  } else {
    add('R4', 'Warranty window', true, `${w.ageMonths} months old by ${w.basis}; window is ${w.months} months`);
  }

  if (req.proforma) {
    add('R5', 'Repair rights', false, 'PROFORMA end user / artist - always reviewed by an agent', 'PROFORMA contact - agent approval');
  } else {
    const rights = !!req.account?.repairRights;
    const brandOk = !product || (req.account?.brands || []).includes(product.brand);
    add('R5', 'Repair rights', rights && brandOk,
      !rights ? 'Repair Rights toggle is off for this account' : !brandOk ? `${product.brand} is not supplied to this account` : 'Account has repair rights for this brand',
      !rights ? 'Account has no automatic repair rights' : `Brand ${product?.brand} not supplied to this account`);
  }

  const territory = territoryOf(req.country);
  if (product) {
    const dnr = !!product.dnr?.[territory];
    add('R6', 'Do Not Repair', !dnr, dnr ? `${product.name} is DNR in ${territory}` : `Repairable in ${territory}`,
      `Product is flagged Do Not Repair in ${territory} - agent to choose replace or credit`);
    if (product.recall?.active) checks.push({ id: 'R7', label: 'Recall', pass: 'flag', detail: 'Active recall - flagged on the RMA for the technician' });
    else checks.push({ id: 'R7', label: 'Recall', pass: true, detail: 'No active recall' });
  }

  const wo = req.workOrder || 'Repair';
  add('R8', 'Work order', wo === 'Repair' || wo === 'Re-Repair', `Requested: ${wo}`, `Work order "${wo}" needs an agent decision`);
  if (req.proforma && wo === 'Credit') reasons.push('Credit is not available for PROFORMA contacts');

  if (req.condition === 'Damaged') {
    checks.push({ id: 'R8b', label: 'Condition', pass: false, detail: 'Condition reported as Damaged' });
    reasons.push('Condition reported as Damaged');
  }

  const serviceCentreId = centreForCountry(req.country);
  checks.push({ id: 'R9', label: 'Routing', pass: true, detail: `Ship-to centre: ${serviceCentreId}` });

  const approved = reasons.length === 0;
  return { decision: approved ? 'approved' : 'pending', approved, checks, reasons, warranty, serviceCentreId, product };
}
