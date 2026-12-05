// The technician's job page: DNR and recall notices on open, the repair clock, status actions, the service record,
// the product's service documents, the request and goods-in findings, notes, unit history and activity.
// Costs and vendor data only where seesCosts(me) (row 26); a technician never sees them.
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Alert, App, Button, Card, Col, Flex, Input, InputNumber, Modal, Radio, Result, Row, Select, Tabs, Tag, Tooltip, Upload,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AlertOutlined, CameraOutlined, CheckCircleOutlined, ClockCircleOutlined, DeleteOutlined, DownOutlined, ExperimentOutlined,
  FileExcelOutlined, FilePdfOutlined, FileTextOutlined, FileZipOutlined, FireOutlined, LockOutlined, PauseCircleOutlined,
  PlayCircleOutlined, PlusOutlined, RedoOutlined, SendOutlined, StopOutlined, UploadOutlined, UserAddOutlined,
  VideoCameraOutlined, WarningOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import ResponsiveMenu from '../../design/base/components/ResponsiveMenu';
import { useUi } from '../../store/UiContext';
import { isEmbargoed, seesCosts, visibleFiles } from '../../store/scope';
import type { FileKind, Product, ProductFile, Rma } from '../../data/types';
import { FAULT_CATEGORIES, LABOUR_RATE_USD, REPAIR_COST_LIMIT, STATUS, WARRANTY_LABEL } from '../../data/constants';
import {
  DaysHeat, EmptyState, FieldError, FieldLabel, FuturePreview, Kv, PageHeader, PhasePill, RmaStatus, SerialText, PhoneTable } from '../../components/common';
import { ActivityFeed, FollowButton, MediaStrip, NotesPanel } from '../../components/rma';
import { useUndo } from '../../components/useUndo';
import { territoryOf } from '../../lib/rules';
import { decodeSerial, normSerial } from '../../lib/serial';
import { fmtDate, fmtDateTime, fmtDuration, fmtHours, money, plural } from '../../lib/format';

const ref = (r: Rma) => r.rmaNo || r.reqNo;
type PartLine = { sku: string; qty: number };

interface Draft {
  partsUsed: PartLine[];
  partsNeeded: PartLine[];
  labourMins: number;
  faultCategories: string[];
  externalNotes: string;
  internalNotes: string;
  serial: string;
  productId: string;
  overrideReason: string;
}
const draftFrom = (r: Rma): Draft => ({
  partsUsed: r.service.partsUsed, partsNeeded: r.service.partsNeeded, labourMins: r.service.labourMins,
  faultCategories: r.service.faultCategories, externalNotes: r.service.externalNotes, internalNotes: r.service.internalNotes,
  serial: r.serial, productId: r.productId, overrideReason: '',
});
const draftKey = (id: string) => `inmusic-rma-portal-v2:jobdraft:${id}`;

const KIND_ORDER: FileKind[] = ['Service manual', 'Schematic', 'Test application', 'ECN', 'BOM', 'How-to video', 'How-to document'];
const KIND_LABEL: Partial<Record<FileKind, string>> = {
  'Service manual': 'Service manuals', Schematic: 'Schematics', 'Test application': 'Test applications',
  ECN: 'Engineer change notices (ECNs)', BOM: 'Bills of materials (Excel)', 'How-to video': 'How-to videos', 'How-to document': 'How-to documents',
};
function fileIcon(f: ProductFile) {
  if (f.kind === 'How-to video') return <VideoCameraOutlined />;
  if (f.kind === 'Test application') return <ExperimentOutlined />;
  if (/\.xlsx?$/i.test(f.name)) return <FileExcelOutlined />;
  if (/\.zip$/i.test(f.name)) return <FileZipOutlined />;
  if (/\.pdf$/i.test(f.name)) return <FilePdfOutlined />;
  return <FileTextOutlined />;
}


export default function JobWorkspace() {
  const { id = '' } = useParams();
  const { me, rmaById, rmas } = useStore();
  const nav = useNavigate();
  const r = rmaById(id);
  if (!me) return null;
  if (!r) {
    return <Result status="404" title="No job with this reference" subTitle="It may have been removed when the demo data was reset."
      extra={<Button type="primary" onClick={() => nav('/jobs')}>Back to Jobs waiting</Button>} />;
  }
  if (!rmas().some((x) => x.id === r.id)) {
    return <Result status="403" title={`${ref(r)} is not at your service centre`} subTitle="You see the jobs routed to the centres you work at. Your Jobs waiting list has them."
      extra={<Button type="primary" onClick={() => nav('/jobs')}>Back to Jobs waiting</Button>} />;
  }
  return <Workspace key={r.id} rma={r} />;
}

// ------------------------------------------------------------------ parts editor

function PartsEditor({ title, hint, lines, onChange, product, centreId, stockLabel, usage, repairs, emptyText }: {
  title: ReactNode; hint: string; lines: PartLine[]; onChange: (l: PartLine[]) => void; product: Product | undefined;
  centreId: string; stockLabel: string; usage: Record<string, number>; repairs: number; emptyText: string;
}) {
  const parts = product?.parts || [];
  const available = parts.filter((p) => !lines.some((l) => l.sku === p.sku)).sort((a, b) => (usage[b.sku] || 0) - (usage[a.sku] || 0));
  const topSku = available[0] && usage[available[0].sku] ? available[0].sku : null;
  const cols: ColumnsType<PartLine> = [
    {
      title: 'Part', key: 'part', width: 340,
      render: (_, l) => { const p = parts.find((x) => x.sku === l.sku); return <div style={{ lineHeight: 1.3 }}><div>{p?.desc || l.sku}</div><div className="mono small muted">{l.sku}</div></div>; },
    },
    {
      title: stockLabel, key: 'stock', width: 170,
      render: (_, l) => {
        const n = parts.find((x) => x.sku === l.sku)?.stock[centreId] ?? 0;
        return n > 0 ? <span className="small">{n} at this centre</span> : <span className="small"><WarningOutlined style={{ color: 'var(--ant-color-error)' }} /> Out of stock</span>;
      },
    },
    {
      title: 'Qty', key: 'qty', width: 110,
      render: (_, l) => <InputNumber size="small" min={1} max={20} value={l.qty} aria-label={`Quantity of ${l.sku}`}
        onChange={(v) => onChange(lines.map((x) => (x.sku === l.sku ? { ...x, qty: Number(v) || 1 } : x)))} />,
    },
    {
      title: '', key: 'rm', width: 60, align: 'right',
      render: (_, l) => <Tooltip title={`Remove ${l.sku}`}><Button type="text" size="small" icon={<DeleteOutlined />} aria-label={`Remove ${l.sku}`} onClick={() => onChange(lines.filter((x) => x.sku !== l.sku))} /></Tooltip>,
    },
  ];
  return (
    <div>
      <FieldLabel optional hint={hint}>{title}</FieldLabel>
      {lines.length ? (
        <PhoneTable<PartLine> keep={['part', 'qty', 'rm']} rowKey="sku" size="small" columns={cols} dataSource={lines} pagination={false} style={{ marginBottom: 8 }} />
      ) : <p className="small muted" style={{ margin: '0 0 8px' }}>{emptyText}</p>}
      <Select
        showSearch={{ optionFilterProp: 'search' }}
        value={null}
        placeholder={<span><PlusOutlined /> Add a part of the {product?.name || 'product'}</span>}
        onChange={(sku: string) => onChange([...lines, { sku, qty: 1 }])}
        options={available.map((p) => ({
          value: p.sku,
          search: `${p.sku} ${p.desc}`,
          label: (
            <span>
              {p.desc} <span className="mono small muted">{p.sku}</span>
              <span className="small muted"> · used in {usage[p.sku] || 0} of {repairs} repairs of this model{p.sku === topSku ? ' · most used' : ''}</span>
            </span>
          ),
        }))}
        notFoundContent={<span className="small muted">Every part of this product is on the list.</span>}
        style={{ width: '100%', maxWidth: 560 }}
        aria-label="Add a part"
      />
    </div>
  );
}

// ------------------------------------------------------------------ the workspace

type Dialog = null | 'isolate' | 'estimate' | 'outcome';

function Workspace({ rma: r }: { rma: Rma }) {
  const {
    db, me, productById, userById, centreById, products, setStatus, assignRma, saveService, sendEstimate, completeRepair,
    switchOutcome, addMedia, snapshot,
  } = useStore();
  const { scope } = useUi();
  const { message, modal } = App.useApp();
  const undo = useUndo();
  const nav = useNavigate();
  const p2 = scope === 'p2';
  const no = ref(r);
  const product = productById(r.productId);
  const centre = centreById(r.serviceCentreId);
  const territory = territoryOf(r.country);
  const isTech = me?.role === 'tech';
  const costs = seesCosts(me);

  // Live repair clock (row 51): ticks every second while it runs.
  const [now, setNow] = useState(() => Date.now());
  const running = !!r.repairStartedAt;
  useEffect(() => {
    if (!running) return undefined;
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { window.clearTimeout(first); window.clearInterval(t); };
  }, [running]);
  const clockSeconds = r.repairSeconds + (r.repairStartedAt ? Math.max(0, (now - new Date(r.repairStartedAt).getTime()) / 1000) : 0);

  // Service record draft (row 52), kept for this browser tab until saved (B12).
  const [draft, setDraft] = useState<Draft>(() => {
    try { const raw = sessionStorage.getItem(draftKey(r.id)); if (raw) return JSON.parse(raw) as Draft; } catch { /* storage unavailable */ }
    return draftFrom(r);
  });
  const clean = draftFrom(r);
  const dirty = JSON.stringify(draft) !== JSON.stringify(clean);
  useEffect(() => {
    try { if (dirty) sessionStorage.setItem(draftKey(r.id), JSON.stringify(draft)); else sessionStorage.removeItem(draftKey(r.id)); } catch { /* ignore */ }
  }, [draft, dirty, r.id]);
  const [svcTried, setSvcTried] = useState(false);
  const [tab, setTab] = useState('service');

  // Dialogs
  const [dlg, setDlg] = useState<Dialog>(null);
  const [isoKind, setIsoKind] = useState<'ISO_SPARES' | 'ISO_INFO'>('ISO_SPARES');
  const [isoNote, setIsoNote] = useState('');
  const [est, setEst] = useState<{ parts: number | null; labour: number | null; shipping: number | null }>({ parts: null, labour: null, shipping: null });
  const [outType, setOutType] = useState<'Replacement' | 'Credit' | undefined>(undefined);
  const [outReason, setOutReason] = useState('');
  const [pivoted, setPivoted] = useState(false);
  const [dlgTried, setDlgTried] = useState(false);

  if (!me) return null;

  // ------------------------------------------------------------------ derived data
  const history = db.rmas.filter((x) => x.productId === r.productId && x.id !== r.id && x.status === 'COMPLETE');
  const usage: Record<string, number> = {};
  history.forEach((x) => x.service.partsUsed.forEach((l) => { usage[l.sku] = (usage[l.sku] || 0) + 1; }));
  const faultCounts = new Map<string, number>();
  history.forEach((x) => x.service.faultCategories.forEach((f) => faultCounts.set(f, (faultCounts.get(f) || 0) + 1)));
  const topFaults = [...faultCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const stockLabel = p2 ? 'Live stock (SAP)' : 'Stock (SAP, mocked)';
  const dnr = !!product?.dnr[territory];
  const closed = r.status === 'COMPLETE';
  const unitHistory = db.rmas.filter((x) => x.id !== r.id && normSerial(x.serial) === normSerial(r.serial))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const files = product ? visibleFiles(me, product).filter((f) => f.area === 'service') : [];

  // ------------------------------------------------------------------ saving the service record
  const overrideChanged = normSerial(draft.serial) !== normSerial(r.serial) || draft.productId !== r.productId;
  const svcErr = {
    serial: !draft.serial.trim() ? 'The serial cannot be empty. Type TBA if the unit has none.' : null,
    reason: overrideChanged && !draft.overrideReason.trim() ? 'Say why the unit differs from the record, for example "serial label replaced in an earlier repair".' : null,
  };
  const save = (quiet = false): boolean => {
    setSvcTried(true);
    if (svcErr.serial || svcErr.reason) {
      setTab('service');
      message.warning(`The service record for ${no} is not saved yet: ${svcErr.serial || svcErr.reason}`);
      return false;
    }
    const changes: string[] = [];
    const patch: Partial<Rma> = {};
    if (normSerial(draft.serial) !== normSerial(r.serial)) { changes.push(`serial ${r.serial} -> ${draft.serial.trim()}`); patch.serial = draft.serial.trim(); }
    if (draft.productId !== r.productId) {
      const np = productById(draft.productId);
      changes.push(`product ${r.productName} -> ${np?.name || draft.productId}`);
      patch.productId = draft.productId;
      if (np) { patch.productName = np.name; patch.brand = np.brand; }
    }
    saveService(r.id, {
      partsUsed: draft.partsUsed, partsNeeded: draft.partsNeeded, labourMins: draft.labourMins, faultCategories: draft.faultCategories,
      externalNotes: draft.externalNotes, internalNotes: draft.internalNotes,
    }, changes.length ? { patch, changes: [...changes, `reason: ${draft.overrideReason.trim()}`] } : undefined);
    setDraft((d) => ({ ...d, serial: d.serial.trim(), overrideReason: '' }));
    setSvcTried(false);
    if (!quiet) message.success(`Service record for ${no} saved${changes.length ? ' - the change of serial or product is logged' : ''}`);
    return true;
  };

  // ------------------------------------------------------------------ status actions
  const firstLocation = r.location || centre?.locations[0] || 'Bench';
  const pickUp = () => undo(`${no} picked up - it is on your Jobs waiting list`, () => assignRma(r.id, firstLocation, me.id));
  const startJob = () => undo(
    `${no} started - repair clock running${!r.techId && isTech ? ', and it is yours now' : ''}`,
    () => { if (!r.techId && isTech) assignRma(r.id, firstLocation, me.id); setStatus(r.id, 'WITH_TECH', 'Repair started'); },
  );
  const resume = (note: string, text: string) => undo(text, () => setStatus(r.id, 'WITH_TECH', note));

  const openIsolate = (k: 'ISO_SPARES' | 'ISO_INFO') => { setIsoKind(k); setIsoNote(''); setDlgTried(false); setDlg('isolate'); };
  const doIsolate = () => {
    setDlgTried(true);
    if (!isoNote.trim()) return;
    if (dirty && !save(true)) { setDlg(null); return; }
    setStatus(r.id, isoKind, isoNote.trim());
    setDlg(null);
    message.success(`${no} in isolation - ${isoKind === 'ISO_SPARES' ? 'awaiting spares' : 'awaiting information'}; repair clock paused`);
  };

  const openEstimate = () => {
    if (costs && product) {
      const partsCost = draft.partsUsed.reduce((s, l) => s + (product.parts.find((x) => x.sku === l.sku)?.cost || 0) * l.qty, 0);
      setEst({ parts: Math.round(partsCost), labour: Math.round((draft.labourMins / 60) * LABOUR_RATE_USD[territory]), shipping: 25 });
    } else setEst({ parts: null, labour: null, shipping: null });
    setDlgTried(false);
    setDlg('estimate');
  };
  const estTotal = (est.parts || 0) + (est.labour || 0) + (est.shipping || 0);
  const doEstimate = () => {
    setDlgTried(true);
    if (estTotal <= 0) return;
    if (dirty && !save(true)) { setDlg(null); return; }
    sendEstimate(r.id, { parts: est.parts || 0, labour: est.labour || 0, shipping: est.shipping || 0, currency: 'USD' });
    setDlg(null);
    message.success(`Estimate of ${money(estTotal)} sent to the customer for ${no} - repair clock paused`);
  };

  // Repair not possible (row 53); with Phase 2, live SAP stock decides Replacement or Credit (row 68).
  const checkedSkus = Array.from(new Set([...draft.partsNeeded, ...draft.partsUsed].map((l) => l.sku)));
  const stockParts = (product?.parts || []).filter((p) => !checkedSkus.length || checkedSkus.includes(p.sku));
  const outOfStock = stockParts.filter((p) => (p.stock[r.serviceCentreId] ?? 0) <= 0);
  const underWarranty = r.warranty === 'Warranty';
  const openOutcome = () => {
    let initial: 'Replacement' | 'Credit' | undefined = underWarranty ? 'Replacement' : undefined;
    let piv = false;
    if (p2 && initial === 'Replacement' && outOfStock.length) { initial = 'Credit'; piv = true; }
    setOutType(initial);
    setPivoted(piv);
    setOutReason(dnr ? `${product?.name} is Do Not Repair in ${territory}` : '');
    setDlgTried(false);
    setDlg('outcome');
  };
  const doOutcome = () => {
    setDlgTried(true);
    if (!outType || !outReason.trim()) return;
    if (dirty && !save(true)) { setDlg(null); return; }
    switchOutcome(r.id, outType, outReason.trim(), p2);
    const order = snapshot().rmas.find((x) => x.id === r.id)?.handoff?.sapOrder;
    setDlg(null);
    message.success(p2
      ? `${no} switched to ${outType} - SAP order ${order || ''} created, customer notified`
      : `${no} switched to ${outType} - the CX team and admins are told to process it`);
  };

  const complete = () => {
    if (dirty && (svcErr.serial || svcErr.reason)) { save(); return; }
    const noFaults = !draft.faultCategories.length;
    modal.confirm({
      title: `Complete the repair of ${no}?`,
      content: (
        <div>
          <p style={{ marginTop: 0 }}>This stops the repair clock at {fmtDuration(clockSeconds)}, sets today as the completion date{r.ticketNo ? ' and emails the customer through Freshdesk' : ' and closes the internal job'}.</p>
          {dirty ? <p className="small">Your unsaved service record is saved first.</p> : null}
          {noFaults ? <p className="small"><WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> No fault category is recorded yet.</p> : null}
        </div>
      ),
      okText: 'Complete repair',
      onOk: () => {
        if (dirty && !save(true)) return;
        completeRepair(r.id, p2);
        message.success(`${no} complete - clock stopped at ${fmtDuration(clockSeconds)}${r.ticketNo ? ', customer emailed' : ''}`);
      },
    });
  };

  // ------------------------------------------------------------------ action bar
  const canAct = isTech || me.role === 'superadmin';
  const unassigned = !r.techId && !closed;
  const actions: ReactNode[] = [];
  if (canAct && !closed) {
    if (unassigned) {
      actions.push(isTech
        ? <Button key="pick" icon={<UserAddOutlined />} onClick={pickUp}>Pick up</Button>
        : <Tooltip key="pick" title="Technicians pick up jobs themselves; goods-in assigns them when booking a unit in."><Button icon={<UserAddOutlined />} disabled>Pick up</Button></Tooltip>);
    }
    if (r.status === 'RECEIVED' || r.status === 'WITH_TECH') {
      actions.push(
        <ResponsiveMenu key="iso" title="Isolate the unit" menu={{
          items: [{ key: 'ISO_SPARES', label: 'Awaiting spares' }, { key: 'ISO_INFO', label: 'Awaiting information' }],
          onClick: ({ key }) => openIsolate(key as 'ISO_SPARES' | 'ISO_INFO'),
        }}>
          <Button icon={<PauseCircleOutlined />}>Isolate <DownOutlined style={{ fontSize: 10 }} /></Button>
        </ResponsiveMenu>,
      );
    }
    if (r.status === 'WITH_TECH') {
      actions.push(r.kind === 'internal'
        ? <Tooltip key="est" title="Internal jobs have no customer to send an estimate to"><Button icon={<SendOutlined />} disabled>Send estimate</Button></Tooltip>
        : <Button key="est" icon={<SendOutlined />} onClick={openEstimate}>Send estimate</Button>);
    }
    actions.push(<Button key="np" danger icon={<StopOutlined />} onClick={openOutcome}>Repair not possible</Button>);
    if (r.status === 'RECEIVED') actions.push(<Button key="start" type="primary" icon={<PlayCircleOutlined />} onClick={startJob}>Start job</Button>);
    if (r.status === 'WITH_TECH') actions.push(<Button key="done" type="primary" icon={<CheckCircleOutlined />} onClick={complete}>Complete repair</Button>);
    if (r.status === 'ISO_SPARES' || r.status === 'ISO_INFO') {
      actions.push(<Button key="resume" type="primary" icon={<RedoOutlined />} onClick={() => resume('Resumed after isolation', `${no} resumed - repair clock running`)}>Resume</Button>);
    }
    if (r.status === 'ESTIMATE' || r.status === 'AWAIT_CUST') {
      actions.push(<Button key="acc" type="primary" icon={<RedoOutlined />} onClick={() => resume('Customer accepted the estimate', `${no}: customer accepted - repair resumed, clock running`)}>Customer accepted - resume</Button>);
    }
  }

  const clockState = running ? 'running' : closed ? 'stopped' : clockSeconds > 0 ? 'paused' : 'not started';
  const actionBar = (
    <Card size="small" className="job-action-card" style={{ position: 'sticky', top: 'var(--ds-header-h)', zIndex: 5 }}>
      <Flex justify="space-between" align="center" gap={12} wrap>
        <Flex align="center" gap={10}>
          <ClockCircleOutlined style={{ fontSize: 20, color: running ? 'var(--ant-color-primary)' : 'var(--ant-color-text-tertiary)' }} />
          <div style={{ lineHeight: 1.2 }}>
            <div className="small muted">Repair clock - {clockState}</div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 600 }} aria-live="off">{fmtDuration(clockSeconds)}</div>
          </div>
        </Flex>
        {closed ? (
          <span className="small muted">Completed {fmtDateTime(r.dateCompleted)}{r.handoff ? ` - switched to ${r.handoff.type}` : ''}</span>
        ) : actions.length ? <Flex gap={8} wrap className="action-bar">{actions}</Flex> : <span className="small muted">View only</span>}
      </Flex>
    </Card>
  );

  // ------------------------------------------------------------------ high-visibility notices (row 51)
  const notices: ReactNode[] = [];
  if (dnr) {
    notices.push(
      <Alert key="dnr" type="error" showIcon icon={<StopOutlined />} title={`Do Not Repair in ${territory}`}
        description={`inMusic does not repair the ${product?.name} in ${territory}. Switch the work order to Replacement or Credit with "Repair not possible".`}
        action={!closed && canAct ? <Button size="small" danger onClick={openOutcome}>Repair not possible</Button> : undefined} />,
    );
  }
  if (product?.recall) {
    notices.push(
      <Alert key="recall" type="warning" showIcon icon={<AlertOutlined />} title={`Active recall: ${product.recall.title}`}
        description={<span>{product.recall.text} <span className="muted small">Since {fmtDate(product.recall.since)}.</span></span>} />,
    );
  }
  if (r.handoff) {
    const h = r.handoff;
    notices.push(
      <Alert key="handoff" type="info" showIcon title={`Repair not possible - switched to ${h.type}`}
        description={<span>{h.reason} <span className="muted small">({h.by}, {fmtDateTime(h.at)}). {h.processed ? `Processed${h.sapOrder ? ` as SAP order ${h.sapOrder}` : ''} by ${h.processedBy}.` : 'Waiting for the CX team to process it.'}</span></span>} />,
    );
  }

  // ------------------------------------------------------------------ tabs
  const setD = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const draftDecoded = decodeSerial(draft.serial);
  const costPanel = costs && product ? (() => {
    const partsCost = draft.partsUsed.reduce((s, l) => s + (product.parts.find((x) => x.sku === l.sku)?.cost || 0) * l.qty, 0);
    const labour = (draft.labourMins / 60) * LABOUR_RATE_USD[territory];
    const total = partsCost + labour;
    const share = product.sap.tradePrice ? total / product.sap.tradePrice : 0;
    return (
      <div style={{ background: 'var(--ant-color-fill-quaternary)', borderRadius: 12, padding: 16 }}>
        <Flex justify="space-between" align="center" wrap gap={8} style={{ marginBottom: 10 }}>
          <b>Cost of repair</b>
          <span className="small muted"><LockOutlined /> Admins and CX only - technicians do not see it</span>
        </Flex>
        <Kv columns={3} rows={[
          ['Parts (SAP cost)', money(partsCost)],
          [`Labour (${draft.labourMins} min)`, money(labour)],
          ['Total', <b key="t">{money(total)}</b>],
          ['Trade price', money(product.sap.tradePrice)],
          ['Share of trade price', `${Math.round(share * 100)}%`],
          ['Limit', `${Math.round(REPAIR_COST_LIMIT * 100)}%`],
        ]} />
        {share > REPAIR_COST_LIMIT ? (
          <div className="small" style={{ marginTop: 10 }}><WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> Over the limit - a credit may cost less than the repair. CX decides.</div>
        ) : null}
      </div>
    );
  })() : null;

  const serviceTab = (
    <Flex vertical gap={24}>
      <PartsEditor
        title="Parts used" hint="From this product's spare parts. Pick a part, then set the quantity."
        lines={draft.partsUsed} onChange={(l) => setD({ partsUsed: l })} product={product} centreId={r.serviceCentreId}
        stockLabel={stockLabel} usage={usage} repairs={history.length} emptyText="No parts used yet."
      />
      <PartsEditor
        title="Parts on back order" hint="Parts still needed. Put the job in isolation while you wait."
        lines={draft.partsNeeded} onChange={(l) => setD({ partsNeeded: l })} product={product} centreId={r.serviceCentreId}
        stockLabel={stockLabel} usage={usage} repairs={history.length} emptyText="Nothing on back order."
      />
      {p2 ? <div className="small muted"><PhasePill phase="Phase 2" /> Stock levels come live from SAP Business One at {centre?.name}.</div> : null}

      <Row gutter={[24, 16]}>
        <Col xs={24} md={10}>
          <FieldLabel optional hint="Minutes spent on the repair.">Labour time</FieldLabel>
          <Flex gap={8} wrap>
            <InputNumber min={0} max={2000} value={draft.labourMins} onChange={(v) => setD({ labourMins: Number(v) || 0 })} suffix="min" style={{ width: 140 }} aria-label="Labour minutes" />
            <Tooltip title={clockSeconds < 60 ? 'The repair clock has not run for a minute yet' : `Use ${Math.round(clockSeconds / 60)} minutes from the repair clock`}>
              <Button icon={<ClockCircleOutlined />} disabled={clockSeconds < 60}
                onClick={() => { const m = Math.round(clockSeconds / 60); setD({ labourMins: m }); message.success(`Labour on ${no} set to ${m} minutes from the repair clock`); }}>
                Fill from the repair clock
              </Button>
            </Tooltip>
          </Flex>
        </Col>
        <Col xs={24} md={14}>
          <FieldLabel optional hint="Pick every fault you found.">Fault categories</FieldLabel>
          <Select mode="multiple" allowClear value={draft.faultCategories} onChange={(v: string[]) => setD({ faultCategories: v })}
            options={FAULT_CATEGORIES.map((f) => ({ value: f, label: f }))} placeholder="Choose fault categories" style={{ width: '100%' }} aria-label="Fault categories" />
        </Col>
      </Row>

      <FuturePreview title="Suggested checks" row={73}>
        <div className="small muted" style={{ marginBottom: 6 }}>Faults found most often on the {product?.name} in earlier repairs:</div>
        {topFaults.length ? (
          <ul className="reason-list">
            {topFaults.map(([f, n]) => <li key={f}><CheckCircleOutlined /> {f} <span className="muted small">- found in {n} of {history.length} repairs</span></li>)}
          </ul>
        ) : <span className="small muted">Not enough repair history on this model yet.</span>}
      </FuturePreview>

      <div>
        <FieldLabel hint="Only if the unit on your bench differs from the record. The change is logged.">Unit differs from the record?</FieldLabel>
        <Row gutter={[24, 12]}>
          <Col xs={24} md={12}>
            <FieldLabel hint="As printed on the unit on your bench.">Serial number</FieldLabel>
            <Input className="mono" value={draft.serial} onChange={(e) => setD({ serial: e.target.value })} aria-label="Serial number"
              status={svcTried && svcErr.serial ? 'error' : undefined} />
            <FieldError show={svcTried} text={svcErr.serial} />
            <div className="small muted" style={{ marginTop: 4 }}>{draftDecoded?.valid ? draftDecoded.label : draftDecoded?.tba ? 'No serial (TBA)' : 'Not in the inMusic serial format'}</div>
          </Col>
          <Col xs={24} md={12}>
            <FieldLabel hint="The model that is actually on your bench.">Product</FieldLabel>
            <Select showSearch={{ optionFilterProp: 'label' }} value={draft.productId} onChange={(v: string) => setD({ productId: v })}
              options={products().map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} style={{ width: '100%' }} aria-label="Product" />
          </Col>
          {overrideChanged ? (
            <Col xs={24}>
              <FieldLabel hint="Kept on the record with the change." required>Why it differs</FieldLabel>
              <Input value={draft.overrideReason} onChange={(e) => setD({ overrideReason: e.target.value })} placeholder="Serial label replaced in an earlier repair"
                status={svcTried && svcErr.reason ? 'error' : undefined} aria-label="Why the unit differs" />
              <FieldError show={svcTried} text={svcErr.reason} />
            </Col>
          ) : null}
        </Row>
      </div>

      <Row gutter={[24, 16]}>
        <Col xs={24} md={12}>
          <FieldLabel optional hint={r.ticketNo ? 'Goes on the repair report the customer receives.' : 'Internal job: nobody outside inMusic sees it.'}>Notes for the customer</FieldLabel>
          <Input.TextArea rows={3} value={draft.externalNotes} onChange={(e) => setD({ externalNotes: e.target.value })} placeholder="What was wrong and what you did" aria-label="Notes for the customer" />
        </Col>
        <Col xs={24} md={12}>
          <FieldLabel optional hint="For inMusic staff and service centres only.">Internal notes</FieldLabel>
          <Input.TextArea rows={3} value={draft.internalNotes} onChange={(e) => setD({ internalNotes: e.target.value })} placeholder="Measurements, test results, anything for the next technician" aria-label="Internal notes" />
        </Col>
      </Row>

      {costPanel}

      <Flex justify="flex-end" align="center" gap={12} wrap>
        {dirty ? <span className="small muted">Unsaved changes - kept in this browser until you save</span> : <span className="small muted">All changes saved</span>}
        <Button type="primary" onClick={() => save()}>Save service record</Button>
      </Flex>
    </Flex>
  );

  const groups = KIND_ORDER.map((k) => ({ kind: k, files: files.filter((f) => f.kind === k).sort((a, b) => b.opens30d - a.opens30d) })).filter((g) => g.files.length);
  const mostOpened = [...files].sort((a, b) => b.opens30d - a.opens30d)[0];
  const openFile = (f: ProductFile) => message.success(`${f.name} opened`);
  const docsTab = files.length ? (
    <Flex vertical gap={20}>
      {mostOpened ? (
        <div className="small"><FireOutlined style={{ color: 'var(--ant-color-primary)' }} /> Most opened by technicians: <b>{mostOpened.name}</b> - {plural(mostOpened.opens30d, 'open')} in the last 30 days</div>
      ) : null}
      {groups.map((g) => (
        <div key={g.kind}>
          <div className="field-label">{KIND_LABEL[g.kind] || g.kind}</div>
          <Flex vertical gap={2}>
            {g.files.map((f) => (
              <Flex key={f.id} className="clickable-row" align="center" gap={12} justify="space-between" onClick={() => openFile(f)} role="button" tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') openFile(f); }}>
                <Flex align="center" gap={10} style={{ minWidth: 0 }}>
                  <span style={{ fontSize: 18, color: 'var(--ant-color-text-secondary)' }}>{fileIcon(f)}</span>
                  <div style={{ minWidth: 0, lineHeight: 1.3 }}>
                    <div className="ellipsis">{f.name}{f.id === mostOpened?.id ? <Tag style={{ marginLeft: 8 }}>most opened by technicians</Tag> : null}</div>
                    <div className="small muted">
                      {f.size} · updated {fmtDate(f.updatedAt)} · opened {plural(f.opens30d, 'time')} in 30 days
                      {isEmbargoed(f.embargoDate) ? <span> · <LockOutlined style={{ color: 'var(--ant-color-warning)' }} /> Embargoed until {fmtDate(f.embargoDate)} - visible to service staff only</span> : null}
                    </div>
                  </div>
                </Flex>
                <Button size="small" onClick={(e) => { e.stopPropagation(); openFile(f); }}>{f.kind === 'How-to video' ? 'Play' : 'Open'}</Button>
              </Flex>
            ))}
          </Flex>
        </div>
      ))}
    </Flex>
  ) : <EmptyState text={`No service documents for the ${product?.name || 'product'} yet.`} />;

  const engineerNames = r.engineerMedia.map((m) => m.name);
  const requestTab = (
    <Flex vertical gap={24}>
      <div>
        <div className="field-label">{r.kind === 'internal' ? 'The internal job' : "The customer's request"}</div>
        {r.kind === 'internal' ? (
          <Kv columns={2} rows={[
            ['Purpose', r.customerRef],
            ['What needs doing', r.faultDescription],
            ['Raised by', `${r.raisedBy}, ${fmtDateTime(r.createdAt)}`],
            ['Sold as', r.soldAs],
          ]} />
        ) : (
          <Kv columns={2} rows={[
            ['Fault described', r.faultDescription],
            ['Condition stated', `${r.condition}${r.conditionComment ? ` - ${r.conditionComment}` : ''}`],
            ['Accessories listed', r.accessories.length ? r.accessories.join(', ') : 'None'],
            ['Sold as', r.soldAs],
            ['Purchase date', fmtDate(r.purchaseDate)],
            ['Warranty', WARRANTY_LABEL[r.warranty]],
            ['Organisation', r.orgName],
            ['Their reference', r.customerRef],
          ]} />
        )}
      </div>
      <div>
        <div className="field-label">Goods-in findings</div>
        {r.received ? (
          <Flex vertical gap={12}>
            <Kv columns={2} rows={[
              ['Received', `${fmtDateTime(r.dateReceived)}${r.receivedBy ? ` by ${r.receivedBy}` : ''}`],
              ['Serial on the unit', <SerialText key="s" serial={r.received.serial} />],
              ['Condition found', `${r.received.condition}${r.received.conditionComment ? ` - ${r.received.conditionComment}` : ''}`],
              ['Accessories in the box', r.received.accessories.length ? r.received.accessories.join(', ') : 'None'],
              ['Location', r.location],
            ]} />
            {r.received.discrepancies.length ? (
              <Alert type="warning" showIcon title={`${plural(r.received.discrepancies.length, 'difference')} from the request${r.received.reviewed ? ` - reviewed by ${r.received.reviewedBy || 'CX'}` : ' - the CX team is reviewing it'}`}
                description={<ul className="reason-list">{r.received.discrepancies.map((d) => <li key={d}><WarningOutlined /> {d}</li>)}</ul>} />
            ) : <div className="small"><CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> The unit matched the request.</div>}
          </Flex>
        ) : <p className="small muted" style={{ margin: 0 }}>{r.kind === 'internal' ? 'Internal jobs do not go through goods-in.' : 'Not checked at goods-in yet.'}</p>}
      </div>
      <div>
        <div className="field-label">Photos and videos</div>
        <Flex vertical gap={12}>
          {r.kind === 'customer' ? <div><div className="small muted" style={{ marginBottom: 6 }}>From the customer</div><MediaStrip items={r.media} emptyText="The customer sent none." /></div> : null}
          {r.received ? <div><div className="small muted" style={{ marginBottom: 6 }}>From goods-in</div><MediaStrip items={r.received.photos} emptyText="Goods-in took none." /></div> : null}
          <div>
            <div className="small muted" style={{ marginBottom: 6 }}>From the bench</div>
            <MediaStrip items={engineerNames} emptyText="No engineer photos or videos yet." />
            <Flex gap={8} wrap style={{ marginTop: 8 }}>
              <Upload multiple accept="image/*,video/*" showUploadList={false}
                beforeUpload={(file, list) => {
                  if (file === list[list.length - 1]) { addMedia(r.id, list.map((f) => f.name), true); message.success(`${plural(list.length, 'file')} added to ${no}`); }
                  return false;
                }}>
                <Button icon={<UploadOutlined />}>Add engineer photos</Button>
              </Upload>
              <Button icon={<CameraOutlined />} onClick={() => { const n = `bench-${no.toLowerCase()}-${engineerNames.length + 1}.jpg`; addMedia(r.id, [n], true); message.success(`Photo ${n} added to ${no}`); }}>
                Take a sample photo
              </Button>
            </Flex>
          </div>
        </Flex>
      </div>
    </Flex>
  );

  const historyCols: ColumnsType<Rma> = [
    { title: 'RMA', key: 'ref', width: 170, render: (_, x) => <span className="rma-ref">{ref(x)}</span> },
    { title: 'Raised', key: 'raised', width: 120, render: (_, x) => <span className="small nowrap">{fmtDate(x.createdAt)}</span> },
    { title: 'Status', key: 'status', width: 230, render: (_, x) => <RmaStatus status={x.status} /> },
    { title: 'Faults found', key: 'faults', width: 260, render: (_, x) => <span className="small">{x.service.faultCategories.join(', ') || '-'}</span> },
    { title: 'Repair time', key: 'time', width: 110, render: (_, x) => <span className="small">{x.repairSeconds ? fmtHours(x.repairSeconds) : '-'}</span> },
  ];
  const historyTab = (
    <PhoneTable<Rma> keep={['ref', 'status', 'faults']} rowKey="id" size="middle" columns={historyCols} dataSource={unitHistory} pagination={false}
      rowClassName={() => 'is-clickable'} onRow={(x) => ({ onClick: () => nav(`/jobs/${x.id}`) })}
      locale={{ emptyText: <EmptyState text="No earlier RMAs for this serial number." /> }} />
  );

  // ------------------------------------------------------------------ page
  const assignedTo = userById(r.techId);
  return (
    <>
      <PageHeader
        back={{ label: 'Jobs waiting', to: '/jobs' }}
        eyebrow={r.kind === 'internal' ? 'Internal job' : 'Customer RMA'}
        title={<Flex component="span" align="center" gap={12} wrap><span>{no}</span><RmaStatus status={r.status} /></Flex>}
        desc={`${r.brand} ${r.productName} - ${r.kind === 'internal' ? r.customerRef : r.orgName}`}
        extra={<FollowButton rma={r} />}
      />
      <Flex vertical gap={16}>
        {notices.length ? <Flex vertical gap={8}>{notices}</Flex> : null}
        {actionBar}
        <Card title="Job">
          <Kv columns={3} rows={[
            ['Product', `${r.brand} ${r.productName}`],
            ['Serial', <SerialText key="s" serial={r.serial} />],
            ['Warranty', WARRANTY_LABEL[r.warranty]],
            ['Work order', r.workOrder],
            ['Status', STATUS[r.status].label],
            ['Technician', assignedTo ? (assignedTo.id === me.id ? `${assignedTo.name} (you)` : assignedTo.name) : 'Not assigned'],
            ['Service centre', centre ? `${centre.name} (${centre.code})` : r.serviceCentreId],
            ['Location', r.location],
            ['Days in the system', <DaysHeat key="d" from={r.dateReceived || r.createdAt} closed={closed} />],
          ]} />
        </Card>
        <Card>
          <Tabs
            activeKey={tab}
            onChange={setTab}
            items={[
              { key: 'service', label: <span>Service record{dirty ? ' *' : ''}</span>, children: serviceTab },
              { key: 'docs', label: `Documents (${files.length})`, children: docsTab },
              { key: 'request', label: 'Request and goods-in', children: requestTab },
              { key: 'notes', label: `Notes (${r.notesThread.length})`, children: <NotesPanel rma={r} /> },
              { key: 'history', label: `Unit history (${unitHistory.length})`, children: historyTab },
              { key: 'activity', label: 'Activity', children: <ActivityFeed rma={r} /> },
            ]}
          />
        </Card>
      </Flex>

      <Modal open={dlg === 'isolate'} title={`Put ${no} in isolation`} onCancel={() => setDlg(null)} onOk={doIsolate}
        okText={isoKind === 'ISO_SPARES' ? 'Isolate - awaiting spares' : 'Isolate - awaiting information'} destroyOnHidden>
        <Flex vertical gap={16}>
          <Radio.Group optionType="button" value={isoKind} onChange={(e) => setIsoKind(e.target.value as 'ISO_SPARES' | 'ISO_INFO')}
            options={[{ value: 'ISO_SPARES', label: 'Awaiting spares' }, { value: 'ISO_INFO', label: 'Awaiting information' }]} />
          <div>
            <FieldLabel required hint={isoKind === 'ISO_SPARES' ? 'Which part, and when it is due if you know.' : 'What you need, and from whom.'}>What is it waiting for?</FieldLabel>
            <Input.TextArea rows={3} value={isoNote} onChange={(e) => setIsoNote(e.target.value)} aria-label="What the job is waiting for"
              placeholder={isoKind === 'ISO_SPARES' ? 'Touchscreen module on back order, due in about 5 days' : 'Need the customer to confirm the firmware version used'}
              status={dlgTried && !isoNote.trim() ? 'error' : undefined} />
            <FieldError show={dlgTried && !isoNote.trim()} text="Say what the job is waiting for, so the next person knows." />
          </div>
          <p className="small muted" style={{ margin: 0 }}>The repair clock pauses. {r.ticketNo ? 'The customer sees the new status through Freshdesk.' : ''}</p>
        </Flex>
      </Modal>

      <Modal open={dlg === 'estimate'} title={`Send an estimate for ${no}`} onCancel={() => setDlg(null)} onOk={doEstimate}
        okText="Send estimate to the customer" destroyOnHidden>
        <Flex vertical gap={16}>
          <Row gutter={[16, 12]}>
            {(['parts', 'labour', 'shipping'] as const).map((k) => (
              <Col xs={24} sm={8} key={k}>
                <FieldLabel hint={k === 'parts' ? 'Spare parts, in US dollars.' : k === 'labour' ? 'Technician time, in US dollars.' : 'Return shipping, in US dollars.'}>{k === 'parts' ? 'Parts' : k === 'labour' ? 'Labour' : 'Shipping'}</FieldLabel>
                <InputNumber min={0} max={100000} precision={0} prefix="$" value={est[k]} onChange={(v) => setEst({ ...est, [k]: v === null ? null : Number(v) })}
                  style={{ width: '100%' }} aria-label={`${k} amount`} />
              </Col>
            ))}
          </Row>
          <div><b>Total {money(estTotal)}</b> <span className="muted small">USD</span></div>
          <FieldError show={dlgTried && estTotal <= 0} text="Enter at least one amount." />
          <p className="small muted" style={{ margin: 0 }}>Emails the customer through Freshdesk and pauses the repair clock until they reply.</p>
        </Flex>
      </Modal>

      <Modal open={dlg === 'outcome'} title={`Repair not possible - ${no}`} onCancel={() => setDlg(null)} onOk={doOutcome}
        okText={outType ? `Switch to ${outType}` : 'Switch the work order'} okButtonProps={{ danger: true }} destroyOnHidden>
        <Flex vertical gap={16}>
          <div>
            <FieldLabel required hint={underWarranty ? 'The unit is under warranty, so Replacement is the default.' : `${WARRANTY_LABEL[r.warranty]} - choose the outcome.`}>New work order</FieldLabel>
            <Radio.Group value={outType} onChange={(e) => { setOutType(e.target.value as 'Replacement' | 'Credit'); setPivoted(false); }}>
              <Flex vertical gap={8}>
                <Tooltip title={p2 && outOfStock.length ? 'Not enough stock at this centre for a replacement' : undefined}>
                  <Radio value="Replacement" disabled={p2 && outOfStock.length > 0}>Replacement <span className="muted small">- the customer gets a replacement unit</span></Radio>
                </Tooltip>
                <Radio value="Credit">Credit <span className="muted small">- the customer's account is credited</span></Radio>
              </Flex>
            </Radio.Group>
            <FieldError show={dlgTried && !outType} text="Choose Replacement or Credit." />
          </div>
          {p2 ? (
            <div style={{ background: 'var(--ant-color-fill-quaternary)', borderRadius: 12, padding: 12 }}>
              <Flex align="center" gap={8} style={{ marginBottom: 6 }}><PhasePill phase="Phase 2" /><b className="small">Live stock (SAP) at {centre?.name}</b></Flex>
              <ul className="reason-list">
                {stockParts.map((p) => {
                  const n = p.stock[r.serviceCentreId] ?? 0;
                  return <li key={p.sku} className="small">{n > 0 ? <CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> : <WarningOutlined style={{ color: 'var(--ant-color-error)' }} />} {p.desc} <span className="mono muted">{p.sku}</span> - {n > 0 ? `${n} in stock` : 'out of stock'}</li>;
                })}
              </ul>
              <div className="small" style={{ marginTop: 8 }}>
                {outOfStock.length
                  ? pivoted ? <span><b>Switched to Credit:</b> {outOfStock.map((p) => p.sku).join(', ')} is out of stock, so a replacement is not possible. The CX team is told.</span>
                    : <span>{outOfStock.map((p) => p.sku).join(', ')} is out of stock - Credit is the only outcome. The CX team is told.</span>
                  : <span><b>In stock - Replacement confirmed.</b> SAP Business One creates the order and deducts the stock.</span>}
              </div>
            </div>
          ) : null}
          <div>
            <FieldLabel hint="The CX team and the customer see it." required>Reason</FieldLabel>
            <Input.TextArea rows={3} value={outReason} onChange={(e) => setOutReason(e.target.value)} aria-label="Reason the repair is not possible"
              placeholder="Main board failed and is no longer available" status={dlgTried && !outReason.trim() ? 'error' : undefined} />
            <FieldError show={dlgTried && !outReason.trim()} text="Say why the unit cannot be repaired - the CX team and the customer see it." />
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            This stops the repair clock, completes the job and {p2 ? 'creates the order in SAP Business One' : 'tells the CX team and admins to process it in the ERP'}. The customer is notified.
          </p>
        </Flex>
      </Modal>
    </>
  );
}
