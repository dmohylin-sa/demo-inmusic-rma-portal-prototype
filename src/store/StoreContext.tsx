// Shared in-browser state for every role: an RMA raised by a retailer shows up in the CX queue, then at goods-in,
// then on the technician's bench. Kept in localStorage; "Reset demo data" in the Demo menu restores it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  ActivityItem, AuditEvent, DbState, LoginEvent, Note, Notification, Organisation, Product, ProductFile, ProformaContact,
  RmaField, Rma, RoleKey, StatusKey, User, Warranty, WorkOrder, Condition,
} from '../data/types';
import { freshState } from '../data/seed';
import { STATUS } from '../data/constants';
import { evaluateRequest, checkPop } from '../lib/rules';
import { nowIso, uid } from '../lib/format';
import * as scope from './scope';

const KEY = 'inmusic-rma-portal-v2';
const SESSION_KEY = 'inmusic-rma-portal-v2:user';

function load(): DbState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DbState;
  } catch { /* storage unavailable: start fresh */ }
  return freshState();
}
function loadSession(): string | null {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}

const REGION_OF_CENTRE: Record<string, string> = { 'US-RNO': 'US', 'CA-3P': 'US', 'UK-ASV': 'UK', 'DE-3P': 'EU', 'BNL-3P': 'EU', 'ES-3P': 'EU' };

export interface RequestForm {
  orgId: string | null;
  proformaId: string | null;
  storeId: string | null;
  customerRef: string;
  customerName: string;
  customerAddress: string;
  returnAddress: string;
  phone: string;
  email: string;
  country: string;
  ticketNo: string | null;
  serial: string;
  productId: string;
  purchaseDate: string | null;
  popFile: string | null;
  faultDescription: string;
  condition: Condition;
  conditionComment: string;
  soldAs: Rma['soldAs'];
  accessories: string[];
  media: string[];
  workOrder: WorkOrder;
  notes: string;
  via: Rma['raisedVia'];
}

export interface InternalJobForm {
  productId: string;
  serial: string;
  serviceCentreId: string;
  faultDescription: string;
  soldAs: Rma['soldAs'];
  start: boolean;
}

export interface VerifyForm {
  serial: string;
  productId: string;
  condition: Condition;
  conditionComment: string;
  accessories: string[];
  photos: string[];
}

function makeStore(update: (fn: (d: DbState) => void) => DbState, getDb: () => DbState, getMe: () => User | null) {
  const who = () => getMe()?.name || 'System';
  const act = (r: Rma, type: ActivityItem['type'], text: string, visibility: ActivityItem['visibility'] = 'internal', by?: string) => {
    r.activity.push({ at: nowIso(), who: by || who(), type, text, visibility });
    r.lastUpdated = nowIso();
  };
  const fd = (r: Rma, text: string) => { if (r.ticketNo) act(r, 'freshdesk', `Freshdesk #${r.ticketNo}: ${text}`, 'internal', 'Freshdesk'); };
  const notify = (d: DbState, n: Omit<Notification, 'id' | 'at' | 'readBy'>) => { d.notifications.unshift({ id: uid('n'), at: nowIso(), readBy: [], ...n }); };
  const audit = (d: DbState, action: string, entity: AuditEvent['entity'], entityId: string, detail: string) => {
    const me = getMe();
    d.audit.unshift({ id: uid('a'), at: nowIso(), actorId: me?.id || 'system', actorName: me?.name || 'System', action, entity, entityId, detail });
  };
  const find = (d: DbState, id: string) => d.rmas.find((x) => x.id === id);
  const issueRmaNo = (d: DbState, r: Rma) => {
    const region = REGION_OF_CENTRE[r.serviceCentreId] || 'US';
    d.seq.rma[region] = (d.seq.rma[region] || 100000) + 1;
    r.rmaNo = `RMA-${region}-${d.seq.rma[region]}`;
  };
  const stopClock = (r: Rma) => {
    if (r.repairStartedAt) {
      r.repairSeconds += Math.max(0, Math.round((Date.now() - new Date(r.repairStartedAt).getTime()) / 1000));
      r.repairStartedAt = null;
    }
  };
  /** Approval: number, PDF with QR and barcode, courier label if eligible, email, Freshdesk fields (row 40). */
  const approveDraft = (d: DbState, r: Rma, by: string) => {
    issueRmaNo(d, r);
    r.status = 'APPROVED';
    r.approvedAt = nowIso();
    r.approvedBy = by;
    const org = r.orgId ? d.orgs.find((o) => o.id === r.orgId) : null;
    const centre = d.centres.find((c) => c.id === r.serviceCentreId);
    act(r, 'status', `Approved - ${r.rmaNo} issued`, 'public', by);
    act(r, 'doc', `RMA PDF generated with QR code and barcode`, 'public', 'System');
    if (org?.labelEligible && centre) {
      r.courierLabel = `${centre.courier} collection label`;
      r.trackingNo = `${centre.courier.slice(0, 3).toUpperCase()}${String(d.seq.ticket).slice(-4)}${r.rmaNo?.slice(-4)}`;
      act(r, 'doc', `${centre.courier} courier label created (inMusic-paid collection)`, 'public', 'System');
    }
    act(r, 'email', `"RMA Approved" email sent to ${r.email} with the PDF${r.courierLabel ? ' and label' : ''}`, 'public', 'System');
    fd(r, `fields updated: RMA number ${r.rmaNo}, product ${r.productName}, serial ${r.serial}`);
  };

  return {
    // ---------------------------------------------------------------- session
    recordLogin(e: Omit<LoginEvent, 'id' | 'at'>) { update((d) => { d.logins.unshift({ id: uid('l'), at: nowIso(), ...e }); }); },

    // ---------------------------------------------------------------- requests (rows 35-40, 72)
    submitRma(f: RequestForm) {
      let created: Rma | null = null;
      const db = getDb();
      const org = f.orgId ? db.orgs.find((o) => o.id === f.orgId) || null : null;
      const popCheck = f.popFile ? checkPop(f.popFile) : null;
      const evaluation = evaluateRequest({
        org, proforma: !!f.proformaId, country: f.country, serial: f.serial, productId: f.productId, purchaseDate: f.purchaseDate,
        popFile: f.popFile, popCheck, workOrder: f.workOrder, condition: f.condition,
      }, db.products);
      if (evaluation.decision === 'denied') return { rma: null, evaluation };
      update((d) => {
        const me = getMe();
        const product = d.products.find((p) => p.id === f.productId);
        d.seq.req += 1;
        d.seq.ticket += 1;
        const ticket = f.ticketNo || String(d.seq.ticket);
        const r: Rma = {
          id: uid('r'), kind: 'customer', reqNo: `REQ-${d.seq.req}`, rmaNo: null, status: 'PENDING', createdAt: nowIso(), lastUpdated: nowIso(),
          raisedVia: f.via, raisedBy: me?.name || 'System', raisedById: me?.id || 'system',
          orgId: org?.id || null, orgName: org?.name || (f.proformaId ? 'PROFORMA' : '-'), proformaId: f.proformaId, storeId: f.storeId,
          customerRef: f.customerRef, customerName: f.customerName, customerAddress: f.customerAddress, returnAddress: f.returnAddress || f.customerAddress,
          phone: f.phone, email: f.email, country: f.country, ticketNo: ticket, serial: f.serial, productId: f.productId,
          productName: product?.name || '-', brand: product?.brand || '-', purchaseDate: f.purchaseDate, popFile: f.popFile, popCheck,
          faultDescription: f.faultDescription, condition: f.condition, conditionComment: f.conditionComment, soldAs: f.soldAs,
          accessories: f.accessories, media: f.media, workOrder: f.workOrder, notes: f.notes,
          serviceCentreId: evaluation.serviceCentreId || 'US-RNO', warranty: evaluation.warranty || 'Warranty', autoDecision: evaluation,
          declineReason: null, approvedAt: null, approvedBy: null, dateReceived: null, receivedBy: null, received: null, location: null,
          techId: null, dateAssigned: null, repairStartedAt: null, repairSeconds: 0, dateCompleted: null,
          service: { partsUsed: [], partsNeeded: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '' },
          engineerMedia: [], handoff: null, courierLabel: null, trackingNo: null, notesThread: [], activity: [], followBy: [],
        };
        act(r, 'created', `Request raised via ${f.via === 'bulk' ? 'bulk CSV upload' : f.via === 'agent' ? 'CX agent' : 'the partner portal'}`, 'public');
        if (popCheck) act(r, 'ai', `Proof of purchase checked by Azure AI: ${popCheck.verdict} (${Math.round(popCheck.confidence * 100)}%)`, 'internal', 'Azure AI');
        fd(r, f.ticketNo ? `existing ticket updated with request ${r.reqNo}` : `ticket created for request ${r.reqNo}`);
        if (evaluation.approved) approveDraft(d, r, 'Automatic approval');
        else {
          act(r, 'status', `Pending approval: ${evaluation.reasons.join('; ')}`, 'public', 'System');
          notify(d, { kind: 'approval', title: `${r.reqNo} needs a decision`, text: evaluation.reasons[0] || 'Manual review', rmaId: r.id, roles: ['cx'] });
        }
        audit(d, 'RMA created', 'RMA', r.reqNo, evaluation.approved ? `approved automatically as ${r.rmaNo}` : 'sent to the approval queue');
        d.rmas.unshift(r);
        created = r;
      });
      return { rma: created as Rma | null, evaluation };
    },

    createInternalJob(f: InternalJobForm) {
      let id = '';
      update((d) => {
        const me = getMe();
        const product = d.products.find((p) => p.id === f.productId);
        const centre = d.centres.find((c) => c.id === f.serviceCentreId);
        d.seq.int += 1;
        const no = `INT-${d.seq.int}`;
        id = uid('r');
        const r: Rma = {
          id, kind: 'internal', reqNo: no, rmaNo: no, status: f.start ? 'WITH_TECH' : 'RECEIVED', createdAt: nowIso(), lastUpdated: nowIso(),
          raisedVia: 'internal', raisedBy: me?.name || '-', raisedById: me?.id || '-', orgId: null, orgName: 'Internal job', proformaId: null, storeId: null,
          customerRef: f.soldAs === 'B-Stock' ? 'B-Stock refurbishment' : 'Internal rework', customerName: 'inMusic stock', customerAddress: centre?.address || '',
          returnAddress: centre?.address || '', phone: '-', email: '-', country: centre?.country || 'US', ticketNo: null, serial: f.serial,
          productId: f.productId, productName: product?.name || '-', brand: product?.brand || '-', purchaseDate: null, popFile: null, popCheck: null,
          faultDescription: f.faultDescription, condition: 'Used', conditionComment: '', soldAs: f.soldAs, accessories: [], media: [], workOrder: 'Repair', notes: '',
          serviceCentreId: f.serviceCentreId, warranty: 'Warranty', autoDecision: null, declineReason: null, approvedAt: nowIso(), approvedBy: me?.name || null,
          dateReceived: nowIso(), receivedBy: me?.name || null, received: null, location: centre?.locations[0] || null,
          techId: me?.role === 'tech' ? me.id : null, dateAssigned: me?.role === 'tech' ? nowIso() : null,
          repairStartedAt: f.start ? nowIso() : null, repairSeconds: 0, dateCompleted: null,
          service: { partsUsed: [], partsNeeded: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '' },
          engineerMedia: [], handoff: null, courierLabel: null, trackingNo: null, notesThread: [], activity: [], followBy: [],
        };
        act(r, 'created', 'Internal job created - no customer, no proof of purchase, no Freshdesk ticket');
        if (f.start) act(r, 'status', 'Started - repair clock running');
        audit(d, 'Internal job created', 'RMA', no, product?.name || '');
        d.rmas.unshift(r);
      });
      return id;
    },

    createProforma(c: Omit<ProformaContact, 'id' | 'createdAt' | 'createdBy'>) {
      let id = '';
      update((d) => {
        id = `PF-${String(d.proforma.length + 1).padStart(4, '0')}`;
        d.proforma.unshift({ ...c, id, createdAt: nowIso(), createdBy: who() });
      });
      return id;
    },

    // ---------------------------------------------------------------- review (rows 42-45)
    approveRma(id: string, opts: { warranty: Warranty; workOrder: WorkOrder; patch?: Partial<Rma>; changes?: string[] }) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        if (opts.patch) Object.assign(r, opts.patch);
        if (opts.changes?.length) act(r, 'edit', `Corrected before approval: ${opts.changes.join('; ')}`);
        r.warranty = opts.warranty;
        r.workOrder = opts.workOrder;
        approveDraft(d, r, who());
        audit(d, 'RMA approved', 'RMA', r.rmaNo || r.reqNo, `${r.warranty}, ${r.workOrder}`);
      });
      return getDb().rmas.find((x) => x.id === id)?.rmaNo || null;
    },
    declineRma(id: string, reason: string, note: string) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        r.status = 'DECLINED';
        r.declineReason = reason;
        act(r, 'status', `Declined: ${reason}${note ? ` - ${note}` : ''}`, 'public');
        fd(r, 'public note with the decline reason; customer emailed');
        audit(d, 'RMA declined', 'RMA', r.reqNo, reason);
      });
    },
    /** Row 43 corrections and re-assignment. Logged, and synced to the Freshdesk ticket fields. */
    amendRma(id: string, patch: Partial<Rma>, changes: string[]) {
      update((d) => {
        const r = find(d, id); if (!r || !changes.length) return;
        Object.assign(r, patch);
        act(r, 'edit', `Amended: ${changes.join('; ')}`);
        fd(r, 'ticket fields updated after a correction');
        audit(d, 'RMA amended', 'RMA', r.rmaNo || r.reqNo, changes.join('; '));
      });
    },
    /** Any manual status change posts a public note to Freshdesk, which notifies the customer (row 45). */
    setStatus(id: string, status: StatusKey, note = '') {
      update((d) => {
        const r = find(d, id); if (!r) return;
        const from = r.status;
        if (status === 'WITH_TECH' && !r.repairStartedAt) r.repairStartedAt = nowIso();
        if (status !== 'WITH_TECH') stopClock(r);
        if (status === 'COMPLETE' && !r.dateCompleted) r.dateCompleted = nowIso();
        r.status = status;
        act(r, 'status', `Status: ${STATUS[status].label}${note ? ` - ${note}` : ''}`, 'public');
        fd(r, `public note - status ${STATUS[status].label}; customer notified`);
        audit(d, 'RMA status changed', 'RMA', r.rmaNo || r.reqNo, `${STATUS[from].label} -> ${STATUS[status].label}`);
      });
    },
    addNote(id: string, text: string, visibility: Note['visibility']) {
      update((d) => {
        const r = find(d, id); const me = getMe(); if (!r || !me) return;
        r.notesThread.push({ id: uid('note'), at: nowIso(), who: me.name, role: me.role, text, visibility });
        act(r, 'note', visibility === 'internal' ? 'Internal note added' : me.role === 'retailer' ? 'Message to CX (Contact Support)' : 'Public note posted', visibility);
        fd(r, visibility === 'internal' ? 'private note added (FYI to agents)' : me.role === 'retailer' ? 'customer message added' : 'public note - customer emailed');
        if (me.role === 'retailer') notify(d, { kind: 'message', title: `Message on ${r.rmaNo || r.reqNo}`, text: text.slice(0, 90), rmaId: r.id, roles: ['cx'] });
      });
    },
    addMedia(id: string, names: string[], engineer = false) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        if (engineer) r.engineerMedia.push(...names.map((n) => ({ name: n, kind: (/\.(mp4|mov)$/i.test(n) ? 'video' : 'photo') as 'video' | 'photo' })));
        else r.media.push(...names);
        act(r, 'note', `${names.length} photo(s) or video(s) added`, 'public');
      });
    },

    // ---------------------------------------------------------------- goods-in (rows 47-49)
    receiveRma(id: string) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        r.status = 'RECEIVED';
        r.dateReceived = nowIso();
        r.receivedBy = who();
        act(r, 'goodsin', `Scanned in at goods-in by ${who()}`, 'public');
        fd(r, 'status Received; CX and customer notified');
      });
    },
    verifyRma(id: string, v: VerifyForm) {
      let discrepancies: string[] = [];
      update((d) => {
        const r = find(d, id); if (!r) return;
        const list: string[] = [];
        if (v.serial && v.serial.replace(/\s+/g, '').toUpperCase() !== r.serial.replace(/\s+/g, '').toUpperCase()) list.push(`Serial differs: unit shows ${v.serial}`);
        if (v.productId !== r.productId) list.push(`Product differs: ${d.products.find((p) => p.id === v.productId)?.name || v.productId} received`);
        if (v.condition !== r.condition) list.push(`Condition: customer said ${r.condition}, unit is ${v.condition}`);
        const missing = r.accessories.filter((a) => !v.accessories.includes(a));
        if (missing.length) list.push(`Missing: ${missing.join(', ')}`);
        r.received = { ...v, discrepancies: list, reviewed: list.length === 0, at: nowIso(), by: who() };
        if (v.productId !== r.productId) {
          const p = d.products.find((x) => x.id === v.productId);
          if (p) { r.productId = p.id; r.productName = p.name; r.brand = p.brand; }
        }
        if (v.serial) r.serial = v.serial;
        act(r, 'goodsin', list.length ? `Checked: ${list.length} difference(s) found` : 'Checked: unit matches the request');
        if (list.length) {
          notify(d, { kind: 'mismatch', title: `Goods-in difference on ${r.rmaNo}`, text: list.join('; '), rmaId: r.id, roles: ['cx'] });
          fd(r, `private note - goods-in found: ${list.join('; ')}`);
        }
        discrepancies = list;
      });
      return discrepancies;
    },
    assignRma(id: string, location: string, techId: string) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        const tech = d.users.find((u) => u.id === techId);
        r.location = location;
        r.techId = techId;
        r.dateAssigned = nowIso();
        act(r, 'goodsin', `Booked into ${location}, assigned to ${tech?.name || techId}`);
        notify(d, { kind: 'assigned', title: `New job: ${r.rmaNo}`, text: `${r.productName} - ${location}`, rmaId: r.id, userIds: [techId] });
      });
    },
    reviewDiscrepancy(id: string) {
      update((d) => {
        const r = find(d, id); if (!r?.received) return;
        r.received.reviewed = true;
        r.received.reviewedBy = who();
        act(r, 'edit', 'Goods-in difference reviewed by CX');
        d.notifications.filter((n) => n.rmaId === id && n.kind === 'mismatch').forEach((n) => { const me = getMe(); if (me && !n.readBy.includes(me.id)) n.readBy.push(me.id); });
      });
    },

    // ---------------------------------------------------------------- service (rows 51-53, 62, 68)
    saveService(id: string, service: Partial<Rma['service']>, overrides?: { patch: Partial<Rma>; changes: string[] }) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        r.service = { ...r.service, ...service };
        if (overrides?.changes.length) { Object.assign(r, overrides.patch); act(r, 'edit', `Technician override: ${overrides.changes.join('; ')}`); }
        act(r, 'service', 'Service record saved');
      });
    },
    sendEstimate(id: string, est: NonNullable<Rma['service']['estimate']>) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        stopClock(r);
        r.service.estimate = est;
        r.status = 'ESTIMATE';
        act(r, 'status', `Estimate sent: ${est.parts + est.labour + est.shipping} ${est.currency}`, 'public');
        fd(r, 'public note - estimate sent to the customer');
      });
    },
    /** `deductStock` (Phase 2, row 68): the parts used come off the live SAP stock at the service centre. */
    completeRepair(id: string, deductStock = false) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        stopClock(r);
        r.status = 'COMPLETE';
        r.dateCompleted = nowIso();
        act(r, 'status', 'Repair complete - clock stopped', 'public');
        const product = d.products.find((p) => p.id === r.productId);
        if (deductStock && product && r.service.partsUsed.length) {
          r.service.partsUsed.forEach(({ sku, qty }) => {
            const part = product.parts.find((x) => x.sku === sku);
            if (part) part.stock[r.serviceCentreId] = Math.max(0, (part.stock[r.serviceCentreId] || 0) - qty);
          });
          act(r, 'sap', `SAP Business One: ${r.service.partsUsed.map((p) => `${p.qty} x ${p.sku}`).join(', ')} deducted from ${r.serviceCentreId} stock`, 'internal', 'SAP Business One');
        }
        fd(r, 'public note - status Complete; customer notified');
        audit(d, 'RMA status changed', 'RMA', r.rmaNo || r.reqNo, 'Complete');
      });
    },
    /** Repair not possible: the work order switches to Replacement or Credit and CX / admin are told (row 53). */
    switchOutcome(id: string, type: 'Replacement' | 'Credit', reason: string, autoSap: boolean) {
      update((d) => {
        const r = find(d, id); if (!r) return;
        stopClock(r);
        r.workOrder = type === 'Replacement' ? 'Replace' : 'Credit';
        r.status = 'COMPLETE';
        r.dateCompleted = nowIso();
        r.handoff = { type, reason, at: nowIso(), by: who(), processed: autoSap, processedBy: autoSap ? 'SAP Business One' : undefined, processedAt: autoSap ? nowIso() : undefined, sapOrder: autoSap ? `SAP-${type === 'Credit' ? 'CR' : 'RO'}-${88000 + d.rmas.length}` : undefined };
        act(r, 'outcome', `Repair not possible - work order switched to ${type}: ${reason}`, 'public');
        if (autoSap) act(r, 'sap', `SAP Business One: ${type} order ${r.handoff.sapOrder} created`, 'internal', 'SAP Business One');
        else notify(d, { kind: 'handoff', title: `${type} to process: ${r.rmaNo}`, text: reason, rmaId: r.id, roles: ['cx', 'superadmin'] });
        fd(r, `public note - ${type.toLowerCase()} arranged`);
        audit(d, 'RMA outcome changed', 'RMA', r.rmaNo || r.reqNo, type);
      });
    },
    processHandoff(id: string) {
      update((d) => {
        const r = find(d, id); if (!r?.handoff) return;
        r.handoff.processed = true;
        r.handoff.processedBy = who();
        r.handoff.processedAt = nowIso();
        act(r, 'outcome', `${r.handoff.type} processed in the ERP by ${who()}`);
        d.notifications.filter((n) => n.rmaId === id && n.kind === 'handoff').forEach((n) => { const me = getMe(); if (me && !n.readBy.includes(me.id)) n.readBy.push(me.id); });
      });
    },

    // ---------------------------------------------------------------- follow-ups and notifications
    toggleFollow(id: string) {
      let on = false;
      update((d) => {
        const r = find(d, id); const me = getMe(); if (!r || !me) return;
        on = !r.followBy.includes(me.id);
        r.followBy = on ? [...r.followBy, me.id] : r.followBy.filter((x) => x !== me.id);
      });
      return on;
    },
    markRead(id: string) { update((d) => { const n = d.notifications.find((x) => x.id === id); const me = getMe(); if (n && me && !n.readBy.includes(me.id)) n.readBy.push(me.id); }); },
    markAllRead(ids: string[]) { update((d) => { const me = getMe(); if (!me) return; d.notifications.forEach((n) => { if (ids.includes(n.id) && !n.readBy.includes(me.id)) n.readBy.push(me.id); }); }); },

    // ---------------------------------------------------------------- admin (rows 24, 25, 30, 32, 55, 57)
    createUser(u: Omit<User, 'id' | 'createdAt' | 'active'>) {
      update((d) => { const id = uid('u'); d.users.push({ ...u, id, active: true, createdAt: nowIso() }); audit(d, 'User created', 'User', id, `${u.name} as ${u.role}`); });
    },
    setUserActive(id: string, active: boolean) {
      update((d) => { const u = d.users.find((x) => x.id === id); if (!u) return; u.active = active; audit(d, active ? 'User reactivated' : 'User deactivated', 'User', id, u.name); });
    },
    updateUser(id: string, patch: Partial<User>, detail: string) {
      update((d) => { const u = d.users.find((x) => x.id === id); if (!u) return; Object.assign(u, patch); audit(d, 'User changed', 'User', id, detail); });
    },
    createOrg(o: Omit<Organisation, 'id' | 'createdAt' | 'status'>) {
      let id = '';
      update((d) => { id = `ORG-${3000 + d.orgs.length}`; d.orgs.push({ ...o, id, status: 'active', createdAt: nowIso() }); audit(d, 'Organisation created', 'Organisation', id, o.name); });
      return id;
    },
    updateOrg(id: string, patch: Partial<Organisation>, detail: string) {
      update((d) => { const o = d.orgs.find((x) => x.id === id); if (!o) return; Object.assign(o, patch); audit(d, patch.status ? 'Organisation status changed' : 'Organisation scope changed', 'Organisation', id, detail); });
    },
    updateField(key: string, patch: Partial<RmaField>) {
      update((d) => { const f = d.fields.find((x) => x.key === key); if (!f) return; Object.assign(f, patch); audit(d, 'Field changed', 'Role', key, Object.keys(patch).join(', ')); });
    },
    updateCentre(id: string, patch: Partial<DbState['centres'][number]>, detail: string) {
      update((d) => { const c = d.centres.find((x) => x.id === id); if (!c) return; Object.assign(c, patch); audit(d, 'Service centre changed', 'Organisation', id, detail); });
    },
    addField(f: RmaField) { update((d) => { d.fields.push({ ...f, custom: true }); audit(d, 'Field created', 'Role', f.key, f.label); }); },
    updateProduct(id: string, patch: Partial<Product>, detail: string) {
      update((d) => {
        const p = d.products.find((x) => x.id === id); if (!p) return;
        Object.assign(p, patch);
        p.lastModified = { at: nowIso(), by: who() };
        audit(d, 'Product changed', 'Product', p.sku, detail);
      });
    },
    addProductFile(productId: string, f: Omit<ProductFile, 'id' | 'updatedAt' | 'opens30d'>) {
      update((d) => { const p = d.products.find((x) => x.id === productId); if (!p) return; p.files.unshift({ ...f, id: uid('f'), updatedAt: nowIso(), opens30d: 0 }); audit(d, 'Product file added', 'Product', p.sku, f.name); });
    },
    removeProductFile(productId: string, fileId: string) {
      update((d) => { const p = d.products.find((x) => x.id === productId); if (!p) return; const f = p.files.find((x) => x.id === fileId); p.files = p.files.filter((x) => x.id !== fileId); audit(d, 'Product file removed', 'Product', p.sku, f?.name || fileId); });
    },
    createProduct(p: Product) { update((d) => { d.products.unshift(p); audit(d, 'Product created', 'Product', p.sku, p.name); }); },

    // ---------------------------------------------------------------- SAP (rows 66, 70)
    sapSyncNow() { update((d) => { d.sapSync = { at: nowIso(), products: d.products.length, equipmentCards: d.rmas.filter((r) => r.status === 'COMPLETE').length }; d.products.forEach((p) => { p.sap.lastSync = nowIso(); }); }); },
  };
}

export type StoreActions = ReturnType<typeof makeStore>;

interface StoreValue extends StoreActions {
  db: DbState;
  me: User | null;
  signIn: (userId: string) => void;
  signOut: () => void;
  resetDemo: () => void;
  /** Undo (ux-behaviour B5): take the state before a routine change, put it back on Undo. */
  snapshot: () => DbState;
  restore: (snap: DbState) => void;
  rmas: () => Rma[];
  products: () => Product[];
  rmaById: (id?: string | null) => Rma | undefined;
  productById: (id?: string | null) => Product | undefined;
  userById: (id?: string | null) => User | undefined;
  orgById: (id?: string | null) => Organisation | undefined;
  centreById: (id?: string | null) => DbState['centres'][number] | undefined;
  myNotifications: () => Notification[];
  roleOf: (u: User | null) => RoleKey | null;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DbState>(load);
  const [userId, setUserId] = useState<string | null>(loadSession);
  const dbRef = useRef(db);
  const meRef = useRef<User | null>(null);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } }, [db]);
  useEffect(() => { try { if (userId) localStorage.setItem(SESSION_KEY, userId); else localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }, [userId]);

  // A deactivated user, or one whose partner organisation is suspended or deactivated, loses access at once (row 32).
  const me = useMemo(() => {
    const u = db.users.find((x) => x.id === userId && x.active);
    if (!u) return null;
    const org = u.orgId ? db.orgs.find((o) => o.id === u.orgId) : null;
    return org && org.status !== 'active' ? null : u;
  }, [db.users, db.orgs, userId]);
  meRef.current = me;

  const update = useCallback((fn: (d: DbState) => void) => {
    const draft = structuredClone(dbRef.current);
    fn(draft);
    dbRef.current = draft;
    setDb(draft);
    return draft;
  }, []);

  const actions = useMemo(() => makeStore(update, () => dbRef.current, () => meRef.current), [update]);

  const value = useMemo<StoreValue>(() => ({
    ...actions,
    db,
    me,
    signIn: (id) => setUserId(id),
    signOut: () => setUserId(null),
    resetDemo: () => { const f = freshState(); dbRef.current = f; setDb(f); },
    snapshot: () => dbRef.current,
    restore: (snap) => { dbRef.current = snap; setDb(snap); },
    rmas: () => scope.visibleRmas(db, me),
    products: () => scope.visibleProducts(db, me),
    rmaById: (id) => db.rmas.find((r) => r.id === id),
    productById: (id) => db.products.find((p) => p.id === id),
    userById: (id) => db.users.find((u) => u.id === id),
    orgById: (id) => db.orgs.find((o) => o.id === id),
    centreById: (id) => db.centres.find((c) => c.id === id),
    myNotifications: () => (me ? db.notifications.filter((n) => (n.userIds?.includes(me.id)) || (n.roles?.includes(me.role)) || (me.role === 'superadmin' && n.roles?.includes('cx'))) : []),
    roleOf: (u) => u?.role || null,
  }), [actions, db, me]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
