// Roles, statuses, permissions and the WBS story map the prototype is built from.

export const ROLES = {
  retailer: { key: 'retailer', label: 'Retail Partner', short: 'Retailer', phase: 'MVP', external: true },
  distributor: { key: 'distributor', label: 'Distribution Partner', short: 'Distributor', phase: 'MVP', external: true },
  cx: { key: 'cx', label: 'CX Agent', short: 'CX Agent', phase: 'MVP' },
  goodsin: { key: 'goodsin', label: 'Warehouse Goods-In', short: 'Goods-In', phase: 'MVP' },
  tech: { key: 'tech', label: 'Service Technician', short: 'Technician', phase: 'MVP' },
  admin: { key: 'admin', label: 'Super Admin', short: 'Super Admin', phase: 'MVP' },
  manager: { key: 'manager', label: 'Department Admin / Manager', short: 'Dept Admin', phase: 'Phase 2' },
};

// Status values exactly as listed in the scoping document (agent view).
export const S = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  DECLINED: 'DECLINED',
  RECEIVED: 'RECEIVED',
  WITH_TECH: 'WITH_TECH',
  ISO_SPARES: 'ISO_SPARES',
  ISO_INFO: 'ISO_INFO',
  ESTIMATE: 'ESTIMATE',
  AWAIT_CUST: 'AWAIT_CUST',
  COMPLETE: 'COMPLETE',
};

export const STATUS = {
  PENDING: { label: 'Pending Approval', bg: 'var(--ant-color-warning-bg)', fg: 'var(--ant-color-text-heading)' },
  APPROVED: { label: 'RMA Approved - Awaiting Delivery', b2b: 'Approved - Awaiting Delivery', bg: 'var(--ant-color-primary-bg)', fg: 'var(--ant-color-link)' },
  DECLINED: { label: 'Declined', bg: 'var(--ant-color-error-bg)', fg: 'var(--ant-color-error-text)' },
  RECEIVED: { label: 'Received', bg: 'var(--ant-color-fill-secondary)', fg: 'var(--ant-color-text-heading)' },
  WITH_TECH: { label: 'With Technician', bg: 'var(--ant-color-primary)', fg: 'var(--ds-on-primary, #fff)' },
  ISO_SPARES: { label: 'In Isolation - Awaiting Spares', b2b: 'In Isolation - Awaiting Parts', bg: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', fg: 'var(--ant-color-text-heading)' },
  ISO_INFO: { label: 'In Isolation - Awaiting More Information', bg: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', fg: 'var(--ant-color-text-heading)' },
  ESTIMATE: { label: 'Estimate Sent', bg: 'var(--ds-cat-3)', fg: 'var(--ant-color-text-heading)' },
  AWAIT_CUST: { label: 'Awaiting Customer', bg: 'var(--ant-color-warning-bg)', fg: 'var(--ant-color-text-heading)' },
  COMPLETE: { label: 'Complete', bg: 'var(--ant-color-success-bg)', fg: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' },
};

export const OPEN_STATUSES = [S.PENDING, S.APPROVED, S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST];

// Main path shown on the StageRail of every RMA.
export const STAGES = [
  { key: 'req', label: 'Requested' },
  { key: 'app', label: 'Approved' },
  { key: 'rec', label: 'Received' },
  { key: 'tech', label: 'With Technician' },
  { key: 'done', label: 'Complete' },
];
export function stageIndex(status) {
  switch (status) {
    case S.PENDING: return 0;
    case S.DECLINED: return 1;
    case S.APPROVED: return 1;
    case S.RECEIVED: return 2;
    case S.WITH_TECH: case S.ISO_SPARES: case S.ISO_INFO: case S.ESTIMATE: case S.AWAIT_CUST: return 3;
    case S.COMPLETE: return 4;
    default: return 0;
  }
}

export const CONDITIONS = ['Like New', 'Slightly Used', 'Used', 'Heavily Used', 'Damaged'];
export const SOLD_AS = ['New', 'B-Stock', 'C-Stock'];
export const RETURN_ACCESSORIES = [
  'Complete Package Contents (from new)', 'No Accessories', 'PSU / Power Cable', 'Audio Cables',
  'USB Cable', 'Case', 'HDD / Flash Drive / SD Card', 'CD', 'Manual', 'Microphone',
];
export const WORK_ORDERS = ['Repair', 'Re-Repair', 'Replace', 'Credit', 'Estimate'];
export const WARRANTY = ['Warranty', 'Out Of Warranty - GOGW Repair', 'Out Of Warranty - Cost Estimate'];
export const FAULT_CATEGORIES = [
  'Power / PSU', 'No boot / firmware', 'Display / screen', 'Pads / keys / faders', 'Jog wheel / platter',
  'Audio output', 'USB / connectivity', 'Encoder / pots', 'Physical damage', 'Liquid damage', 'No fault found',
];
export const PRODUCT_CATEGORIES = [
  'Accessory', 'Amplifier', 'Audio Interface', 'Audio Processor', 'Blu-Ray Player', 'MIDI Controller',
  'MIDI Controller w/ Sound Card', 'DJ Player', 'Headphones', 'Keyboard', 'MIDI Interface', 'Powered Speaker',
  'Multi-FX Unit', 'Synthesiser', 'Theremin', 'Turntable', 'Lighting',
];
export const DECLINE_REASONS = [
  'Proof of purchase missing or unreadable',
  'Outside warranty period - customer to be offered a cost estimate',
  'Product not supplied by inMusic to this account',
  'Physical / liquid damage reported - not covered by warranty',
  'Duplicate request - an RMA already exists for this unit',
  'Other (see notes)',
];
export const PARTNER_REGIONS = ['USA', 'CA', 'UK', 'EU', 'JP', 'AU'];

// --- WBS map: every story on the 'WBS & Development Efforts' sheet, with phase. ---
// phase: 'MVP' | 'Phase 2' | 'Auto' (automatic MVP logic) | 'Not estimated' | 'Open question'
export const WBS = {
  access: { epic: 'Platform Access and Roles Control', story: 'Access the platform', phase: 'MVP' },
  superAdmin: { epic: 'Platform Access and Roles Control', story: 'Super Admin Control', phase: 'MVP' },
  deptAdmin: { epic: 'Platform Access and Roles Control', story: 'Department Admin Control', phase: 'Phase 2' },
  techAccess: { epic: 'Platform Access and Roles Control', story: 'Internal & 3P Technician Control', phase: 'MVP' },
  partnerAccess: { epic: 'Platform Access and Roles Control', story: 'Partner Access Control', phase: 'MVP' },
  cxAccess: { epic: 'Platform Access and Roles Control', story: 'CX Agent Access Control', phase: 'MVP' },
  goodsInAccess: { epic: 'Platform Access and Roles Control', story: 'Warehouse Goods-In Access Control', phase: 'MVP' },
  singleRma: { epic: 'RMA Requesting & Initiation', story: 'Single RMA Submission (Manual)', phase: 'MVP' },
  bulkRma: { epic: 'RMA Requesting & Initiation', story: 'Bulk RMA Initiation', phase: 'MVP' },
  rules: { epic: 'RMA Requesting & Initiation', story: 'Request Processing (Automated Logic)', phase: 'Auto' },
  proforma: { epic: 'RMA Requesting & Initiation', story: 'Proforma Setup', phase: 'MVP' },
  docs: { epic: 'RMA Requesting & Initiation', story: 'Document & Notification Sync', phase: 'Auto' },
  review: { epic: 'RMA Approval & Queue Management', story: 'Request Review (Manual Approval)', phase: 'MVP' },
  correction: { epic: 'RMA Approval & Queue Management', story: 'Request Data Correction & Re-assignment', phase: 'MVP' },
  history: { epic: 'RMA Approval & Queue Management', story: 'RMA History & Lookup', phase: 'MVP' },
  comms: { epic: 'RMA Approval & Queue Management', story: 'Communication Sync', phase: 'MVP' },
  receipt: { epic: 'Warehouse Logistics & Goods-In', story: 'Goods-In Receipt & Scanning', phase: 'MVP' },
  verify: { epic: 'Warehouse Logistics & Goods-In', story: 'Physical Unit Verification', phase: 'MVP' },
  assign: { epic: 'Warehouse Logistics & Goods-In', story: 'Location & Tech Assignment', phase: 'MVP' },
  diagnosis: { epic: 'Technical Service & Repair Lifecycle', story: 'Technician diagnosis', phase: 'MVP' },
  serviceData: { epic: 'Technical Service & Repair Lifecycle', story: 'Service Data Entry', phase: 'MVP' },
  outcome: { epic: 'Technical Service & Repair Lifecycle', story: 'Repair Outcome & Hand-off', phase: 'MVP' },
  productDb: { epic: 'Knowledge Base', story: 'Foundational Product Database', phase: 'MVP' },
  engKb: { epic: 'Knowledge Base', story: 'Engineering Knowledge Base', phase: 'MVP' },
  compliance: { epic: 'Knowledge Base', story: 'Compliance & Embargo Control', phase: 'MVP' },
  wiki: { epic: 'Knowledge Base', story: 'Engineering Knowledge Base (Wiki)', phase: 'Phase 2' },
  opsDash: { epic: 'Analytics & Reporting', story: 'Service Center Operational Dashboard', phase: 'Phase 2' },
  margin: { epic: 'Analytics & Reporting', story: 'Profitability & Margin Analysis', phase: 'Phase 2' },
  partnerPortal: { epic: 'Analytics & Reporting', story: 'Partner Performance Portal', phase: 'Phase 2' },
  export: { epic: 'Analytics & Reporting', story: 'Custom Report Export', phase: 'Phase 2' },
  sapMaster: { epic: 'SAP Business One Integration', story: 'Master Data Synchronization', phase: 'Phase 2' },
  sapFinance: { epic: 'SAP Business One Integration', story: 'Automated Financial Processing', phase: 'Phase 2' },
  sapParts: { epic: 'SAP Business One Integration', story: 'Live Inventory & Spare Parts', phase: 'Phase 2' },
  sapEquip: { epic: 'SAP Business One Integration', story: 'Equipment Card & Forecasting', phase: 'Phase 2' },
  // Scope items with no WBS story (from the coverage check)
  refurb: { epic: 'Not in WBS', story: 'Internal refurb jobs (UBS to B-Stock)', phase: 'Not estimated' },
  estimateLoop: { epic: 'Not in WBS', story: 'Out-of-warranty estimate approval loop', phase: 'Not estimated' },
  b2bLookup: { epic: 'Scope only', story: 'B2B RMA lookup screen with 30-day heat map', phase: 'Open question' },
  rulesAdmin: { epic: 'Scope only', story: 'Editable approval rules screen', phase: 'Open question' },
  centresSetup: { epic: 'Scope only', story: 'Warehouse / location set-up', phase: 'Open question' },
  courier: { epic: 'Scope only', story: 'Courier label API', phase: 'Not estimated' },
};

export const PHASE_CLASS = {
  MVP: 'ph-mvp', 'Phase 2': 'ph-p2', Auto: 'ph-auto', 'Not estimated': 'ph-ne', 'Open question': 'ph-oq',
};
export const PHASE_LABEL = {
  MVP: 'MVP', 'Phase 2': 'Phase 2', Auto: 'Auto', 'Not estimated': 'Not estimated', 'Open question': 'Open question',
};

// Route -> roles allowed. Anything else lands on the 403 page with the reason.
export const ACCESS = {
  '/dashboard': ['retailer', 'distributor', 'cx', 'goodsin', 'tech', 'admin', 'manager'],
  '/rma/new': ['retailer', 'cx', 'admin'],
  '/rma/bulk': ['retailer', 'cx', 'admin'],
  '/rmas': ['retailer', 'cx', 'admin', 'manager'],
  '/queue': ['cx', 'admin'],
  '/proforma': ['cx', 'admin'],
  '/alerts': ['cx', 'admin'],
  '/goods-in': ['goodsin', 'admin'],
  '/jobs': ['tech', 'admin'],
  '/knowledge': ['tech', 'admin'],
  '/products': ['retailer', 'distributor', 'cx', 'tech', 'admin', 'manager'],
  '/admin/users': ['admin'],
  '/admin/roles': ['admin', 'manager'],
  '/admin/centres': ['admin'],
  '/admin/rules': ['admin'],
  '/admin/fields': ['admin'],
  '/admin/audit': ['admin'],
  '/reports': ['manager', 'admin'],
  '/reports/export': ['manager', 'admin'],
  '/reports/margin': ['manager', 'admin'],
  '/partner-reports': ['retailer', 'distributor'],
};

// Why a role is blocked, quoting the WBS acceptance criteria.
export const DENY_REASON = {
  goodsin: 'Warehouse Goods-In Access Control: "The system must restrict this role from accessing financial, technical repair, or product database information."',
  distributor: 'Request Processing (Automated Logic): "System must deny RMA requests for users with the Distributor role." Partner Access Control limits partners to their own data and to marketing / sales material.',
  retailer: 'Partner Access Control: "The system must restrict the user to viewing only RMAs associated with their own account." Partners have a limited view of the product database.',
  tech: 'Internal & 3P Technician Control: limited access - no vendor / cost information, no marketing assets, no approval queue.',
  cx: 'CX Agent Access Control covers RMA records, the approval queue and Freshdesk notes. Warehouse receiving and system set-up belong to other roles.',
  manager: 'Department Admin Control: department admins work in their own area - dashboards, reports and their department files.',
  admin: '',
};
