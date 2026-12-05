// New RMA request: one or more units for one customer, checked live as people type, then approved at once or sent to
// a CX agent with the reason. Partners raise for their own organisation; CX and the Super Admin raise for a retail
// partner or a PROFORMA contact. The unfinished request is kept as a draft on this device.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Alert, App, Button, Card, Checkbox, Col, DatePicker, Divider, Dropdown, Flex, Grid, Input, Result, Row, Segmented, Select, Spin, Switch, Tabs, Tag, Tooltip, Typography, Upload,
} from 'antd';
import {
  PlusOutlined, ScanOutlined, UploadOutlined, FileTextOutlined, DownOutlined, CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled,
  CloudUploadOutlined, PaperClipOutlined, CameraOutlined, ApiOutlined, MailOutlined, FilePdfOutlined, CarOutlined, TeamOutlined, ArrowRightOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useStore, type RequestForm } from '../../store/StoreContext';
import { isEmbargoed, orgOf } from '../../store/scope';
import { clearDraft, readDraft, writeDraft } from '../../store/rmaDraft';
import { FieldError, FieldLabel, PageHeader } from '../../components/common';
import { RmaDocumentModal } from '../../components/rma';
import { CONDITIONS, RETURN_ACCESSORIES, SOLD_AS, WORK_ORDERS } from '../../data/constants';
import type { Condition, Evaluation, PopCheck, Rma, RuleCheck, WorkOrder } from '../../data/types';
import { checkPop, evaluateRequest, warrantyFor } from '../../lib/rules';
import { decodeSerial, makeSerial, prettySerial } from '../../lib/serial';
import { dayjs, fmtDateTime, plural } from '../../lib/format';

// ---------------------------------------------------------------- model

interface Target { kind: 'org' | 'proforma'; orgId: string | null; storeId: string | null; proformaId: string | null; ticketNo: string }

interface Unit {
  key: string;
  customerRef: string;
  productId: string | null;
  /** Partners pick the store per unit; CX pick it once in "Raise for". */
  storeId: string | null;
  customerName: string;
  customerAddress: string;
  differentReturn: boolean;
  returnAddress: string;
  phone: string;
  email: string;
  serial: string;
  serialTba: boolean;
  purchaseDate: string | null;
  popFile: string | null;
  faultDescription: string;
  condition: Condition | null;
  conditionComment: string;
  soldAs: Rma['soldAs'];
  accessories: string[];
  media: string[];
  workOrder: WorkOrder;
  notes: string;
  /** The "Raise for" choice, saved with each unit so a restored draft comes back whole. */
  target?: Target;
}

type Contact = Pick<Unit, 'customerName' | 'customerAddress' | 'phone' | 'email'>;
type UnitField = 'customerRef' | 'storeId' | 'customerAddress' | 'returnAddress' | 'email' | 'serial' | 'productId' | 'popFile'
  | 'faultDescription' | 'condition' | 'conditionComment' | 'accessories' | 'workOrder';
type TargetField = 'orgId' | 'storeId' | 'proformaId' | 'ticketNo';

const FIELD_LABEL: Record<UnitField, string> = {
  customerRef: 'Customer ref', storeId: 'Store', customerAddress: 'Customer address', returnAddress: 'Return address', email: 'Email',
  serial: 'Serial number', productId: 'Product', popFile: 'Proof of purchase', faultDescription: 'Fault description', condition: 'Condition',
  conditionComment: 'Condition comment', accessories: 'Accessories', workOrder: 'Work order',
};
const TARGET_LABEL: Record<TargetField, string> = { orgId: 'Retail partner', storeId: 'Store', proformaId: 'PROFORMA contact', ticketNo: 'Freshdesk ticket' };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NO_ACC = 'No accessories';
const SAMPLE_RECEIPTS = [
  { key: 'clean', label: 'Clean receipt', hint: 'passes the AI check', file: 'receipt-store-invoice.pdf' },
  { key: 'edited', label: 'Edited receipt', hint: 'flagged as suspicious', file: 'receipt-edited-date.pdf' },
  { key: 'blurry', label: 'Blurry photo', hint: 'cannot be read', file: 'receipt-blurry-photo.jpg' },
];
const SAMPLE_MEDIA = ['unit-front-panel.jpg', 'fault-close-up.jpg', 'power-on-test.mp4'];
const VERDICT: Record<PopCheck['verdict'], { label: string; type: 'success' | 'warning' | 'error' }> = {
  valid: { label: 'Looks genuine', type: 'success' },
  suspicious: { label: 'Looks edited', type: 'warning' },
  unreadable: { label: 'Could not be read', type: 'error' },
};

let undoSeq = 0;
const newKey = () => `u-${Math.random().toString(36).slice(2, 8)}`;
const blankUnit = (c?: Partial<Contact & Pick<Unit, 'storeId' | 'differentReturn' | 'returnAddress'>>): Unit => ({
  key: newKey(), customerRef: '', productId: null, storeId: c?.storeId ?? null, customerName: c?.customerName ?? '', customerAddress: c?.customerAddress ?? '',
  differentReturn: c?.differentReturn ?? false, returnAddress: c?.returnAddress ?? '', phone: c?.phone ?? '', email: c?.email ?? '',
  serial: '', serialTba: false, purchaseDate: null, popFile: null, faultDescription: '', condition: null, conditionComment: '', soldAs: 'New',
  accessories: [], media: [], workOrder: 'Repair', notes: '',
});
const hasInput = (u: Unit) => !!(u.customerRef.trim() || u.serial.trim() || u.serialTba || u.productId || u.purchaseDate || u.popFile
  || u.faultDescription.trim() || u.condition || u.conditionComment.trim() || u.accessories.length || u.media.length || u.notes.trim());
const contactOf = (u: Unit) => ({ storeId: u.storeId, customerName: u.customerName, customerAddress: u.customerAddress, phone: u.phone, email: u.email, differentReturn: u.differentReturn, returnAddress: u.returnAddress });
const whenText = (iso: string) => (dayjs(iso).isSame(dayjs(), 'day') ? `today at ${dayjs(iso).format('HH:mm')}` : fmtDateTime(iso));

interface Submitted { no: number; ref: string; productName: string; rmaId: string | null; number: string | null; approved: boolean; reasons: string[] }
type Outcome = { kind: 'approved' | 'queue' | 'blocked' | 'incomplete'; reasons: string[]; ev: Evaluation };

function CheckRow({ c }: { c: RuleCheck }) {
  const icon = c.pass === true ? <CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} />
    : c.pass === 'flag' ? <ExclamationCircleFilled style={{ color: 'var(--ant-color-warning)' }} />
      : <CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} />;
  const word = c.pass === true ? 'Passed' : c.pass === 'flag' ? 'Flagged' : 'Failed';
  return (
    <Flex gap={10} align="baseline" wrap={false}>
      {icon}
      <div style={{ minWidth: 0 }}>
        <b>{c.label}</b> <span className="small">· {word}</span>
        <div className="muted small">{c.detail}</div>
      </div>
    </Flex>
  );
}

// ---------------------------------------------------------------- page

export default function NewRma() {
  const { db, me, submitRma, rmaById, productById } = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const partner = me?.role === 'retailer';
  const staff = !partner;

  // Initial state: URL preselection for CX, else the saved draft, else an empty request.
  const [boot] = useState(() => {
    const pf = staff ? params.get('proforma') : null;
    const og = staff ? params.get('org') : null;
    const draft = !pf && !og && me ? readDraft<Unit>(me.id) : null;
    let target: Target = { kind: 'org', orgId: partner ? me?.orgId || null : null, storeId: null, proformaId: null, ticketNo: '' };
    if (pf && db.proforma.some((c) => c.id === pf)) target = { ...target, kind: 'proforma', proformaId: pf };
    else if (og) target = { ...target, orgId: og, storeId: db.orgs.find((o) => o.id === og)?.stores[0]?.id || null };
    else if (draft?.units[0]?.target && staff) target = { ...target, ...draft.units[0].target };
    return { target, draft };
  });
  const [target, setTarget] = useState<Target>(boot.target);
  const [units, setUnits] = useState<Unit[]>(() => {
    if (boot.draft) return boot.draft.units.map((u) => ({ ...blankUnit(), ...u, key: u.key || newKey() }));
    const partnerStore = partner ? db.orgs.find((o) => o.id === me?.orgId)?.stores[0]?.id || null : null;
    return [blankUnit(defaultsOf(boot.target, partner ? partnerStore : boot.target.storeId, partnerStore))];
  });
  const [active, setActive] = useState<string>(() => units[0].key);
  const [restoredAt, setRestoredAt] = useState<string | null>(boot.draft?.at || null);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState<string | null>(null);
  const [checking, setChecking] = useState<Record<string, boolean>>({});
  const [popRejected, setPopRejected] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Submitted[] | null>(null);
  const [doc, setDoc] = useState<{ id: string; kind: 'rma' | 'label' } | null>(null);
  const dirty = useRef(false);

  // Contact defaults for a target and store: the store's address, or the PROFORMA contact's details.
  function defaultsOf(t: Target, storeId: string | null, partnerStore: string | null = null): Contact & { storeId: string | null } {
    if (t.kind === 'proforma') {
      const c = db.proforma.find((x) => x.id === t.proformaId);
      return { storeId: null, customerName: c?.name || '', customerAddress: c?.address || '', phone: c?.phone || '', email: c?.email || '' };
    }
    const o = db.orgs.find((x) => x.id === t.orgId);
    const s = o?.stores.find((x) => x.id === storeId);
    return {
      storeId: partnerStore, customerName: '', customerAddress: s ? s.address : o?.billing || '', phone: o?.phone || '', email: o?.email || '',
    };
  }
  const applyDefaults = (u: Unit, from: Contact, to: Contact): Unit => {
    const next = { ...u };
    (['customerName', 'customerAddress', 'phone', 'email'] as const).forEach((k) => { if (!u[k].trim() || u[k] === from[k]) next[k] = to[k]; });
    return next;
  };

  // Keep the draft whenever there is input (B12).
  useEffect(() => {
    if (!me || !dirty.current || done) return;
    if (units.some(hasInput)) writeDraft(me.id, units.map((u) => ({ ...u, target })));
    else clearDraft(me.id);
  }, [units, target, me, done]);

  if (!me) return null;

  // ---------------------------------------------------------------- derived
  const org = target.kind === 'org' ? (partner ? orgOf(db, me) : db.orgs.find((o) => o.id === target.orgId) || null) : null;
  const proforma = target.kind === 'proforma' ? db.proforma.find((c) => c.id === target.proformaId) || null : null;
  const isProforma = target.kind === 'proforma';
  const country = org?.country || proforma?.country || 'US';
  const allowed = db.products
    .filter((p) => (!org || org.brands.includes(p.brand)) && !isEmbargoed(p.embargoDate))
    .sort((a, b) => `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`));
  const retailOrgs = db.orgs.filter((o) => o.type === 'retailer').sort((a, b) => a.name.localeCompare(b.name));

  const warrantyOf = (u: Unit) => warrantyFor({ country, purchaseDate: u.purchaseDate, serial: u.serialTba ? null : u.serial });
  const evaluate = (u: Unit) => evaluateRequest({
    org, proforma: isProforma, country, serial: u.serialTba ? 'TBA' : u.serial, productId: u.productId, purchaseDate: u.purchaseDate,
    popFile: u.popFile, popCheck: u.popFile ? checkPop(u.popFile) : null, workOrder: u.workOrder, condition: u.condition || 'Used',
  }, db.products);

  const targetErrors: [TargetField, string][] = [];
  if (staff) {
    if (target.kind === 'org') {
      if (!org) targetErrors.push(['orgId', 'Pick the retail partner you raise this for.']);
      else if (org.stores.length && !target.storeId) targetErrors.push(['storeId', 'Pick the store the units come from.']);
    } else if (!proforma) targetErrors.push(['proformaId', 'Pick the PROFORMA contact, or add one first.']);
    if (target.ticketNo.trim() && !/^\d{3,9}$/.test(target.ticketNo.trim())) targetErrors.push(['ticketNo', 'A Freshdesk ticket number has digits only, for example 48213. Leave it empty to create a new ticket.']);
  }

  const unitErrors = (u: Unit): [UnitField, string][] => {
    const e: [UnitField, string][] = [];
    if (!u.customerRef.trim()) e.push(['customerRef', 'Enter your reference for this customer, for example your order or ticket number.']);
    if (partner && org?.stores.length && !u.storeId) e.push(['storeId', 'Pick the store the unit comes from.']);
    if (!u.customerAddress.trim()) e.push(['customerAddress', 'Enter the address the unit is sent from.']);
    if (u.differentReturn && !u.returnAddress.trim()) e.push(['returnAddress', 'Enter the address the unit goes back to, or switch off "Return to a different address".']);
    if (!u.email.trim()) e.push(['email', 'Enter an email address. The RMA paperwork and updates go there.']);
    else if (!EMAIL_RE.test(u.email.trim())) e.push(['email', 'This is not a complete email address, for example name@example.com.']);
    if (!u.serialTba) {
      if (!u.serial.trim()) e.push(['serial', 'Enter the serial from the label, scan it, or tick Serial unknown (TBA).']);
      else if (!decodeSerial(u.serial)?.valid) e.push(['serial', 'This is not an inMusic serial. Check the label or scan it, or tick Serial unknown (TBA).']);
    }
    if (!u.productId) e.push(['productId', 'Pick the product. It is filled in for you when the serial is scanned or typed.']);
    else if (!allowed.some((p) => p.id === u.productId)) e.push(['productId', `${productById(u.productId)?.name || 'This product'} is not available for ${org?.name || 'this account'}. Pick another product.`]);
    if (partner && !u.popFile) e.push(['popFile', 'Attach the proof of purchase (PDF, JPEG or PNG), or use a sample receipt.']);
    if (!u.faultDescription.trim()) e.push(['faultDescription', 'Describe the fault: what happens, and when.']);
    if (!u.condition) e.push(['condition', 'Pick the condition of the unit.']);
    else if (u.condition !== 'Like New' && !u.conditionComment.trim()) e.push(['conditionComment', 'Describe the wear or damage. Only Like New needs no comment.']);
    if (!u.accessories.length) e.push(['accessories', `Tick what comes with the unit, or ${NO_ACC}.`]);
    if (warrantyOf(u).inWarranty === false && u.workOrder !== 'Repair' && u.workOrder !== 'Estimate') e.push(['workOrder', 'This unit is out of warranty: pick Repair or Estimate.']);
    if (isProforma && u.workOrder === 'Credit') e.push(['workOrder', 'Credit is not available for PROFORMA contacts: pick Repair or Replace.']);
    return e;
  };

  const outcomeOf = (u: Unit): Outcome => {
    const ev = evaluate(u);
    if (ev.decision === 'denied') return { kind: 'blocked', reasons: ev.reasons, ev };
    const missing = [...targetErrors.map(([f]) => TARGET_LABEL[f]), ...unitErrors(u).map(([f]) => FIELD_LABEL[f])];
    if (missing.length) return { kind: 'incomplete', reasons: [...new Set(missing)], ev };
    return { kind: ev.approved ? 'approved' : 'queue', reasons: ev.reasons, ev };
  };

  // ---------------------------------------------------------------- changes
  const touch = () => { dirty.current = true; };
  const patch = (key: string, p: Partial<Unit>) => { touch(); setUnits((us) => us.map((u) => (u.key === key ? { ...u, ...p } : u))); };

  const changeTarget = (p: Partial<Target>) => {
    const next = { ...target, ...p };
    if (p.orgId !== undefined && p.orgId !== target.orgId) next.storeId = db.orgs.find((o) => o.id === p.orgId)?.stores[0]?.id || null;
    const from = defaultsOf(target, target.storeId);
    const to = defaultsOf(next, next.storeId);
    touch();
    setUnits((us) => us.map((u) => {
      const v = applyDefaults(u, from, to);
      return next.kind === 'proforma' && u.workOrder === 'Credit' ? { ...v, workOrder: 'Repair' } : v;
    }));
    setTarget(next);
  };
  const changeStore = (u: Unit, storeId: string) => {
    const from = defaultsOf(target, u.storeId);
    const to = defaultsOf(target, storeId);
    patch(u.key, { ...applyDefaults(u, from, to), storeId });
  };

  const undoLocal = (text: string, revert: () => void) => {
    const key = `nr-undo-${++undoSeq}`;
    message.success({
      key, duration: 5,
      content: (
        <span>{text}{' '}
          <Button type="link" size="small" style={{ padding: '0 4px', height: 'auto' }}
            onClick={() => { revert(); message.destroy(key); message.info(`Undone: ${text}`); }}>Undo</Button>
        </span>
      ),
    });
  };

  const addUnit = () => {
    const from = units.find((u) => u.key === active) || units[units.length - 1];
    const u = blankUnit(contactOf(from));
    touch();
    setUnits((us) => [...us, u]);
    setActive(u.key);
    message.success(`Unit ${units.length + 1} added - contact and ship-to copied from unit ${units.indexOf(from) + 1}`);
  };
  const removeUnit = (key: string) => {
    const idx = units.findIndex((u) => u.key === key);
    if (idx < 0 || units.length < 2) return;
    const u = units[idx];
    const before = units;
    const beforeActive = active;
    const next = units.filter((x) => x.key !== key);
    touch();
    setUnits(next);
    if (active === key) setActive(next[Math.max(0, idx - 1)].key);
    const name = `Unit ${idx + 1}${u.customerRef.trim() ? ` (${u.customerRef.trim()})` : ''}`;
    if (hasInput(u)) undoLocal(`${name} removed`, () => { touch(); setUnits(before); setActive(beforeActive); });
    else message.success(`Empty ${name.toLowerCase()} removed`);
  };

  const startOver = () => {
    const before = { units, target, active };
    const fresh = blankUnit(defaultsOf(target, partner ? org?.stores[0]?.id || null : target.storeId, partner ? org?.stores[0]?.id || null : null));
    setUnits([fresh]);
    setActive(fresh.key);
    setRestoredAt(null);
    setShowErrors(false);
    dirty.current = false;
    clearDraft(me.id);
    undoLocal('Unfinished request cleared', () => {
      touch();
      setUnits(before.units);
      setTarget(before.target);
      setActive(before.active);
    });
  };

  const onSerial = (u: Unit, value: string) => {
    const d = decodeSerial(value);
    const match = d?.valid ? allowed.find((p) => p.pid === d.pid) : undefined;
    patch(u.key, { serial: value, ...(match ? { productId: match.id } : {}) });
  };
  const scan = (u: Unit) => {
    const pool = allowed;
    if (!pool.length) { message.error('No product is available to scan for this account'); return; }
    setScanning(u.key);
    setTimeout(() => {
      const p = pool.find((x) => x.id === u.productId) || pool[Math.floor(Math.random() * pool.length)];
      const serial = makeSerial(p.pid, 2 + Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 99998));
      patch(u.key, { serial, serialTba: false, productId: p.id });
      setScanning(null);
      message.success(`Serial ${prettySerial(serial)} scanned - ${p.brand} ${p.name}`);
    }, 450);
  };
  const attachPop = (u: Unit, file: string) => {
    if (!/\.(pdf|jpe?g|png)$/i.test(file)) {
      setPopRejected((m) => ({ ...m, [u.key]: `${file} is not a PDF, JPEG or PNG. Save the receipt in one of those formats and attach it again.` }));
      return;
    }
    setPopRejected((m) => ({ ...m, [u.key]: '' }));
    patch(u.key, { popFile: file });
    setChecking((m) => ({ ...m, [u.key]: true }));
    setTimeout(() => setChecking((m) => ({ ...m, [u.key]: false })), 900);
  };
  const setAccessories = (u: Unit, next: string[]) => {
    const added = next.filter((a) => !u.accessories.includes(a));
    let v = next;
    if (added.includes(NO_ACC)) v = [NO_ACC];
    else if (added.length) v = next.filter((a) => a !== NO_ACC);
    patch(u.key, { accessories: v });
  };

  // ---------------------------------------------------------------- submit
  const formOf = (u: Unit): RequestForm => ({
    orgId: org?.id || null, proformaId: proforma?.id || null, storeId: partner ? u.storeId : target.storeId,
    customerRef: u.customerRef.trim(), customerName: u.customerName.trim(), customerAddress: u.customerAddress.trim(),
    returnAddress: u.differentReturn ? u.returnAddress.trim() : '', phone: u.phone.trim(), email: u.email.trim(), country,
    ticketNo: target.ticketNo.trim() || null, serial: u.serialTba ? 'TBA' : u.serial.trim(), productId: u.productId || '',
    purchaseDate: u.purchaseDate, popFile: u.popFile, faultDescription: u.faultDescription.trim(), condition: u.condition || 'Used',
    conditionComment: u.conditionComment.trim(), soldAs: u.soldAs, accessories: u.accessories, media: u.media, workOrder: u.workOrder,
    notes: u.notes.trim(), via: partner ? 'portal' : 'agent',
  });

  const scrollToId = (id: string) => setTimeout(() => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.querySelector<HTMLElement>('input:not([type=hidden]), textarea')?.focus({ preventScroll: true });
  }, 80);

  const submit = () => {
    setShowErrors(true);
    if (targetErrors.length) { scrollToId(`nr-target-${targetErrors[0][0]}`); return; }
    const firstBad = units.find((u) => unitErrors(u).length);
    if (firstBad) {
      setActive(firstBad.key);
      scrollToId(`nr-${firstBad.key}-${unitErrors(firstBad)[0][0]}`);
      return;
    }
    const blocked = units.find((u) => evaluate(u).decision === 'denied');
    if (blocked) { scrollToId('nr-check'); return; }
    setBusy(true);
    setTimeout(() => {
      const results: Submitted[] = units.map((u, i) => {
        const res = submitRma(formOf(u));
        return {
          no: i + 1, ref: u.customerRef.trim(), productName: productById(u.productId)?.name || '-', rmaId: res.rma?.id || null,
          number: res.rma ? res.rma.rmaNo || res.rma.reqNo : null, approved: res.evaluation.approved && !!res.rma, reasons: res.evaluation.reasons,
        };
      });
      clearDraft(me.id);
      dirty.current = false;
      setDone(results);
      setBusy(false);
      setRestoredAt(null);
      const ok = results.filter((r) => r.approved);
      const queued = results.filter((r) => !r.approved && r.rmaId);
      message.success(results.length === 1
        ? ok.length ? `${ok[0].number} approved - ${ok[0].productName}` : `${queued[0]?.number} sent to a CX agent for approval`
        : `${plural(results.length, 'request')} submitted: ${ok.length} approved, ${queued.length} sent for review`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 600);
  };

  const raiseAnother = () => {
    const first = units[0];
    const u = blankUnit(contactOf(first));
    setUnits([u]);
    setActive(u.key);
    setShowErrors(false);
    setDone(null);
    dirty.current = false;
    message.success(`New request started for ${org?.name || proforma?.name || 'the same customer'} - contact and ship-to kept`);
  };

  const header = (
    <PageHeader
      title={partner ? 'New RMA request' : 'Raise an RMA'}
      desc={partner
        ? `For ${org?.name || 'your organisation'}. ${org?.repairRights ? 'Requests that pass the checks are approved at once.' : 'Every request goes to an inMusic CX agent for approval.'} Add several units for one customer in one go.`
        : 'For a retail partner or a PROFORMA contact. Add several units for one customer in one go; each is checked as you type.'}
      extra={<Button icon={<CloudUploadOutlined />} onClick={() => nav('/rma/bulk')}>Bulk upload (CSV)</Button>}
    />
  );

  // ---------------------------------------------------------------- success moment
  if (done) {
    const ok = done.filter((r) => r.approved);
    const queued = done.filter((r) => !r.approved && r.rmaId);
    const failed = done.filter((r) => !r.rmaId);
    const docRma = rmaById(doc?.id);
    return (
      <div>
        {header}
        <Card>
          <Result
            status="success"
            title={done.length === 1 ? (ok.length ? `${ok[0].number} approved` : 'Request sent for approval') : `${plural(done.length, 'request')} submitted`}
            subTitle={`${ok.length ? `${ok.length} approved at once` : 'None approved at once'}${queued.length ? `, ${queued.length} sent to a CX agent` : ''}${failed.length ? `, ${failed.length} not accepted` : ''}. ${org?.name || proforma?.name || ''}`}
            extra={[
              <Button key="again" onClick={raiseAnother}>Raise another (keeps contact)</Button>,
              <Button key="list" type="primary" onClick={() => nav('/rmas')}>{partner ? 'Go to My RMAs' : 'Go to RMA lookup'}</Button>,
            ]}
          >
            <Flex vertical gap={16} style={{ maxWidth: 760, margin: '0 auto' }}>
              {ok.length ? (
                <div>
                  <Typography.Title level={5} style={{ marginTop: 0 }}><CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> Approved: ship the unit with the paperwork</Typography.Title>
                  <Flex vertical gap={8}>
                    {ok.map((r) => {
                      const rma = rmaById(r.rmaId);
                      return (
                        <Flex key={r.no} justify="space-between" align="center" gap={12} wrap>
                          <span><b>{r.number}</b> <span className="muted small">· unit {r.no} · {r.productName}{r.ref ? ` · ref ${r.ref}` : ''}</span></span>
                          <Flex gap={8} wrap>
                            <Button size="small" icon={<FilePdfOutlined />} onClick={() => r.rmaId && setDoc({ id: r.rmaId, kind: 'rma' })}>View RMA document</Button>
                            <Tooltip title={rma?.courierLabel ? undefined : `No inMusic-paid label for ${rma?.orgName || 'this account'}: ship the unit with your own courier.`}>
                              <Button size="small" icon={<CarOutlined />} disabled={!rma?.courierLabel} onClick={() => r.rmaId && setDoc({ id: r.rmaId, kind: 'label' })}>Return label</Button>
                            </Tooltip>
                            <Button size="small" type="link" onClick={() => r.rmaId && nav(`/rmas/${r.rmaId}`)}>Open <ArrowRightOutlined /></Button>
                          </Flex>
                        </Flex>
                      );
                    })}
                  </Flex>
                  <p className="muted small" style={{ margin: '8px 0 0' }}>The "RMA Approved" email with the PDF{ok.some((r) => rmaById(r.rmaId)?.courierLabel) ? ' and the label' : ''} is on its way to {units[0]?.email}.</p>
                </div>
              ) : null}
              {queued.length ? (
                <div>
                  <Typography.Title level={5} style={{ marginTop: 0 }}><TeamOutlined /> With a CX agent for approval</Typography.Title>
                  <Flex vertical gap={10}>
                    {queued.map((r) => (
                      <div key={r.no} className="clickable-row" onClick={() => r.rmaId && nav(`/rmas/${r.rmaId}`)}>
                        <div><b>{r.number}</b> <span className="muted small">· unit {r.no} · {r.productName}{r.ref ? ` · ref ${r.ref}` : ''}</span></div>
                        <ul className="reason-list small" style={{ marginTop: 4 }}>
                          {r.reasons.map((x) => <li key={x}><ExclamationCircleFilled /> {x}</li>)}
                        </ul>
                      </div>
                    ))}
                  </Flex>
                  <p className="muted small" style={{ margin: '8px 0 0' }}>You are emailed as soon as each one is decided.</p>
                </div>
              ) : null}
              {failed.length ? (
                <Alert type="error" showIcon title={`${plural(failed.length, 'unit')} not accepted`}
                  description={failed.map((r) => `Unit ${r.no}: ${r.reasons.join('; ')}`).join(' ')} />
              ) : null}
            </Flex>
          </Result>
        </Card>
        <RmaDocumentModal rma={docRma} open={!!docRma} kind={doc?.kind} onClose={() => setDoc(null)} />
      </div>
    );
  }

  // ---------------------------------------------------------------- the form
  const activeUnit = units.find((u) => u.key === active) || units[0];
  const activeIdx = units.indexOf(activeUnit);
  const outcomes = units.map(outcomeOf);
  const tErr = (f: TargetField) => (showErrors ? targetErrors.find(([k]) => k === f)?.[1] : undefined);
  const errorCount = targetErrors.length + units.reduce((n, u) => n + unitErrors(u).length, 0);
  const anyApproved = outcomes.some((o) => o.kind === 'approved' || (o.kind === 'incomplete' && o.ev.approved));
  const email = activeUnit.email.trim() || org?.email || proforma?.email || 'the customer';

  const renderUnit = (u: Unit, i: number) => {
    const errs = unitErrors(u);
    const err = (f: UnitField) => (showErrors ? errs.find(([k]) => k === f)?.[1] : undefined);
    const id = (f: UnitField) => `nr-${u.key}-${f}`;
    const d = decodeSerial(u.serial);
    const serialProduct = d?.valid ? db.products.find((p) => p.pid === d.pid) : undefined;
    const product = productById(u.productId);
    const w = warrantyOf(u);
    const pop = u.popFile ? checkPop(u.popFile) : null;
    const woAllowed = (wo: WorkOrder) => !(w.inWarranty === false && wo !== 'Repair' && wo !== 'Estimate') && !(isProforma && wo === 'Credit');
    const stores = org?.stores || [];
    return (
      <Flex vertical gap={20}>
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>Customer and shipping</Typography.Title>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} id={id('customerRef')}>
              <FieldLabel required hint="Your order, ticket or customer number. It appears on every update.">Customer ref</FieldLabel>
              <Input value={u.customerRef} onChange={(e) => patch(u.key, { customerRef: e.target.value })} status={err('customerRef') ? 'error' : undefined} placeholder="For example ORD-58213" />
              <FieldError show={!!err('customerRef')} text={err('customerRef')} />
            </Col>
            {partner && stores.length ? (
              <Col xs={24} md={12} id={id('storeId')}>
                <FieldLabel required hint="The unit is collected from here.">Store</FieldLabel>
                <Select style={{ width: '100%' }} value={u.storeId || undefined} placeholder="Pick a store" status={err('storeId') ? 'error' : undefined}
                  onChange={(v: string) => changeStore(u, v)} options={stores.map((s) => ({ value: s.id, label: s.name }))} />
                <FieldError show={!!err('storeId')} text={err('storeId')} />
              </Col>
            ) : null}
            <Col xs={24} md={12}>
              <FieldLabel hint="Shown on the RMA paperwork if you add it." optional>Customer name</FieldLabel>
              <Input value={u.customerName} onChange={(e) => patch(u.key, { customerName: e.target.value })} placeholder="Name of the person who bought it" />
            </Col>
            <Col xs={24} md={12} id={id('customerAddress')}>
              <FieldLabel required hint={isProforma ? 'From the PROFORMA contact.' : 'Prefilled with the store address.'}>Customer address</FieldLabel>
              <Input value={u.customerAddress} onChange={(e) => patch(u.key, { customerAddress: e.target.value })} status={err('customerAddress') ? 'error' : undefined} />
              <FieldError show={!!err('customerAddress')} text={err('customerAddress')} />
            </Col>
            <Col xs={24}>
              <Flex gap={10} align="center">
                <Switch checked={u.differentReturn} onChange={(v) => patch(u.key, { differentReturn: v })} aria-label="Return to a different address" />
                <span>Return to a different address</span>
                <span className="muted small">The repaired unit goes back to the customer address unless you switch this on.</span>
              </Flex>
            </Col>
            {u.differentReturn ? (
              <Col xs={24} id={id('returnAddress')}>
                <FieldLabel hint="Where the repaired unit goes instead." required>Return address</FieldLabel>
                <Input.TextArea rows={2} value={u.returnAddress} onChange={(e) => patch(u.key, { returnAddress: e.target.value })} status={err('returnAddress') ? 'error' : undefined} placeholder="Street, city, postcode" />
                <FieldError show={!!err('returnAddress')} text={err('returnAddress')} />
              </Col>
            ) : null}
            <Col xs={24} md={12}>
              <FieldLabel hint="Only if the service team may need to call." optional>Phone</FieldLabel>
              <Input value={u.phone} onChange={(e) => patch(u.key, { phone: e.target.value })} />
            </Col>
            <Col xs={24} md={12} id={id('email')}>
              <FieldLabel required hint="The RMA paperwork and every update go here.">Email</FieldLabel>
              <Input type="email" value={u.email} onChange={(e) => patch(u.key, { email: e.target.value })} status={err('email') ? 'error' : undefined} />
              <FieldError show={!!err('email')} text={err('email')} />
            </Col>
          </Row>
        </div>

        <Divider style={{ margin: 0 }} />
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>Product</Typography.Title>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} id={id('serial')}>
              <FieldLabel hint="On the label under the unit. Scanning it fills in the product." required>Serial number</FieldLabel>
              <Flex gap={8}>
                <Input value={u.serialTba ? 'TBA' : u.serial} disabled={u.serialTba} onChange={(e) => onSerial(u, e.target.value)}
                  status={err('serial') ? 'error' : undefined} placeholder="(21)B5 2509 2670 00066" className="mono" />
                <Tooltip title={u.serialTba ? 'Untick Serial unknown (TBA) to scan a serial.' : undefined}>
                  <Button icon={<ScanOutlined />} loading={scanning === u.key} disabled={u.serialTba} onClick={() => scan(u)} style={{ flex: 'none' }}>Scan barcode</Button>
                </Tooltip>
              </Flex>
              <Checkbox style={{ marginTop: 8 }} checked={u.serialTba} onChange={(e) => patch(u.key, { serialTba: e.target.checked })}>Serial unknown (TBA)</Checkbox>
              <div className="small" style={{ marginTop: 4 }} aria-live="polite">
                {u.serialTba ? <span className="muted">Without a serial a CX agent reviews the request; the warranty counts from the purchase date.</span>
                  : !u.serial.trim() ? null
                    : d?.valid ? (
                      <span><CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> {d.label} · product ID {d.pid}
                        {serialProduct ? ` · ${serialProduct.brand} ${serialProduct.name}` : ' is not in the product database'}</span>
                    ) : <span style={{ color: 'var(--ant-color-warning-text)' }}>Not an inMusic serial yet: 2 letters or digits, then 4 digits for the month, 4 for the product and 5 for the unit.</span>}
              </div>
              <FieldError show={!!err('serial')} text={err('serial')} />
            </Col>
            <Col xs={24} md={12} id={id('productId')}>
              <FieldLabel hint="Filled in from the serial when the serial is known." required>Product</FieldLabel>
              <Select style={{ width: '100%' }} value={u.productId || undefined} placeholder="Search by name or SKU" status={err('productId') ? 'error' : undefined}
                showSearch={{ optionFilterProp: 'search' }} onChange={(v: string) => patch(u.key, { productId: v })}
                options={allowed.map((p) => ({ value: p.id, search: `${p.brand} ${p.name} ${p.sku}`, label: <span>{p.brand} {p.name} <span className="muted small">{p.sku}</span></span> }))}
                notFoundContent={<span className="muted small">No product matches. Only the brands on {org?.name || 'this account'} are listed.</span>} />
              {product && d?.valid && serialProduct && serialProduct.id !== product.id ? (
                <div className="small" style={{ marginTop: 6, color: 'var(--ant-color-warning-text)' }}>
                  The serial belongs to {serialProduct.brand} {serialProduct.name}.{' '}
                  {allowed.some((p) => p.id === serialProduct.id) ? (
                    <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => patch(u.key, { productId: serialProduct.id })}>Use {serialProduct.name}</Button>
                  ) : 'Check the serial, or a CX agent reviews the request.'}
                </div>
              ) : null}
              <FieldError show={!!err('productId')} text={err('productId')} />
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel optional hint="Without it, the warranty counts from the build month in the serial.">Purchase date</FieldLabel>
              <DatePicker style={{ width: '100%' }} format="DD MMM YYYY" value={u.purchaseDate ? dayjs(u.purchaseDate) : null}
                disabledDate={(x) => x.isAfter(dayjs(), 'day')} onChange={(x) => patch(u.key, { purchaseDate: x ? x.format('YYYY-MM-DD') : null })} />
              {w.inWarranty !== null ? (
                <div className="small" style={{ marginTop: 6 }}>
                  {w.inWarranty
                    ? <span><SafetyCertificateOutlined style={{ color: 'var(--ant-color-success)' }} /> In warranty: {plural(w.ageMonths || 0, 'month')} old by {w.basis}, warranty is {w.months} months.</span>
                    : <span style={{ color: 'var(--ant-color-warning-text)' }}>Out of warranty: {w.ageMonths} months old by {w.basis}. Repair or Estimate only.</span>}
                </div>
              ) : null}
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel hint="How the unit was sold to the customer.">Sold as</FieldLabel>
              <Segmented<Rma['soldAs']> block value={u.soldAs} onChange={(v) => patch(u.key, { soldAs: v })} options={[...SOLD_AS]} />
            </Col>
          </Row>
        </div>

        <Divider style={{ margin: 0 }} />
        <div id={id('popFile')}>
          <Typography.Title level={5} style={{ marginTop: 0 }}>Proof of purchase</Typography.Title>
          <FieldLabel required={partner} optional={!partner}
            hint={partner ? 'Invoice or receipt, PDF, JPEG or PNG. Checked by Azure AI when attached.' : 'Without it the request goes to the approval queue. Checked by Azure AI when attached.'}>
            Receipt or invoice
          </FieldLabel>
          <Flex gap={8} wrap>
            <Upload accept=".pdf,.jpg,.jpeg,.png" showUploadList={false} beforeUpload={(f) => { attachPop(u, f.name); return Upload.LIST_IGNORE; }}>
              <Button icon={<UploadOutlined />} danger={!!err('popFile')}>{u.popFile ? 'Replace file' : 'Upload PDF, JPEG or PNG'}</Button>
            </Upload>
            <Dropdown trigger={['click']} menu={{
              items: SAMPLE_RECEIPTS.map((s) => ({ key: s.key, label: <span>{s.label} <span className="muted small">· {s.hint}</span></span> })),
              onClick: ({ key }) => { const s = SAMPLE_RECEIPTS.find((x) => x.key === key); if (s) attachPop(u, s.file); },
            }}>
              <Button icon={<FileTextOutlined />}>Use a sample receipt <DownOutlined /></Button>
            </Dropdown>
          </Flex>
          <FieldError show={!!popRejected[u.key]} text={popRejected[u.key]} />
          <FieldError show={!!err('popFile')} text={err('popFile')} />
          {u.popFile ? (
            <div style={{ marginTop: 12 }}>
              {checking[u.key] ? (
                <Flex gap={10} align="center" className="small"><Spin size="small" /> Checking {u.popFile} with Azure AI...</Flex>
              ) : pop ? (
                <Alert type={VERDICT[pop.verdict].type} showIcon
                  title={<span><PaperClipOutlined /> {u.popFile} · <b>{VERDICT[pop.verdict].label}</b> ({Math.round(pop.confidence * 100)}% confidence)</span>}
                  description={
                    <div>
                      <ul className="reason-list small" style={{ margin: '2px 0 6px' }}>
                        {pop.findings.map((f) => <li key={f}>{f}</li>)}
                      </ul>
                      <span className="small muted"><ApiOutlined /> Checked by Azure AI in inMusic's own Azure environment.{pop.verdict !== 'valid' ? ' The request goes to a CX agent for a manual check.' : ''}</span>
                    </div>
                  }
                  action={<Button size="small" type="link" onClick={() => patch(u.key, { popFile: null })}>Remove</Button>} />
              ) : null}
            </div>
          ) : null}
        </div>

        <Divider style={{ margin: 0 }} />
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>Fault and condition</Typography.Title>
          <Flex vertical gap={16}>
            <div id={id('faultDescription')}>
              <FieldLabel hint="What happens, and since when." required>Fault description</FieldLabel>
              <Input.TextArea rows={3} value={u.faultDescription} onChange={(e) => patch(u.key, { faultDescription: e.target.value })}
                status={err('faultDescription') ? 'error' : undefined} placeholder="What happens, and when. For example: no power after a firmware update." />
              <FieldError show={!!err('faultDescription')} text={err('faultDescription')} />
            </div>
            <div id={id('condition')}>
              <FieldLabel hint="How the unit looks before it ships." required>Condition</FieldLabel>
              <Segmented<string> block value={u.condition ?? ''} onChange={(v) => patch(u.key, { condition: v as Condition })} options={CONDITIONS}
                orientation={screens.md === false ? 'vertical' : 'horizontal'} />
              <FieldError show={!!err('condition')} text={err('condition')} />
            </div>
            <div id={id('conditionComment')}>
              <FieldLabel hint="Marks and damage. Needed unless it is Like New." required={!!u.condition && u.condition !== 'Like New'} optional={!u.condition || u.condition === 'Like New'}>Condition comment</FieldLabel>
              <Input value={u.conditionComment} onChange={(e) => patch(u.key, { conditionComment: e.target.value })} status={err('conditionComment') ? 'error' : undefined}
                placeholder="For example: scuffs on the top panel, one knob missing" />
              <FieldError show={!!err('conditionComment')} text={err('conditionComment')} />
            </div>
            <div id={id('accessories')}>
              <FieldLabel required hint="What goes in the box with the unit. Goods-in checks it on arrival.">Accessories</FieldLabel>
              <Checkbox.Group value={u.accessories} onChange={(v) => setAccessories(u, v as string[])} options={RETURN_ACCESSORIES}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }} />
              <FieldError show={!!err('accessories')} text={err('accessories')} />
            </div>
            <div>
              <FieldLabel optional hint="Show the fault or the damage. It speeds up the review.">Photos or videos</FieldLabel>
              <Flex gap={8} wrap>
                <Upload accept="image/*,video/*" multiple showUploadList={false}
                  beforeUpload={(f) => { patch(u.key, { media: [...new Set([...u.media, f.name])] }); return Upload.LIST_IGNORE; }}>
                  <Button icon={<CameraOutlined />}>Add photos or videos</Button>
                </Upload>
                <Button onClick={() => patch(u.key, { media: [...new Set([...u.media, ...SAMPLE_MEDIA])] })}>Use sample photos</Button>
              </Flex>
              {u.media.length ? (
                <Flex gap={6} wrap style={{ marginTop: 8 }}>
                  {u.media.map((m) => (
                    <Tag key={m} closable onClose={(e) => { e.preventDefault(); patch(u.key, { media: u.media.filter((x) => x !== m) }); }}
                      icon={<PaperClipOutlined />}>{m}</Tag>
                  ))}
                </Flex>
              ) : null}
            </div>
          </Flex>
        </div>

        <Divider style={{ margin: 0 }} />
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>Work order and notes</Typography.Title>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} id={id('workOrder')}>
              <FieldLabel required hint="Repair is the usual choice. Anything else goes to a CX agent.">Work order requested</FieldLabel>
              <Select style={{ width: '100%' }} value={u.workOrder} status={err('workOrder') ? 'error' : undefined} onChange={(v: WorkOrder) => patch(u.key, { workOrder: v })}
                options={WORK_ORDERS.map((wo) => {
                  const why = isProforma && wo === 'Credit' ? 'not for PROFORMA contacts' : w.inWarranty === false && !woAllowed(wo) ? 'not for out-of-warranty units' : '';
                  return { value: wo, disabled: !woAllowed(wo), label: why ? <span>{wo} <span className="muted small">· {why}</span></span> : wo };
                })} />
              <FieldError show={!!err('workOrder')} text={err('workOrder')} />
            </Col>
            <Col xs={24} md={12}>
              <FieldLabel hint="Seen by the CX team and the technician." optional>Other notes</FieldLabel>
              <Input.TextArea rows={2} value={u.notes} onChange={(e) => patch(u.key, { notes: e.target.value })} placeholder="Anything the service team should know" />
            </Col>
          </Row>
        </div>
        {units.length > 1 ? (
          <Flex justify="flex-end">
            <Button onClick={() => removeUnit(u.key)}>Remove unit {i + 1}</Button>
          </Flex>
        ) : null}
      </Flex>
    );
  };

  const activeOutcome = outcomes[activeIdx];
  const outcomeTitle: Record<Outcome['kind'], ReactNode> = {
    approved: <span><CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> Approved at once</span>,
    queue: <span><TeamOutlined style={{ color: 'var(--ant-color-warning)' }} /> Goes to a CX agent</span>,
    blocked: <span><CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} /> Cannot be submitted</span>,
    incomplete: <span><ExclamationCircleFilled style={{ color: 'var(--ant-color-text-tertiary)' }} /> Cannot be submitted yet</span>,
  };
  const outcomeText = (o: Outcome) => {
    switch (o.kind) {
      case 'approved': return 'It passes every check. The RMA number and paperwork come as soon as you submit.';
      case 'queue': return `An inMusic CX agent reviews it because: ${o.reasons.join('; ')}.`;
      case 'blocked': return `${o.reasons.join('; ')}.`;
      default: return `Fill in: ${o.reasons.join(', ')}.`;
    }
  };

  return (
    <div>
      {header}
      <Flex vertical gap={24}>
        {restoredAt ? (
          <Alert type="info" showIcon closable={{ onClose: () => setRestoredAt(null) }}
            title={`Your unfinished request from ${whenText(restoredAt)} is back, as you left it`}
            description={`${plural(units.length, 'unit')}${units.some((u) => u.customerRef.trim()) ? ` · ${units.map((u) => u.customerRef.trim()).filter(Boolean).join(', ')}` : ''}`}
            action={<Button size="small" onClick={startOver}>Start over</Button>} />
        ) : null}

        {staff ? (
          <Card title="Raise for">
            <Flex vertical gap={16}>
              <Segmented<Target['kind']> value={target.kind} onChange={(v) => changeTarget({ kind: v })}
                options={[{ value: 'org', label: 'Retail partner' }, { value: 'proforma', label: 'PROFORMA contact' }]} />
              {target.kind === 'org' ? (
                <Row gutter={[16, 16]}>
                  <Col xs={24} md={12} id="nr-target-orgId">
                    <FieldLabel hint="The request is raised on this partner's account." required>Retail partner</FieldLabel>
                    <Select showSearch={{ optionFilterProp: 'search' }} style={{ width: '100%' }} placeholder="Pick a retail partner" value={target.orgId || undefined}
                      status={tErr('orgId') ? 'error' : undefined} onChange={(v: string) => changeTarget({ orgId: v })}
                      options={retailOrgs.map((o) => {
                        const why = !o.returnRights ? 'no return rights' : o.status !== 'active' ? o.status : '';
                        return { value: o.id, search: `${o.name} ${o.country}`, disabled: !!why, label: <span>{o.name} <span className="muted small">· {o.country}{why ? ` · ${why}` : ''}</span></span> };
                      })} />
                    <FieldError show={!!tErr('orgId')} text={tErr('orgId')} />
                  </Col>
                  <Col xs={24} md={12} id="nr-target-storeId">
                    <FieldLabel required={!!org?.stores.length} hint="The units are collected from here.">Store</FieldLabel>
                    <Tooltip title={org ? undefined : 'Pick the retail partner first.'}>
                      <Select style={{ width: '100%' }} placeholder={org && !org.stores.length ? 'No stores set up' : 'Pick a store'} value={target.storeId || undefined}
                        disabled={!org || !org.stores.length} status={tErr('storeId') ? 'error' : undefined} onChange={(v: string) => changeTarget({ storeId: v })}
                        options={(org?.stores || []).map((s) => ({ value: s.id, label: s.name }))} />
                    </Tooltip>
                    <FieldError show={!!tErr('storeId')} text={tErr('storeId')} />
                  </Col>
                  {org ? (
                    <Col xs={24}>
                      <span className="small muted">
                        {org.repairRights ? 'Repair rights on: requests that pass the checks are approved at once.' : 'No repair rights: every request goes to a CX agent.'}
                        {org.labelEligible ? ' inMusic pays the courier collection.' : ' No paid courier label: the partner ships with its own courier.'}
                        {` Brands: ${org.brands.join(', ')}.`}
                      </span>
                    </Col>
                  ) : null}
                </Row>
              ) : (
                <div id="nr-target-proformaId">
                  <FieldLabel hint="The artist or end user the unit belongs to." required>PROFORMA contact</FieldLabel>
                  <Flex gap={8} wrap align="flex-start">
                    <Select showSearch={{ optionFilterProp: 'search' }} style={{ flex: '1 1 320px' }} placeholder="Pick an artist or end user" value={target.proformaId || undefined}
                      status={tErr('proformaId') ? 'error' : undefined} onChange={(v: string) => changeTarget({ proformaId: v })}
                      options={db.proforma.map((c) => ({ value: c.id, search: `${c.name} ${c.email} ${c.country}`, label: <span>{c.name} <span className="muted small">· {c.kind} · {c.country}</span></span> }))}
                      notFoundContent={<span className="muted small">No contact matches. Add one on the PROFORMA contacts page.</span>} />
                    <Button icon={<PlusOutlined />} onClick={() => nav('/proforma')}>Add a PROFORMA contact</Button>
                  </Flex>
                  <FieldError show={!!tErr('proformaId')} text={tErr('proformaId')} />
                  <div className="small muted" style={{ marginTop: 6 }}>PROFORMA requests are always approved by a CX agent and never end in a credit.</div>
                </div>
              )}
              <Row gutter={[16, 16]}>
                <Col xs={24} md={12} id="nr-target-ticketNo">
                  <FieldLabel optional hint="Leave it empty and a new Freshdesk ticket is created.">Existing Freshdesk ticket</FieldLabel>
                  <Input prefix="#" value={target.ticketNo} onChange={(e) => changeTarget({ ticketNo: e.target.value })} status={tErr('ticketNo') ? 'error' : undefined} placeholder="48213" inputMode="numeric" />
                  <FieldError show={!!tErr('ticketNo')} text={tErr('ticketNo')} />
                </Col>
              </Row>
            </Flex>
          </Card>
        ) : null}

        <Card title={plural(units.length, 'unit')} extra={<Button icon={<PlusOutlined />} onClick={addUnit}>Add another unit</Button>}>
          <Tabs
            type="editable-card"
            hideAdd
            activeKey={activeUnit.key}
            onChange={setActive}
            onEdit={(k, action) => { if (action === 'remove' && typeof k === 'string') removeUnit(k); if (action === 'add') addUnit(); }}
            items={units.map((u, i) => {
              const bad = showErrors && unitErrors(u).length > 0;
              const p = productById(u.productId);
              return {
                key: u.key,
                closable: units.length > 1,
                label: (
                  <span>
                    {bad ? <ExclamationCircleFilled style={{ color: 'var(--ant-color-error)' }} aria-label="Has fields to fix" /> : null} Unit {i + 1}
                    {u.customerRef.trim() || p ? <span className="muted small"> · {u.customerRef.trim() || p?.short || p?.name}</span> : null}
                  </span>
                ),
                children: renderUnit(u, i),
              };
            })}
          />
        </Card>

        <Card id="nr-check" title={`Check before you submit${units.length > 1 ? ` · unit ${activeIdx + 1}` : ''}`} extra={<span className="muted small">Updates as you type</span>}>
          <Flex vertical gap={16}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{outcomeTitle[activeOutcome.kind]}</div>
              <div className="copy" style={{ marginTop: 4 }}>{outcomeText(activeOutcome)}</div>
            </div>
            {units.length > 1 ? (
              <Flex vertical gap={4}>
                {units.map((u, i) => (
                  <Flex key={u.key} gap={10} align="baseline" className="clickable-row" onClick={() => setActive(u.key)}>
                    <b className="nowrap">Unit {i + 1}</b>
                    <span className="small">{outcomeTitle[outcomes[i].kind]}</span>
                    <span className="muted small ellipsis">{outcomes[i].kind === 'approved' ? '' : outcomes[i].reasons.join(', ')}</span>
                  </Flex>
                ))}
              </Flex>
            ) : null}
            {staff && !org && !proforma ? (
              <span className="muted small">Pick who you raise this for above: the checks depend on their rights, brands and country.</span>
            ) : (
              <Row gutter={[24, 12]}>
                {activeOutcome.ev.checks.map((c) => (
                  <Col xs={24} md={12} key={c.id}><CheckRow c={c} /></Col>
                ))}
              </Row>
            )}
          </Flex>
        </Card>

        <Card title="When you submit">
          <Flex vertical gap={16}>
            <ul className="reason-list" style={{ gap: 8 }}>
              <li><ApiOutlined /> {target.ticketNo.trim() && !tErr('ticketNo')
                ? `Freshdesk ticket #${target.ticketNo.trim()} is updated with the RMA number, product and serial.`
                : `A Freshdesk ticket is created for ${units.length === 1 ? 'the request' : 'each unit'}, with the RMA number, product and serial.`}</li>
              <li><FilePdfOutlined /> {anyApproved ? 'Each approved unit gets an RMA number at once and a PDF with QR code and barcode.' : 'Approved units get an RMA number and a PDF with QR code and barcode.'}</li>
              <li><CarOutlined /> {org?.labelEligible ? 'A courier collection label, paid by inMusic, comes with each approval.' : isProforma ? 'The PROFORMA contact ships the unit with the RMA document; CX can arrange collection.' : `No paid courier label for ${org?.name || 'this account'}: ship with your own courier.`}</li>
              <li><MailOutlined /> The "RMA Approved" email with the paperwork goes to {email}.</li>
              <li><TeamOutlined /> Units that need a review go to the CX approval queue; {email} is emailed when each is decided.</li>
            </ul>
            <Flex justify="space-between" align="center" gap={12} wrap>
              <span className="muted small">
                {showErrors && errorCount ? (
                  <span style={{ color: 'var(--ant-color-error-text)', fontWeight: 600 }}>{plural(errorCount, 'field')} to fix. The first one is shown.</span>
                ) : units.some(hasInput) ? 'Saved as a draft on this device as you type.' : 'Your input is saved as a draft on this device as you type.'}
              </span>
              <Button type="primary" size="large" loading={busy} onClick={submit}>
                {units.length === 1 ? 'Submit request' : `Submit ${units.length} requests`}
              </Button>
            </Flex>
          </Flex>
        </Card>
      </Flex>
    </div>
  );
}
