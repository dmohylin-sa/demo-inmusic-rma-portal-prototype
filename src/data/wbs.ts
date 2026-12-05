import type { Phase } from './types';

// Every story of the Dec 2 v2 WBS ('Copy of v2 [Dec 2 updated version] with rates [InMusic] WBS & Estimation from
// Geniusee.xlsx', sheet 'WBS & Development Efforts'). Shown only in the presenter panel (key P) and on the
// Demo menu's coverage page, never on client screens. No hours anywhere.

export interface Story { row: number; title: string; epic: string; phase: Phase; where: string }

export const STORIES: Story[] = [
  { row: 23, title: 'Access the platform', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Sign-in, role dashboards, sign-in log' },
  { row: 24, title: 'Super Admin Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Users, Fields, everything visible incl. costs' },
  { row: 25, title: 'Department Admin Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Department files on products, department dashboard' },
  { row: 26, title: 'Internal & 3P Technician Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Technician jobs and product view without costs' },
  { row: 27, title: 'Partner Access Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Partner RMAs and product library, embargo hidden' },
  { row: 28, title: 'CX Agent Access Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Approval queue, RMA edits, Freshdesk notes' },
  { row: 29, title: 'Warehouse Goods-In Access Control', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Simplified goods-in screens only' },
  { row: 30, title: 'Access Scoping (Brand / Location / Territory)', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Organisation scope, internal user centres, Roles' },
  { row: 31, title: 'Authentication (SSO & Native 2FA)', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Sign-in: Entra ID SSO for staff, password + 2FA for partners' },
  { row: 32, title: 'Partner Organisation & User Management', epic: 'Platform Access and Roles Control', phase: 'MVP', where: 'Partner organisations and their staff logins' },
  { row: 33, title: 'Per-User Permission Exceptions', epic: 'Platform Access and Roles Control', phase: 'Future', where: 'Preview on an organisation\'s staff list' },
  { row: 35, title: 'Single RMA Submission (Manual)', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'New RMA request' },
  { row: 36, title: 'Internal RMA Creation', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'New internal job (technicians, CX)' },
  { row: 37, title: 'Bulk RMA Initiation', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'Bulk upload (CSV)' },
  { row: 38, title: 'Request Processing (Automated Logic)', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'Live check on the request form, queue reasons' },
  { row: 39, title: 'Proforma Setup', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'PROFORMA contacts' },
  { row: 40, title: 'Document & Notification Sync', epic: 'RMA Requesting & Initiation', phase: 'MVP', where: 'RMA PDF with QR and barcode, courier label, approval email' },
  { row: 42, title: 'Request Review (Manual Approval)', epic: 'RMA Approval & Queue Management', phase: 'MVP', where: 'Approval queue' },
  { row: 43, title: 'Request Data Correction & Re-assignment', epic: 'RMA Approval & Queue Management', phase: 'MVP', where: 'Amend on the RMA, serial hover' },
  { row: 44, title: 'RMA History & Lookup', epic: 'RMA Approval & Queue Management', phase: 'MVP', where: 'RMA lookup, unit history, days heat' },
  { row: 45, title: 'Communication Sync', epic: 'RMA Approval & Queue Management', phase: 'MVP', where: 'Notes, Contact Support, media, Freshdesk sync' },
  { row: 47, title: 'Goods-In Receipt & Scanning', epic: 'Warehouse Logistics & Goods-In', phase: 'MVP', where: 'Scan & receive' },
  { row: 48, title: 'Physical Unit Verification', epic: 'Warehouse Logistics & Goods-In', phase: 'MVP', where: 'Verify step, discrepancy alert to CX' },
  { row: 49, title: 'Location & Tech Assignment', epic: 'Warehouse Logistics & Goods-In', phase: 'MVP', where: 'Book location and technician' },
  { row: 51, title: 'Technician diagnosis', epic: 'Technical Service & Repair Lifecycle', phase: 'MVP', where: 'Jobs waiting, DNR and recall on open, repair clock' },
  { row: 52, title: 'Service Data Entry', epic: 'Technical Service & Repair Lifecycle', phase: 'MVP', where: 'Parts, labour, fault categories, overrides' },
  { row: 53, title: 'Repair Outcome & Hand-off', epic: 'Technical Service & Repair Lifecycle', phase: 'MVP', where: 'Complete, or switch to Replacement / Credit and hand off' },
  { row: 55, title: 'Foundational Product Database', epic: 'Knowledge Base', phase: 'MVP', where: 'Product database: SKUs, regional SKUs, EANs, DNR' },
  { row: 56, title: 'Engineering Knowledge Base', epic: 'Knowledge Base', phase: 'MVP', where: 'Documents tab on the job, engineering library' },
  { row: 57, title: 'Embargo Control', epic: 'Knowledge Base', phase: 'MVP', where: 'Embargo dates, recall notices' },
  { row: 58, title: 'Engineering Knowledge Base (Wiki)', epic: 'Knowledge Base', phase: 'Phase 2', where: 'Repair wiki' },
  { row: 59, title: 'Compliance Document Hosting', epic: 'Knowledge Base', phase: 'Future', where: 'Preview on the product\'s compliance tab' },
  { row: 61, title: 'Service Center Operational Dashboard', epic: 'Analytics & Reporting', phase: 'MVP', where: 'Operations dashboard' },
  { row: 62, title: 'Profitability & Margin Analysis', epic: 'Analytics & Reporting', phase: 'MVP', where: 'Repair or credit, cost flag on the job' },
  { row: 63, title: 'Partner Performance Portal', epic: 'Analytics & Reporting', phase: 'MVP', where: 'Partner reports' },
  { row: 64, title: 'Custom Report Export', epic: 'Analytics & Reporting', phase: 'MVP', where: 'Report export' },
  { row: 66, title: 'Master Data Synchronization', epic: 'SAP Business One Integration', phase: 'Phase 2', where: 'SAP data: live sync' },
  { row: 67, title: 'Automated Financial Processing', epic: 'SAP Business One Integration', phase: 'Phase 2', where: 'Hand-offs create SAP orders' },
  { row: 68, title: 'Live Inventory & Spare Parts', epic: 'SAP Business One Integration', phase: 'Phase 2', where: 'Live stock in parts used, stock-based outcome' },
  { row: 69, title: 'Equipment Card & Forecasting', epic: 'SAP Business One Integration', phase: 'Phase 2', where: 'Equipment card on the RMA, parts forecast' },
  { row: 70, title: 'Mocked SAP Product Data Source', epic: 'SAP Business One Integration', phase: 'MVP', where: 'SAP data (mocked): cost, price, stock, spare parts' },
  { row: 72, title: 'Proof-of-Purchase Verification', epic: 'AI & Automation', phase: 'MVP', where: 'POP check on the request and in the queue' },
  { row: 73, title: 'Technician Diagnostic Recommendations', epic: 'AI & Automation', phase: 'Future', where: 'Preview on the job\'s diagnosis' },
  { row: 74, title: 'Predictive Parts Requirement & Reorder Prompt', epic: 'AI & Automation', phase: 'Future', where: 'Preview on the approval queue' },
  { row: 76, title: 'Activity Audit Log (Capture & View)', epic: 'Audit Trail & Activity Logging', phase: 'Phase 2', where: 'Activity log' },
  { row: 77, title: 'Audit Log Export', epic: 'Audit Trail & Activity Logging', phase: 'Phase 2', where: 'Activity log export' },
];

export const storyByRow = (row: number) => STORIES.find((s) => s.row === row);

/**
 * WBS rows per screen, for the presenter panel. Keys are route patterns as matched in App.tsx.
 * Pages may add notes of their own with <PresenterNote>.
 */
export const SCREEN_ROWS: Record<string, number[]> = {
  '/login': [23, 31],
  '/dashboard': [23, 25, 27, 28, 61],
  '/rmas': [44, 27, 30],
  '/rmas/:id': [43, 44, 45, 40, 69],
  '/rma/new': [35, 38, 40, 72, 39],
  '/rma/bulk': [37, 38],
  '/queue': [42, 72, 74],
  '/handoffs': [53, 48, 67],
  '/proforma': [39],
  '/goods-in': [47, 48, 49, 29],
  '/jobs': [51, 36, 26],
  '/jobs/:id': [51, 52, 53, 56, 62, 68, 73],
  '/products': [55, 27, 57, 26],
  '/products/:id': [55, 57, 25, 70, 59],
  '/knowledge': [56, 58],
  '/reports': [61],
  '/reports/margin': [62],
  '/reports/export': [64],
  '/partner-reports': [63],
  '/admin/users': [24, 30],
  '/admin/orgs': [32, 30, 33],
  '/admin/orgs/:id': [32, 30, 33],
  '/admin/roles': [30, 24],
  '/admin/centres': [49, 30],
  '/admin/fields': [24],
  '/admin/sign-ins': [23, 31],
  '/admin/activity': [76, 77],
  '/admin/sap': [70, 66, 69],
  '/demo/coverage': [],
};
