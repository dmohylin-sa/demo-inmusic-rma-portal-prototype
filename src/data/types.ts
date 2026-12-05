// The demo's data model, read from the Dec 2 v2 WBS (46 stories). Every record in the demo is fictional.

/** Delivery phase of a WBS story. 'Future' = Future Phases. */
export type Phase = 'MVP' | 'Phase 2' | 'Future';
/** What the header switch shows: the MVP alone, or the MVP plus Phase 2 (Future items appear as marked previews). */
export type Scope = 'mvp' | 'p2';

/** The fixed, predefined roles (WBS row 30: custom roles are out of scope for MVP). */
export type RoleKey = 'superadmin' | 'deptadmin' | 'cx' | 'goodsin' | 'tech' | 'retailer' | 'distributor';
export type Department = 'CX' | 'Service' | 'Product' | 'Compliance' | 'Warehouse';
/** Row 31: internal staff sign in with company SSO (Entra ID); partners with email, password and a 2FA code. */
export type AuthMethod = 'sso' | 'native';

export interface User {
  id: string;
  name: string;
  email: string;
  role: RoleKey;
  title: string;
  /** Department Admins only (row 25). */
  dept?: Department;
  /** Partner staff (retailer, distributor, 3P technician) belong to an organisation and inherit its scope (row 32). */
  orgId?: string;
  /** Internal staff are scoped individually to service centres / warehouses (row 30). Empty = all. */
  centreIds?: string[];
  auth: AuthMethod;
  active: boolean;
  /** One of the people on the sign-in page and in the Demo menu's role switch. */
  demo?: boolean;
  createdAt: string;
  /** Future Phases (row 33): per-user exceptions on top of the organisation's scope. */
  exceptions?: { brandsAdd?: string[]; brandsRemove?: string[]; note?: string } | null;
}

export type OrgType = 'retailer' | 'distributor' | '3p';
export type OrgStatus = 'active' | 'suspended' | 'deactivated';

/** A partner organisation and the scope every one of its staff logins inherits (row 32). */
export interface Organisation {
  id: string;
  name: string;
  type: OrgType;
  status: OrgStatus;
  country: string;
  /** Permitted brands. */
  brands: string[];
  /** Assigned service centre(s); for a 3P organisation, the centre it runs. */
  centreIds: string[];
  /** Territories (regions), e.g. 'USA', 'Europe'. Region definitions are to be confirmed (row 30). */
  territories: string[];
  /** Return rights: its users may raise RMAs at all (row 27). */
  returnRights: boolean;
  /** Repair rights: requests that pass the checks are approved automatically (row 38). */
  repairRights: boolean;
  /** Eligible for an inMusic-paid courier collection label (row 40). */
  labelEligible: boolean;
  billing: string;
  phone: string;
  email: string;
  stores: { id: string; name: string; address: string; zip: string }[];
  createdAt: string;
}

export interface ServiceCentre {
  id: string;
  code: string;
  name: string;
  type: 'Internal' | '3P';
  /** The 3P organisation that runs it. */
  orgId?: string;
  country: string;
  address: string;
  /** Countries it receives returns from. */
  regions: string[];
  courier: string;
  /** Pre-configured warehouse locations for goods-in (row 49). */
  locations: string[];
}

export type Territory = 'USA' | 'Canada' | 'Europe' | 'Japan' | 'Australia';
export type SapRegion = 'USA' | 'CA' | 'UK' | 'EU' | 'JP' | 'AU';

export type FileArea = 'marketing' | 'service' | 'compliance';
export type FileKind =
  | 'Service manual' | 'Schematic' | 'Test application' | 'ECN' | 'BOM' | 'How-to video' | 'How-to document'
  | 'Images' | 'Sales deck' | 'Spec sheet' | 'Declaration of conformity' | 'Certificate' | 'Test report';

export interface ProductFile {
  id: string;
  name: string;
  area: FileArea;
  kind: FileKind;
  size: string;
  /** Embargoed files stay hidden from partners until this date (row 57). */
  embargoDate?: string | null;
  /** Department that owns it (row 25: department admins manage their own area's files). */
  dept: Department;
  updatedAt: string;
  /** How many times partners or technicians opened it in the last 30 days (shown as "most used"). */
  opens30d: number;
}

export interface SparePart {
  sku: string;
  desc: string;
  /** Unit cost from the (mocked) SAP data source, USD. */
  cost: number;
  /** Stock by service centre id, from the mocked SAP source in MVP (row 70), live in Phase 2 (row 68). */
  stock: Record<string, number>;
}

export interface Product {
  id: string;
  /** 4-digit product identifier inside the serial number. */
  pid: string;
  /** Parent SKU (row 55). */
  sku: string;
  brand: string;
  name: string;
  short: string;
  category: string;
  engineeringCode: string;
  /** Regional SAP SKUs (row 55). */
  sapSkus: Record<SapRegion, string>;
  eans: Partial<Record<SapRegion, string>>;
  /** Do Not Repair per territory (row 55). */
  dnr: Record<Territory, boolean>;
  embargoDate: string | null;
  /** Active recall: a high-visibility notice for inMusic staff only (row 57). */
  recall: { title: string; text: string; since: string } | null;
  eol: boolean;
  /** Read from the mocked SAP data source in MVP (row 70). */
  sap: { cost: number; tradePrice: number; msrp: number; currency: 'USD'; lastSync: string };
  parts: SparePart[];
  files: ProductFile[];
  dateAdded: string;
  lastModified: { at: string; by: string };
}

export type StatusKey =
  | 'PENDING' | 'APPROVED' | 'DECLINED' | 'RECEIVED' | 'WITH_TECH' | 'ISO_SPARES' | 'ISO_INFO'
  | 'ESTIMATE' | 'AWAIT_CUST' | 'COMPLETE';
export type WorkOrder = 'Repair' | 'Re-Repair' | 'Replace' | 'Credit' | 'Estimate';
/** Row 42: the agent toggles Warranty, GOGW (goodwill) or Cost Estimate. */
export type Warranty = 'Warranty' | 'GOGW' | 'Cost Estimate';
export type Condition = 'Like New' | 'Slightly Used' | 'Used' | 'Heavily Used' | 'Damaged';

export interface RuleCheck { id: string; label: string; pass: boolean | 'flag'; detail: string }
export interface Evaluation {
  decision: 'approved' | 'pending' | 'denied';
  approved: boolean;
  checks: RuleCheck[];
  reasons: string[];
  warranty: Warranty | null;
  serviceCentreId: string | null;
}

/** Row 72: the client's Azure AI document check on an uploaded proof of purchase. */
export interface PopCheck {
  verdict: 'valid' | 'suspicious' | 'unreadable';
  confidence: number;
  findings: string[];
  checkedAt: string;
}

export interface Note {
  id: string;
  at: string;
  who: string;
  role: RoleKey;
  text: string;
  /** Internal notes are for staff and 3P centres only; public notes reach the customer through Freshdesk (row 45). */
  visibility: 'internal' | 'public';
}

export interface ActivityItem {
  at: string;
  who: string;
  type: 'created' | 'status' | 'edit' | 'freshdesk' | 'email' | 'doc' | 'goodsin' | 'service' | 'outcome' | 'sap' | 'note' | 'ai';
  text: string;
  visibility: 'internal' | 'public';
}

export interface Rma {
  id: string;
  /** Customer RMA, or an internal service job (row 36: B-Stock refurbs, 3P centre jobs). */
  kind: 'customer' | 'internal';
  reqNo: string;
  /** Issued on approval; internal jobs get an INT- number. */
  rmaNo: string | null;
  status: StatusKey;
  createdAt: string;
  lastUpdated: string;
  raisedVia: 'portal' | 'bulk' | 'agent' | 'internal';
  raisedBy: string;
  raisedById: string;
  orgId: string | null;
  orgName: string;
  proformaId: string | null;
  storeId: string | null;
  customerRef: string;
  customerName: string;
  customerAddress: string;
  returnAddress: string;
  phone: string;
  email: string;
  country: string;
  /** Linked Freshdesk ticket (row 45: a Freshdesk ticket never creates an RMA by itself). */
  ticketNo: string | null;
  serial: string;
  productId: string;
  productName: string;
  brand: string;
  purchaseDate: string | null;
  popFile: string | null;
  popCheck: PopCheck | null;
  faultDescription: string;
  condition: Condition;
  conditionComment: string;
  soldAs: 'New' | 'B-Stock' | 'C-Stock';
  accessories: string[];
  media: string[];
  workOrder: WorkOrder;
  notes: string;
  serviceCentreId: string;
  warranty: Warranty;
  autoDecision: Evaluation | null;
  declineReason: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  /** Goods-in (rows 47-49). */
  dateReceived: string | null;
  receivedBy: string | null;
  received: {
    serial: string;
    productId: string;
    condition: Condition;
    conditionComment: string;
    accessories: string[];
    photos: string[];
    discrepancies: string[];
    reviewed: boolean;
    reviewedBy?: string;
    at: string;
    by: string;
  } | null;
  location: string | null;
  techId: string | null;
  dateAssigned: string | null;
  /** Repair clock (rows 51, 53, 61). */
  repairStartedAt: string | null;
  repairSeconds: number;
  dateCompleted: string | null;
  service: {
    partsUsed: { sku: string; qty: number }[];
    partsNeeded: { sku: string; qty: number }[];
    labourMins: number;
    faultCategories: string[];
    estimate: { parts: number; labour: number; shipping: number; currency: 'USD' } | null;
    externalNotes: string;
    internalNotes: string;
  };
  engineerMedia: { name: string; kind: 'photo' | 'video' }[];
  /** Row 53: repair not possible, the work order switches to Replacement or Credit and CX / admin process it. */
  handoff: {
    type: 'Replacement' | 'Credit';
    reason: string;
    at: string;
    by: string;
    processed: boolean;
    processedBy?: string;
    processedAt?: string;
    /** Phase 2 (row 67): the SAP order the portal created. */
    sapOrder?: string;
  } | null;
  courierLabel: string | null;
  trackingNo: string | null;
  notesThread: Note[];
  activity: ActivityItem[];
  /** People who starred it for follow-up. */
  followBy: string[];
}

export interface ProformaContact {
  id: string;
  name: string;
  kind: 'Artist' | 'End user';
  country: string;
  email: string;
  phone: string;
  address: string;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  at: string;
  kind: 'approval' | 'mismatch' | 'handoff' | 'message' | 'status' | 'assigned' | 'recall' | 'sap';
  title: string;
  text: string;
  rmaId?: string;
  /** Who sees it: roles, or named users. */
  roles?: RoleKey[];
  userIds?: string[];
  readBy: string[];
}

/** Row 23 / 31: every sign-in attempt, success or failure. */
export interface LoginEvent {
  id: string;
  at: string;
  userId: string | null;
  email: string;
  ip: string;
  method: 'SSO (Entra ID)' | 'Password' | 'Password + 2FA';
  ok: boolean;
  reason?: string;
}

/** Phase 2 (row 76): immutable record of critical actions. */
export interface AuditEvent {
  id: string;
  at: string;
  actorId: string;
  actorName: string;
  action: string;
  entity: 'RMA' | 'User' | 'Organisation' | 'Product' | 'Role';
  entityId: string;
  detail: string;
}

/** Row 24: the Super Admin can change any field or create new fields on the RMA record. */
export interface RmaField {
  key: string;
  label: string;
  group: 'Request' | 'Product' | 'Customer' | 'Service' | 'Logistics';
  type: 'text' | 'date' | 'select' | 'number' | 'toggle';
  /** Shown to partners in their RMA view (B2B fields). */
  partnerVisible: boolean;
  required: boolean;
  custom?: boolean;
}

/** Row 63: Freshdesk customer-satisfaction trend per partner organisation. */
export interface CsatPoint { orgId: string; month: string; score: number; responses: number }

export interface DbState {
  users: User[];
  orgs: Organisation[];
  centres: ServiceCentre[];
  products: Product[];
  rmas: Rma[];
  proforma: ProformaContact[];
  notifications: Notification[];
  logins: LoginEvent[];
  audit: AuditEvent[];
  fields: RmaField[];
  csat: CsatPoint[];
  /** Number sequences for request, RMA and ticket numbers. */
  seq: { req: number; ticket: number; int: number; rma: Record<string, number> };
  /** Phase 2 (row 66): last SAP master-data sync. */
  sapSync: { at: string; products: number; equipmentCards: number } | null;
}
