// Shared in-browser state for every role. One RMA raised as a retailer shows up in the
// CX queue, then at goods-in, then on the technician's bench - that is the whole demo.
// State persists to localStorage (best effort) and can be reset from the user menu.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { S } from '../data/constants.js';
import {
  ACCOUNTS, CENTRES, PRODUCTS, PROFORMA, USERS, RMA_FIELDS, DEMO_PASSWORD,
  buildRmas, buildNotifications, buildAudit,
} from '../data/seed.js';
import { evaluateRequest } from '../lib/rules.js';
import { nowIso, uid } from '../lib/format.js';

const KEY = 'inmusic-rma-prototype-v4';
const StoreCtx = createContext(null);

function freshState() {
  return {
    users: USERS,
    accounts: ACCOUNTS,
    centres: CENTRES,
    products: PRODUCTS,
    proforma: PROFORMA,
    rmas: buildRmas(),
    notifications: buildNotifications(),
    audit: buildAudit(),
    fields: RMA_FIELDS,
    currentUserId: null,
    seq: { req: 20460, US: 104590, UK: 208820, EU: 306150, ticket: 48400 },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* storage unavailable - start fresh */ }
  return freshState();
}

const REGION_OF_CENTRE = { 'US-RNO': 'US', 'UK-ASV': 'UK', 'CA-3P': 'US', 'DE-3P': 'EU', 'BNL-3P': 'EU', 'ES-3P': 'EU' };

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const stateRef = useRef(state);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);

  // Generic escape hatch: update(draft => { ...mutate draft... }) on a deep copy.
  // Applied synchronously to stateRef so several actions in one event chain correctly
  // and actions can return what they created.
  const update = useCallback((fn) => {
    const draft = structuredClone(stateRef.current);
    fn(draft);
    stateRef.current = draft;
    setState(draft);
    return draft;
  }, []);

  const me = state.users.find((u) => u.id === state.currentUserId) || null;

  // ---------------------------------------------------------------- helpers
  const helpers = useMemo(() => {
    const userById = (id) => state.users.find((u) => u.id === id);
    const productById = (id) => state.products.find((p) => p.id === id);
    const accountById = (id) => state.accounts.find((a) => a.id === id);
    const centreById = (id) => state.centres.find((c) => c.id === id);
    const rmaById = (id) => state.rmas.find((r) => r.id === id);
    const ref = (r) => r?.rmaNo || r?.reqNo || '-';
    // RMAs this user is allowed to see (Partner / Technician access control).
    const visibleRmas = (u = me) => {
      if (!u) return [];
      switch (u.role) {
        case 'retailer': return state.rmas.filter((r) => r.accountId === u.accountId);
        case 'distributor': return [];
        case 'tech': return state.rmas.filter((r) => r.serviceCentreId === u.centreId && r.status !== S.PENDING && r.status !== S.DECLINED);
        case 'goodsin': return state.rmas.filter((r) => r.serviceCentreId === u.centreId && r.status !== S.PENDING && r.status !== S.DECLINED);
        default: return state.rmas;
      }
    };
    // Embargo: partners never see products / files before the embargo date.
    const isEmbargoed = (p) => !!p.embargoDate && new Date(p.embargoDate) > new Date();
    const visibleProducts = (u = me) => {
      if (!u) return [];
      if (u.role === 'retailer' || u.role === 'distributor') return state.products.filter((p) => !isEmbargoed(p));
      return state.products;
    };
    const myNotifications = (u = me) => {
      if (!u) return [];
      return state.notifications
        .filter((n) => (n.userId ? n.userId === u.id : (n.roles || []).includes(u.role)))
        .sort((a, b) => (a.at < b.at ? 1 : -1));
    };
    return { userById, productById, accountById, centreById, rmaById, ref, visibleRmas, isEmbargoed, visibleProducts, myNotifications };
  }, [state, me]);

  // ---------------------------------------------------------------- actions
  const actions = useMemo(() => {
    const who = () => stateRef.current.users.find((u) => u.id === stateRef.current.currentUserId)?.name || 'System';
    const pushAct = (r, type, text, visibility = 'public', by) => {
      r.activity.push({ at: nowIso(), who: by || who(), type, text, visibility });
      r.lastUpdated = nowIso();
    };
    const fd = (r, text) => pushAct(r, 'freshdesk', `Freshdesk #${r.ticketNo}: ${text}`, 'internal', 'Freshdesk');
    const notify = (draft, n) => draft.notifications.push({ id: uid('n'), at: nowIso(), readBy: [], ...n });
    const issueRmaNo = (draft, r) => {
      const region = REGION_OF_CENTRE[r.serviceCentreId] || 'US';
      draft.seq[region] += 1;
      r.rmaNo = `RMA-${region}-${draft.seq[region]}`;
    };
    const approveDraft = (draft, r, by) => {
      issueRmaNo(draft, r);
      r.status = S.APPROVED;
      r.approvedAt = nowIso();
      r.approvedBy = by;
      const acc = draft.accounts.find((a) => a.id === r.accountId);
      const centre = draft.centres.find((c) => c.id === r.serviceCentreId);
      if (acc?.labelEligible) {
        r.consignmentNo = `${centre?.courier || 'UPS'}-RMA-${Math.floor(70000 + Math.random() * 9999)}`;
      }
      pushAct(r, 'status', `RMA approved - ${r.rmaNo} issued, status Awaiting Delivery`, 'public', by);
      pushAct(r, 'email', `"RMA Approved" email sent with RMA PDF${acc?.labelEligible ? ` and ${centre?.courier} label` : ''}`, 'public', 'Portal');
      fd(r, 'fields updated (RMA number, product, serial); approval email sent');
      const owner = draft.users.find((u) => u.role === 'retailer' && u.accountId === r.accountId);
      if (owner) notify(draft, { userId: owner.id, title: 'RMA approved', text: `${r.rmaNo} approved - paperwork is ready.`, rmaId: r.id, kind: 'status' });
    };

    return {
      update,

      login(email, password) {
        const s = stateRef.current;
        const u = s.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
        const ok = !!u && u.active && password === DEMO_PASSWORD;
        update((d) => {
          d.audit.unshift({
            id: uid('a'), at: nowIso(), who: u ? u.name : email, userId: u?.id || null, ok,
            ip: '192.168.1.24', detail: ok ? 'Login success' : u && !u.active ? 'Account deactivated' : 'Invalid credentials',
          });
          if (ok) d.currentUserId = u.id;
        });
        if (!u) return { ok: false, error: 'No account with this email.' };
        if (!u.active) return { ok: false, error: 'This account has been deactivated by a Super Admin.' };
        if (!ok) return { ok: false, error: 'Wrong password. Demo password is demo1234.' };
        return { ok: true, user: u };
      },
      loginAs(userId) {
        const u = stateRef.current.users.find((x) => x.id === userId);
        if (!u) return;
        update((d) => {
          d.audit.unshift({ id: uid('a'), at: nowIso(), who: u.name, userId: u.id, ok: true, ip: '192.168.1.24', detail: 'Login success (demo role switch)' });
          d.currentUserId = u.id;
        });
      },
      logout() { update((d) => { d.currentUserId = null; }); },
      resetDemo() {
        const keepUser = stateRef.current.currentUserId;
        const f = freshState();
        f.currentUserId = keepUser;
        stateRef.current = f;
        setState(f);
      },

      /**
       * Submit one RMA request. `form` fields mirror the RMA record.
       * Returns { rma, evaluation }.
       */
      submitRma(form, { via = 'portal' } = {}) {
        const s = stateRef.current;
        const acc = form.accountId ? s.accounts.find((a) => a.id === form.accountId) : null;
        const pf = form.proformaId ? s.proforma.find((p) => p.id === form.proformaId) : null;
        const country = pf ? pf.country : acc?.country || 'US';
        const evaluation = evaluateRequest({
          accountType: acc?.type || 'retailer', account: acc, proforma: !!pf, country,
          serial: form.serial, productId: form.productId, purchaseDate: form.purchaseDate,
          popFile: form.popFile, workOrder: form.workOrder, condition: form.condition,
        }, s.products);
        if (evaluation.decision === 'denied') return { rma: null, evaluation };
        const product = s.products.find((p) => p.id === (form.productId || evaluation.product?.id));
        const id = uid('r');
        let created = null;
        update((d) => {
          d.seq.req += 1;
          d.seq.ticket += 1;
          const by = who();
          const r = {
            id, reqNo: `REQ-${d.seq.req}`, rmaNo: null, status: S.PENDING, createdAt: nowIso(), lastUpdated: nowIso(),
            raisedVia: via, raisedBy: by, accountId: acc?.id || null, accountName: acc ? acc.name : 'PROFORMA', proformaId: pf?.id || null,
            storeLocation: form.storeLocation || '-', customerRef: form.customerRef || '', customerName: form.customerName || (pf ? pf.name : 'Store stock'),
            customerAddress: form.customerAddress || pf?.address || acc?.billing, returnAddress: form.returnAddress || form.customerAddress || pf?.address || acc?.billing,
            phone: form.phone || pf?.phone || acc?.phone, email: form.email || pf?.email || acc?.email, country,
            ticketNo: form.ticketNo || String(d.seq.ticket), serial: form.serial || 'TBA', productId: product?.id || null,
            productName: product?.name || 'Unknown product', brand: product?.brand || '-', purchaseDate: form.purchaseDate || null,
            popFile: form.popFile || null, faultDescription: form.faultDescription || '', condition: form.condition || 'Like New',
            conditionComment: form.conditionComment || '', soldAs: form.soldAs || 'New', accessories: form.accessories || [],
            media: form.media || [], workOrder: form.workOrder || 'Repair', notes: form.notes || '',
            serviceCentreId: form.serviceCentreId || evaluation.serviceCentreId, warranty: evaluation.warranty || 'Warranty',
            autoDecision: { approved: evaluation.approved, reasons: evaluation.reasons, checks: evaluation.checks },
            declineReason: null, sapRef: null, approvedAt: null, approvedBy: null, dateReceived: null, receivedBy: null,
            location: null, dateAssigned: null, techId: null, repairStartedAt: null, repairSeconds: 0, dateCompleted: null,
            received: null, service: { partsUsed: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '' },
            engineerMedia: [], trackingNo: null, consignmentNo: null, erpHandoff: null, notesThread: [], activity: [],
          };
          pushAct(r, 'created', `RMA request submitted via ${via === 'agent' ? 'agent console' : via === 'bulk' ? 'bulk CSV upload' : 'retailer portal'}`, 'public', by);
          pushAct(r, 'freshdesk', `Freshdesk #${r.ticketNo}: ticket ${form.ticketNo ? 'updated' : 'created'} and populated (RMA, product, serial)`, 'internal', 'Freshdesk');
          if (evaluation.approved) {
            pushAct(r, 'system', 'All automatic checks passed - auto-approved', 'internal', 'Portal rules');
            approveDraft(d, r, 'Portal (auto-approved)');
          } else {
            pushAct(r, 'system', `Routed to Pending Approval: ${evaluation.reasons.join('; ')}`, 'internal', 'Portal rules');
            notify(d, { roles: ['cx', 'admin'], title: 'New request in the approval queue', text: `${r.reqNo} (${r.productName}, ${r.accountName}): ${evaluation.reasons[0]}`, rmaId: r.id, kind: 'queue' });
          }
          d.rmas.unshift(r);
          created = r;
        });
        return { rma: created, id, evaluation };
      },

      approveRma(id, { warranty, workOrder, note } = {}) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          if (warranty) r.warranty = warranty;
          if (workOrder) r.workOrder = workOrder;
          if (note) pushAct(r, 'note', note, 'internal');
          approveDraft(d, r, who());
        });
      },
      declineRma(id, reason, note) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          r.status = S.DECLINED;
          r.declineReason = reason;
          pushAct(r, 'status', `Declined: ${reason}${note ? ` - ${note}` : ''}`);
          fd(r, 'public note posted - decline reason emailed to the customer');
          const owner = d.users.find((u) => u.role === 'retailer' && u.accountId === r.accountId);
          if (owner) notify(d, { userId: owner.id, title: 'RMA request declined', text: `${r.reqNo}: ${reason}`, rmaId: r.id, kind: 'status' });
        });
      },

      /** Patch any RMA fields and log what changed. */
      updateRma(id, patch, { text, visibility = 'internal', type = 'edit', freshdesk } = {}) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          Object.assign(r, patch);
          if (text) pushAct(r, type, text, visibility);
          if (freshdesk) fd(r, freshdesk);
          r.lastUpdated = nowIso();
        });
      },

      /** Notes: visibility 'internal' (staff and 3P only) or 'public' (Freshdesk public note / Contact Support). */
      addNote(id, text, visibility = 'internal') {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          const me2 = d.users.find((u) => u.id === d.currentUserId);
          r.notesThread.push({ id: uid('m'), at: nowIso(), who: me2?.name || 'System', role: me2?.role, text, visibility });
          pushAct(r, 'note', `${visibility === 'internal' ? 'Internal note' : me2?.role === 'retailer' ? 'Contact Support message' : 'Public note'}: ${text}`, visibility);
          fd(r, visibility === 'internal' ? 'private note added' : me2?.role === 'retailer' ? 'customer reply posted - CX team and engineer tagged' : 'public note posted - customer emailed');
          if (me2?.role === 'retailer') notify(d, { roles: ['cx'], title: 'Customer message', text: `${r.rmaNo || r.reqNo}: ${text.slice(0, 80)}`, rmaId: r.id, kind: 'message' });
        });
      },

      // ---- goods-in
      receiveRma(id) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          r.status = S.RECEIVED;
          r.dateReceived = nowIso();
          r.receivedBy = who();
          pushAct(r, 'status', 'Scanned in at goods-in - status Received');
          fd(r, 'public note - unit received at the service centre (CX team and customer notified)');
          const owner = d.users.find((u) => u.role === 'retailer' && u.accountId === r.accountId);
          if (owner) notify(d, { userId: owner.id, title: 'Unit received', text: `${r.rmaNo} arrived at the service centre.`, rmaId: r.id, kind: 'status' });
        });
      },
      /** received = { serial, productId, condition, conditionComment, accessories, photos } */
      verifyRma(id, received) {
        let discrepancies = [];
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          discrepancies = [];
          if (received.serial && received.serial !== r.serial) discrepancies.push(`Serial: request ${r.serial}, received ${received.serial}`);
          if (received.productId && received.productId !== r.productId) {
            const p = d.products.find((x) => x.id === received.productId);
            discrepancies.push(`Product: request ${r.productName}, received ${p?.name}`);
          }
          if (received.condition && received.condition !== r.condition) discrepancies.push(`Condition: customer said ${r.condition}, goods-in found ${received.condition}`);
          const missing = (r.accessories || []).filter((a) => !(received.accessories || []).includes(a));
          const extra = (received.accessories || []).filter((a) => !(r.accessories || []).includes(a));
          missing.forEach((a) => discrepancies.push(`Accessories: ${a} listed on the request but not received`));
          extra.forEach((a) => discrepancies.push(`Accessories: ${a} received but not listed`));
          r.received = { ...received, discrepancies, by: who(), at: nowIso() };
          pushAct(r, 'system', `Unit verified at goods-in${discrepancies.length ? ` - ${discrepancies.length} discrepancy(ies)` : ' - matches the request'}`, 'internal');
          if (discrepancies.length) {
            pushAct(r, 'alert', `Discrepancy flagged to CX: ${discrepancies.join('; ')}`, 'internal', 'Portal');
            fd(r, 'internal note - condition / accessory discrepancy for CX review');
            notify(d, { roles: ['cx', 'admin'], title: 'Goods-in discrepancy', text: `${r.rmaNo}: ${discrepancies[0]}`, rmaId: r.id, kind: 'mismatch' });
          }
        });
        return discrepancies;
      },
      assignRma(id, { location, techId }) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          const tech = d.users.find((u) => u.id === techId);
          r.location = location;
          r.techId = techId;
          r.dateAssigned = nowIso();
          pushAct(r, 'system', `Booked to location ${location}; assigned to ${tech?.name}. Date Assigned stamped.`, 'internal');
          notify(d, { userId: techId, title: 'New job assigned', text: `${r.rmaNo} (${r.productName}) is in your Jobs Waiting list.`, rmaId: r.id, kind: 'job' });
        });
      },

      // ---- technician
      startRepair(id) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          r.status = S.WITH_TECH;
          r.repairStartedAt = nowIso();
          if (!r.techId) r.techId = d.currentUserId;
          pushAct(r, 'status', 'Job started - status With Technician, repair clock running');
          fd(r, 'public note - status With Technician');
        });
      },
      /** Move between With Technician / Isolation / Estimate / Awaiting Customer; the clock only runs while With Technician. */
      setStatus(id, status, note) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          if (r.status === S.WITH_TECH && r.repairStartedAt) {
            r.repairSeconds += Math.floor((Date.now() - new Date(r.repairStartedAt).getTime()) / 1000);
            r.repairStartedAt = null;
          }
          if (status === S.WITH_TECH) r.repairStartedAt = nowIso();
          r.status = status;
          const labels = {
            WITH_TECH: 'With Technician', ISO_SPARES: 'In Isolation - Awaiting Spares', ISO_INFO: 'In Isolation - Awaiting More Information',
            ESTIMATE: 'Estimate Sent', AWAIT_CUST: 'Awaiting Customer', RECEIVED: 'Received', APPROVED: 'RMA Approved - Awaiting Delivery', PENDING: 'Pending Approval',
          };
          pushAct(r, 'status', `Status changed to ${labels[status] || status}${note ? ` - ${note}` : ''}`);
          fd(r, `public note - status ${labels[status] || status}; customer notified`);
        });
      },
      saveService(id, servicePatch, text) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          r.service = { ...r.service, ...servicePatch };
          if (text) pushAct(r, 'edit', text, 'internal');
          r.lastUpdated = nowIso();
        });
      },
      sendEstimate(id, estimate) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          if (r.status === S.WITH_TECH && r.repairStartedAt) {
            r.repairSeconds += Math.floor((Date.now() - new Date(r.repairStartedAt).getTime()) / 1000);
            r.repairStartedAt = null;
          }
          r.service.estimate = estimate;
          r.status = S.ESTIMATE;
          const total = (estimate.parts || 0) + (estimate.labour || 0) + (estimate.shipping || 0);
          pushAct(r, 'status', `Estimate Sent - parts ${estimate.parts}, labour ${estimate.labour}, shipping ${estimate.shipping} (total ${total} ${estimate.currency || 'USD'})`);
          fd(r, 'public note - cost estimate emailed to the customer');
          const owner = d.users.find((u) => u.role === 'retailer' && u.accountId === r.accountId);
          if (owner) notify(d, { userId: owner.id, title: 'Estimate sent', text: `${r.rmaNo}: estimate ${total} ${estimate.currency || 'USD'}.`, rmaId: r.id, kind: 'status' });
        });
      },
      completeRepair(id, outcomeNote) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          if (r.repairStartedAt) {
            r.repairSeconds += Math.floor((Date.now() - new Date(r.repairStartedAt).getTime()) / 1000);
            r.repairStartedAt = null;
          }
          r.status = S.COMPLETE;
          r.dateCompleted = nowIso();
          if (outcomeNote) r.service.externalNotes = outcomeNote;
          pushAct(r, 'status', 'Repair complete - clock stopped, Date Completed stamped');
          fd(r, 'public note - RMA complete, customer notified');
          const owner = d.users.find((u) => u.role === 'retailer' && u.accountId === r.accountId);
          if (owner) notify(d, { userId: owner.id, title: 'RMA complete', text: `${r.rmaNo} is complete and on its way back.`, rmaId: r.id, kind: 'status' });
        });
      },
      /** Repair not possible: switch work order to Replace / Credit and hand off to CX / admin (manual ERP step in the MVP). */
      switchOutcome(id, type, reason) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r) return;
          if (r.repairStartedAt) {
            r.repairSeconds += Math.floor((Date.now() - new Date(r.repairStartedAt).getTime()) / 1000);
            r.repairStartedAt = null;
          }
          r.workOrder = type;
          r.status = S.COMPLETE;
          r.dateCompleted = nowIso();
          r.erpHandoff = { type, processed: false, at: nowIso(), reason };
          pushAct(r, 'status', `Repair not possible - work order switched to ${type}${reason ? ` (${reason})` : ''}; marked Complete`);
          fd(r, `internal note - ${type} hand-off for the admin team`);
          notify(d, { roles: ['cx', 'admin'], title: 'Replace / credit hand-off', text: `${r.rmaNo}: work order switched to ${type} - process in the ERP.`, rmaId: r.id, kind: 'handoff' });
        });
      },
      processHandoff(id) {
        update((d) => {
          const r = d.rmas.find((x) => x.id === id);
          if (!r || !r.erpHandoff) return;
          r.erpHandoff.processed = true;
          r.erpHandoff.processedAt = nowIso();
          r.erpHandoff.processedBy = who();
          r.sapRef = r.sapRef || `SO-${Math.floor(500000 + Math.random() * 99999)}`;
          pushAct(r, 'system', `${r.erpHandoff.type} processed in the ERP by hand (ref ${r.sapRef}). SAP B1 automation is Phase 2.`, 'internal');
        });
      },

      // ---- notifications
      markRead(nid) {
        update((d) => {
          const n = d.notifications.find((x) => x.id === nid);
          if (n && !n.readBy.includes(d.currentUserId)) n.readBy.push(d.currentUserId);
        });
      },
      markAllRead() {
        update((d) => {
          const u = d.users.find((x) => x.id === d.currentUserId);
          d.notifications.forEach((n) => {
            const mine = n.userId ? n.userId === u?.id : (n.roles || []).includes(u?.role);
            if (mine && !n.readBy.includes(u.id)) n.readBy.push(u.id);
          });
        });
      },

      // ---- admin
      createProforma(contact) {
        const id = `PF-${String(Math.floor(Math.random() * 9000) + 1000)}`;
        update((d) => { d.proforma.unshift({ id, createdAt: nowIso(), createdBy: who(), ...contact }); });
        return id;
      },
      createUser(u) { update((d) => { d.users.push({ id: uid('u'), active: true, ...u }); }); },
      setUserActive(id, active) { update((d) => { const u = d.users.find((x) => x.id === id); if (u) u.active = active; }); },
      updateProduct(id, patch) {
        update((d) => {
          const p = d.products.find((x) => x.id === id);
          if (!p) return;
          Object.assign(p, patch);
          p.lastModified = { at: nowIso(), by: who() };
        });
      },
      createProduct(p) {
        const id = uid('p');
        update((d) => { d.products.unshift({ id, dateAdded: nowIso(), lastModified: { at: nowIso(), by: who() }, ...p }); });
        return id;
      },
      addField(f) { update((d) => { d.fields.push({ ...f, custom: true }); }); },
      // Follow-up star: a person flags an RMA to come back to it (ux-behaviour B2, B12). Per person, never shared.
      toggleFollow(rmaId) {
        let on = false;
        update((d) => {
          const r = d.rmas.find((x) => x.id === rmaId);
          if (!r) return;
          const me = d.currentUserId;
          const list = r.followBy || [];
          on = !list.includes(me);
          r.followBy = on ? [...list, me] : list.filter((x) => x !== me);
        });
        return on;
      },

      // ---- undo (skill references/ux-behaviour.md B5): take the state before a routine change, put it back on Undo.
      // The signed-in person stays as they are now.
      snapshot() { return stateRef.current; },
      restore(snap) {
        update((d) => {
          const keep = d.currentUserId;
          Object.assign(d, structuredClone(snap));
          d.currentUserId = keep;
        });
      },
    };
  }, [update]);

  const value = useMemo(() => ({ state, me, ...helpers, ...actions }), [state, me, helpers, actions]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
