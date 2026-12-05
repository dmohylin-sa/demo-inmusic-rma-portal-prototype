import type { Condition, Department, RoleKey, StatusKey, Territory, Warranty, WorkOrder } from './types';
import type { StatusMap } from '../design/base/components/StatusTag';

export const ROLES: Record<RoleKey, { label: string; short: string; external: boolean; home: string; blurb: string }> = {
  retailer: { label: 'Retail Partner', short: 'Retailer', external: true, home: '/dashboard', blurb: 'Raises RMAs for its stores and customers, tracks them, talks to CX, downloads marketing material.' },
  distributor: { label: 'Distribution Partner', short: 'Distributor', external: true, home: '/dashboard', blurb: 'Product library and marketing material for its territory. Cannot return units to inMusic.' },
  cx: { label: 'CX Agent', short: 'CX Agent', external: false, home: '/dashboard', blurb: 'Approval queue, RMA lookup and corrections, notes to Freshdesk, PROFORMA contacts, hand-offs.' },
  goodsin: { label: 'Warehouse Goods-In', short: 'Goods-In', external: false, home: '/goods-in', blurb: 'Scans parcels in, checks the unit against the request, books a location and a technician.' },
  tech: { label: 'Service Technician', short: 'Technician', external: false, home: '/jobs', blurb: 'Jobs waiting, repair clock, parts, faults and outcome; internal jobs; engineering documents.' },
  deptadmin: { label: 'Department Admin', short: 'Dept Admin', external: false, home: '/dashboard', blurb: 'Manages their department\'s files and fields; department dashboards and reports.' },
  superadmin: { label: 'Super Admin', short: 'Super Admin', external: false, home: '/dashboard', blurb: 'Everything: users, partner organisations, roles, fields, products, costs, logs.' },
};

export const DEPARTMENTS: Department[] = ['CX', 'Service', 'Product', 'Compliance', 'Warehouse'];

export const S = {
  PENDING: 'PENDING', APPROVED: 'APPROVED', DECLINED: 'DECLINED', RECEIVED: 'RECEIVED', WITH_TECH: 'WITH_TECH',
  ISO_SPARES: 'ISO_SPARES', ISO_INFO: 'ISO_INFO', ESTIMATE: 'ESTIMATE', AWAIT_CUST: 'AWAIT_CUST', COMPLETE: 'COMPLETE',
} as const satisfies Record<StatusKey, StatusKey>;

/** Status names from the scoping document; partners see the shorter B2B wording where there is one. */
export const STATUS: Record<StatusKey, { label: string; b2b?: string; color: 'processing' | 'success' | 'warning' | 'error' | 'default' }> = {
  PENDING: { label: 'Pending Approval', color: 'warning' },
  APPROVED: { label: 'Approved - Awaiting Delivery', color: 'processing' },
  DECLINED: { label: 'Declined', color: 'error' },
  RECEIVED: { label: 'Received', color: 'processing' },
  WITH_TECH: { label: 'With Technician', b2b: 'In Repair', color: 'processing' },
  ISO_SPARES: { label: 'In Isolation - Awaiting Spares', b2b: 'Awaiting Parts', color: 'warning' },
  ISO_INFO: { label: 'In Isolation - Awaiting Information', b2b: 'Awaiting Information', color: 'warning' },
  ESTIMATE: { label: 'Estimate Sent', color: 'warning' },
  AWAIT_CUST: { label: 'Awaiting Customer', color: 'warning' },
  COMPLETE: { label: 'Complete', color: 'success' },
};

/** For the design layer's StatusTag. */
export const statusMap = (b2b = false): StatusMap =>
  Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, { label: b2b && v.b2b ? v.b2b : v.label, color: v.color }]));

export const OPEN_STATUSES: StatusKey[] = ['PENDING', 'APPROVED', 'RECEIVED', 'WITH_TECH', 'ISO_SPARES', 'ISO_INFO', 'ESTIMATE', 'AWAIT_CUST'];
export const TECH_OPEN: StatusKey[] = ['RECEIVED', 'WITH_TECH', 'ISO_SPARES', 'ISO_INFO', 'ESTIMATE', 'AWAIT_CUST'];

export const STAGES = [
  { key: 'req', label: 'Requested' },
  { key: 'app', label: 'Approved' },
  { key: 'rec', label: 'Received' },
  { key: 'tech', label: 'In repair' },
  { key: 'done', label: 'Complete' },
];
export function stageIndex(status: StatusKey) {
  switch (status) {
    case 'PENDING': return 0;
    case 'APPROVED': case 'DECLINED': return 1;
    case 'RECEIVED': return 2;
    case 'COMPLETE': return 4;
    default: return 3;
  }
}

export const CONDITIONS: Condition[] = ['Like New', 'Slightly Used', 'Used', 'Heavily Used', 'Damaged'];
export const SOLD_AS = ['New', 'B-Stock', 'C-Stock'] as const;
export const RETURN_ACCESSORIES = [
  'Complete package contents (from new)', 'No accessories', 'PSU / power cable', 'Audio cables',
  'USB cable', 'Case', 'Drive / SD card', 'Manual', 'Microphone',
];
export const WORK_ORDERS: WorkOrder[] = ['Repair', 'Re-Repair', 'Replace', 'Credit', 'Estimate'];
export const WARRANTY: Warranty[] = ['Warranty', 'GOGW', 'Cost Estimate'];
export const WARRANTY_LABEL: Record<Warranty, string> = {
  Warranty: 'Warranty', GOGW: 'Out of warranty - goodwill (GOGW)', 'Cost Estimate': 'Out of warranty - cost estimate',
};
export const FAULT_CATEGORIES = [
  'Power / PSU', 'No boot / firmware', 'Display / screen', 'Pads / keys / faders', 'Jog wheel / platter',
  'Audio output', 'USB / connectivity', 'Encoder / pots', 'Physical damage', 'Liquid damage', 'No fault found',
];
export const DECLINE_REASONS = [
  'Proof of purchase missing or unreadable',
  'Outside warranty - customer offered a cost estimate',
  'Product not supplied by inMusic to this account',
  'Physical or liquid damage - not covered by warranty',
  'Duplicate request - an RMA already exists for this unit',
  'Other (see note)',
];
export const TERRITORIES: Territory[] = ['USA', 'Canada', 'Europe', 'Japan', 'Australia'];
export const SAP_REGIONS = ['USA', 'CA', 'UK', 'EU', 'JP', 'AU'] as const;
export const BRANDS = ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Alesis', 'M-Audio', 'Moog', 'SoundSwitch'];

/** Territory labour rates for the repair-vs-credit logic (row 62). Placeholders, to confirm with inMusic. */
export const LABOUR_RATE_USD: Record<Territory, number> = { USA: 60, Canada: 60, Europe: 58, Japan: 60, Australia: 62 };
/** Flag a repair whose cost passes this share of the product's trade price (row 62). Placeholder. */
export const REPAIR_COST_LIMIT = 0.45;
