// One RMA. Staff view: corrections and re-assignment, status changes that notify the customer, notes synced with
// Freshdesk, media, the unit's history and (Phase 2) its SAP equipment card. Partner view: only the partner fields,
// the progress rail, the next step, Contact Support, photos and the public activity.
import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Alert, App, Button, Card, Drawer, Dropdown, Flex, Grid, Input, Progress, Result, Select, Tabs, Tooltip, Upload,
} from 'antd';
import {
  AlertOutlined, CheckCircleFilled, CheckOutlined, CloseCircleFilled, DownOutlined, EditOutlined, ExclamationCircleFilled,
  FilePdfOutlined, PaperClipOutlined, SafetyCertificateOutlined, TruckOutlined, UploadOutlined, WarningFilled, WarningOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useUi } from '../../store/UiContext';
import { seesCosts } from '../../store/scope';
import { useUndo } from '../../components/useUndo';
import {
  DaysHeat, EmptyState, FieldError, FieldLabel, Kv, PageHeader, PhasePill, ProductCell, RmaStatus, SerialText, PhoneTable } from '../../components/common';
import { ActivityFeed, FollowButton, MediaStrip, NotesPanel, RmaDocumentModal, RmaRail } from '../../components/rma';
import { STATUS, WARRANTY_LABEL, WORK_ORDERS } from '../../data/constants';
import type { PopCheck, Rma, SapRegion, StatusKey, WorkOrder } from '../../data/types';
import { fmtDate, fmtDateTime, fmtHours, money, plural } from '../../lib/format';
import { decodeSerial, normSerial, prettySerial } from '../../lib/serial';
import { centreForCountry, territoryOf, warrantyFor } from '../../lib/rules';

const refOf = (r: Rma) => r.rmaNo || r.reqNo;
const faultOf = (r: Rma) => (r.service.faultCategories.length
  ? r.service.faultCategories.join(', ')
  : r.status === 'COMPLETE' ? 'Not recorded' : 'Not diagnosed yet');
const pct = (n: number) => `${Math.round(n * 100)}%`;
const VIA: Record<Rma['raisedVia'], string> = { portal: 'partner portal', bulk: 'bulk CSV upload', agent: 'CX agent', internal: 'internal job' };
/** Statuses an agent may set by hand once a request has been approved. */
const MANUAL: StatusKey[] = ['RECEIVED', 'WITH_TECH', 'ISO_SPARES', 'ISO_INFO', 'ESTIMATE', 'AWAIT_CUST', 'COMPLETE'];
const SAP_REGION_OF: Record<string, SapRegion> = { US: 'USA', CA: 'CA', UK: 'UK', IE: 'UK', JP: 'JP', AU: 'AU' };

// ------------------------------------------------------------------ shared with the approval queue

const VERDICT: Record<PopCheck['verdict'], { label: string; icon: ReactNode }> = {
  valid: { label: 'Valid', icon: <CheckCircleFilled style={{ color: 'var(--ant-color-success)' }} /> },
  suspicious: { label: 'Suspicious', icon: <WarningFilled style={{ color: 'var(--ant-color-warning)' }} /> },
  unreadable: { label: 'Unreadable', icon: <CloseCircleFilled style={{ color: 'var(--ant-color-error)' }} /> },
};

/** The AI verdict on the proof of purchase in one short line (row 72). */
export function PopVerdict({ rma }: { rma: Rma }) {
  if (!rma.popFile) return <span className="nowrap"><ExclamationCircleFilled style={{ color: 'var(--ant-color-warning)' }} /> No file</span>;
  if (!rma.popCheck) return <span className="muted nowrap">Not checked</span>;
  const v = VERDICT[rma.popCheck.verdict];
  return <span className="nowrap">{v.icon} {v.label} <span className="muted small">{pct(rma.popCheck.confidence)}</span></span>;
}

/** The proof of purchase with the Azure AI document check: verdict, confidence and findings (row 72). */
export function PopCheckView({ rma }: { rma: Rma }) {
  if (!rma.popFile) {
    return <Alert type="warning" showIcon title="No proof of purchase attached"
      description="Ask for an invoice or receipt with a public note, or decide without it (goodwill or a cost estimate)." />;
  }
  const c = rma.popCheck;
  return (
    <Flex vertical gap={10}>
      <Flex gap={8} align="center" wrap>
        <PaperClipOutlined /> <b className="ellipsis" style={{ maxWidth: 360 }}>{rma.popFile}</b>
        <span className="muted small">uploaded with the request</span>
      </Flex>
      {c ? (
        <>
          <Flex gap={20} align="center" wrap>
            <span style={{ fontSize: 15, fontWeight: 600 }} className="nowrap">{VERDICT[c.verdict].icon} {VERDICT[c.verdict].label}</span>
            <Flex gap={8} align="center">
              <span className="muted small nowrap">Confidence</span>
              <Progress percent={Math.round(c.confidence * 100)} size="small" style={{ width: 150, margin: 0 }}
                status={c.verdict === 'valid' ? 'success' : c.verdict === 'unreadable' ? 'exception' : 'normal'} />
            </Flex>
          </Flex>
          <ul className="reason-list">
            {c.findings.map((f) => (
              <li key={f}>
                {c.verdict === 'valid' ? <CheckOutlined style={{ color: 'var(--ant-color-success)' }} /> : <WarningOutlined />}
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <span className="muted small"><SafetyCertificateOutlined /> Checked by Azure AI document intelligence in inMusic's own Azure environment, {fmtDateTime(c.checkedAt)}</span>
        </>
      ) : <span className="muted">Not checked by the AI: the file arrived before the check was switched on.</span>}
    </Flex>
  );
}

/** Other RMAs for the same serial: RMA number, work order, status and fault category, each one click away (row 44). */
export function UnitHistory({ serial, excludeId }: { serial: string; excludeId?: string }) {
  const { rmas } = useStore();
  const nav = useNavigate();
  const d = decodeSerial(serial);
  if (!d?.valid) {
    return (
      <p className="muted" style={{ margin: 0 }}>
        {d?.tba ? 'The serial is still TBA, so the unit\'s history cannot be looked up yet.' : 'The serial is not in the inMusic format, so the unit\'s history cannot be looked up. Correct the serial first.'}
      </p>
    );
  }
  const rows = rmas().filter((x) => x.id !== excludeId && normSerial(x.serial) === normSerial(serial))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!rows.length) return <EmptyState text="No other RMAs for this serial: this is the unit's first return." />;
  return (
    <PhoneTable<Rma> keep={['ref', 'status', 'fault']}
      rowKey="id" size="small" pagination={false} dataSource={rows} scroll={{ x: 'max-content' }}
      rowClassName={() => 'is-clickable'} onRow={(r) => ({ onClick: () => nav(`/rmas/${r.id}`) })}
      columns={[
        { title: 'RMA', key: 'ref', width: 160, render: (_, r) => <span className="rma-ref">{refOf(r)}</span> },
        { title: 'Raised', key: 'raised', width: 120, render: (_, r) => <span className="nowrap small">{fmtDate(r.createdAt)}</span> },
        { title: 'Work order', dataIndex: 'workOrder', width: 110 },
        { title: 'Status', key: 'status', width: 230, render: (_, r) => <RmaStatus status={r.status} /> },
        { title: 'Fault category', key: 'fault', width: 200, render: (_, r) => <span className="small">{faultOf(r)}</span> },
      ]}
    />
  );
}

// ------------------------------------------------------------------ helpers for this page

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

/** Add photos or videos to the RMA (row 45). Files are simulated: only their names are kept. */
function AddMedia({ rma }: { rma: Rma }) {
  const { addMedia } = useStore();
  const undo = useUndo();
  return (
    <Upload multiple accept="image/*,video/*" showUploadList={false}
      beforeUpload={(file, list) => {
        if (file.uid === list[0]?.uid) {
          const names = list.map((f) => f.name);
          undo(`${plural(names.length, 'photo or video', 'photos or videos')} added to ${refOf(rma)}`, () => addMedia(rma.id, names));
        }
        return false;
      }}>
      <Button icon={<UploadOutlined />}>Add photos or videos</Button>
    </Upload>
  );
}

/** Row 43: correct serial, product (the brand follows), service centre and work order. Every change is listed and logged. */
function AmendDrawer({ rma, open, onClose }: { rma: Rma; open: boolean; onClose: () => void }) {
  const { products, db, productById, centreById, amendRma } = useStore();
  const undo = useUndo();
  const screens = Grid.useBreakpoint();
  const [serial, setSerial] = useState(rma.serial === 'TBA' ? 'TBA' : prettySerial(rma.serial));
  const [productId, setProductId] = useState(rma.productId);
  const [centreId, setCentreId] = useState(rma.serviceCentreId);
  const [workOrder, setWorkOrder] = useState<WorkOrder>(rma.workOrder);
  const proforma = !!rma.proformaId;
  const d = decodeSerial(serial);
  const serialError = !serial.trim() ? 'Enter the serial from the unit label, or TBA if it is not known yet.'
    : d?.valid || d?.tba ? null : 'Not in the inMusic serial format. Use the characters on the unit label, for example (21)B5 2509 2670 00066, or TBA.';
  const product = productById(productId);
  const match = d?.valid && product && d.pid !== product.pid ? products().find((p) => p.pid === d.pid) : null;
  const woError = proforma && workOrder === 'Credit' ? 'Credit is not available for PROFORMA contacts. Choose Replace or Repair.' : null;
  const suggested = centreForCountry(rma.country);

  const changes: string[] = [];
  const patch: Partial<Rma> = {};
  if (normSerial(serial) !== normSerial(rma.serial)) {
    changes.push(`Serial ${prettySerial(rma.serial)} -> ${prettySerial(normSerial(serial))}`);
    patch.serial = normSerial(serial);
  }
  if (product && productId !== rma.productId) {
    changes.push(`Product ${rma.productName} -> ${product.name}`);
    if (product.brand !== rma.brand) changes.push(`Brand ${rma.brand} -> ${product.brand}`);
    Object.assign(patch, { productId: product.id, productName: product.name, brand: product.brand });
  }
  if (centreId !== rma.serviceCentreId) {
    changes.push(`Service centre ${centreById(rma.serviceCentreId)?.code || rma.serviceCentreId} -> ${centreById(centreId)?.code || centreId}`);
    patch.serviceCentreId = centreId;
  }
  if (workOrder !== rma.workOrder) {
    changes.push(`Work order ${rma.workOrder} -> ${workOrder}`);
    patch.workOrder = workOrder;
  }
  const blocked = serialError || woError;
  const why = blocked || (!changes.length ? 'Change a field first' : '');

  const save = () => {
    undo(`${refOf(rma)} amended: ${changes.join('; ')}`, () => amendRma(rma.id, patch, changes));
    onClose();
  };

  return (
    <Drawer open={open} onClose={onClose} title={`Amend ${refOf(rma)}`} size={screens.sm === false ? '100%' : 520}
      footer={
        <Flex justify="flex-end" gap={8}>
          <Button onClick={onClose}>Cancel</Button>
          <Tooltip title={why || undefined}>
            <Button type="primary" icon={<EditOutlined />} disabled={!!why} onClick={save}>
              {changes.length ? `Save ${plural(changes.length, 'change')}` : 'Save changes'}
            </Button>
          </Tooltip>
        </Flex>
      }>
      <Flex vertical gap={18}>
        <div>
          <FieldLabel required hint="Hover a serial anywhere in the portal to see its manufacture date.">Serial number</FieldLabel>
          <Input value={serial} onChange={(e) => setSerial(e.target.value)} status={serialError ? 'error' : undefined} className="mono" />
          <FieldError show={!!serialError} text={serialError} />
          {d?.valid ? <div className="muted small" style={{ marginTop: 4 }}>{d.label} - product ID {d.pid}</div> : null}
          {match ? (
            <div className="small" style={{ marginTop: 4 }}>
              <WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> This serial belongs to {match.name}.{' '}
              <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => setProductId(match.id)}>Use {match.name}</Button>
            </div>
          ) : null}
        </div>
        <div>
          <FieldLabel hint="The brand follows the product." required>Product</FieldLabel>
          <Select showSearch={{ optionFilterProp: 'label' }} value={productId} onChange={setProductId} style={{ width: '100%' }}
            options={products().map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
          <div className="muted small" style={{ marginTop: 4 }}>Brand: {product?.brand || '-'}</div>
        </div>
        <div>
          <FieldLabel hint="Where the unit is repaired." required>Service centre</FieldLabel>
          <Select value={centreId} onChange={setCentreId} style={{ width: '100%' }}
            options={db.centres.map((c) => ({ value: c.id, label: `${c.code} - ${c.name}` }))} />
          <div className="muted small" style={{ marginTop: 4 }}>
            Suggested for returns from {rma.country}: {centreById(suggested)?.code || suggested}
            {centreId !== suggested ? <> <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => setCentreId(suggested)}>Use it</Button></> : null}
          </div>
        </div>
        <div>
          <FieldLabel hint="Repair, replace, credit or estimate." required>Work order requested</FieldLabel>
          <Select<WorkOrder> value={workOrder} onChange={setWorkOrder} style={{ width: '100%' }} status={woError ? 'error' : undefined}
            options={WORK_ORDERS.map((w) => ({ value: w, label: w, disabled: proforma && w === 'Credit', title: proforma && w === 'Credit' ? 'Not available for PROFORMA contacts' : undefined }))} />
          <FieldError show={!!woError} text={woError} />
        </div>
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Changes to save</div>
          {changes.length ? (
            <ul className="reason-list">{changes.map((c) => <li key={c}><EditOutlined style={{ color: 'var(--ant-color-primary)' }} /><span>{c}</span></li>)}</ul>
          ) : <span className="muted small">No changes yet.</span>}
          <p className="muted small" style={{ margin: '10px 0 0' }}>
            Saved changes are logged in Activity{rma.ticketNo ? ` and update the fields on Freshdesk ticket #${rma.ticketNo}` : ''}.
          </p>
        </div>
      </Flex>
    </Drawer>
  );
}

// ------------------------------------------------------------------ staff view

function StaffView({ rma }: { rma: Rma }) {
  const { me, db, productById, centreById, userById, orgById, setStatus, processHandoff, reviewDiscrepancy } = useStore();
  const { inScope } = useUi();
  const { modal, message } = App.useApp();
  const undo = useUndo();
  const nav = useNavigate();
  const [tab, setTab] = useState('details');
  const [doc, setDoc] = useState<'rma' | 'label' | null>(null);
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendKey, setAmendKey] = useState(0);
  const readOnly = me?.role === 'deptadmin';
  const canQueue = me?.role === 'cx' || me?.role === 'superadmin';
  const product = productById(rma.productId);
  const centre = centreById(rma.serviceCentreId);
  const org = orgById(rma.orgId);
  const store = org?.stores.find((s) => s.id === rma.storeId);
  const territory = territoryOf(rma.country);
  const dnr = !!product?.dnr[territory];
  const w = warrantyFor({ country: rma.country, purchaseDate: rma.purchaseDate, serial: rma.serial });
  const ref = refOf(rma);
  const issued = !!rma.rmaNo && rma.kind === 'customer' && !!rma.approvedAt;
  const validSerial = !!decodeSerial(rma.serial)?.valid;
  const history = validSerial ? db.rmas.filter((x) => normSerial(x.serial) === normSerial(rma.serial)) : [rma];
  const others = history.filter((x) => x.id !== rma.id);
  const est = rma.service.estimate;

  const statusBlock = rma.status === 'PENDING' ? 'Approve or decline it in the approval queue first'
    : rma.status === 'DECLINED' ? 'A declined request does not change status' : '';
  const changeStatus = (s: StatusKey) => {
    modal.confirm({
      title: `Change ${ref} to "${STATUS[s].label}"?`,
      content: rma.ticketNo
        ? `A public note goes to the customer through Freshdesk ticket #${rma.ticketNo}, which emails them the new status.`
        : 'A public note goes to the customer through Freshdesk.',
      okText: 'Change status',
      onOk: () => {
        setStatus(rma.id, s);
        message.success(`${ref} is now ${STATUS[s].label} - the customer is notified`);
      },
    });
  };

  const alerts: ReactNode[] = [];
  if (product?.recall) {
    alerts.push(
      <Alert key="recall" type="error" showIcon icon={<AlertOutlined />} title={`Recall notice: ${product.recall.title}`}
        description={<span>{product.recall.text} <span className="muted">Active since {fmtDate(product.recall.since)}. Shown to inMusic staff only.</span></span>} />,
    );
  }
  if (rma.status === 'PENDING') {
    alerts.push(
      <Alert key="pending" type="warning" showIcon title="Waiting for a decision in the approval queue"
        description={rma.autoDecision?.reasons.length ? `Why: ${rma.autoDecision.reasons.join('; ')}.` : 'The automatic checks sent it to an agent.'}
        action={canQueue ? <Button type="primary" onClick={() => nav(`/queue?id=${rma.id}`)}>Review in the queue</Button> : undefined} />,
    );
  }
  if (rma.handoff && !rma.handoff.processed) {
    const h = rma.handoff;
    alerts.push(
      <Alert key="handoff" type="warning" showIcon title={`${h.type} to process in the ERP`}
        description={`${h.by} found the repair not possible on ${fmtDate(h.at)}: ${h.reason}. Create the ${h.type.toLowerCase()} order in the ERP, then mark it processed here.`}
        action={!readOnly ? <Button onClick={() => undo(`${h.type} for ${ref} marked processed in the ERP`, () => processHandoff(rma.id))}>Mark processed in the ERP</Button> : undefined} />,
    );
  }
  if (rma.received?.discrepancies.length && !rma.received.reviewed) {
    alerts.push(
      <Alert key="diff" type="warning" showIcon title="Goods-in found differences"
        description={<ul className="reason-list" style={{ marginTop: 4 }}>{rma.received.discrepancies.map((x) => <li key={x}><WarningOutlined /><span>{x}</span></li>)}</ul>}
        action={!readOnly ? <Button onClick={() => undo(`Goods-in difference on ${ref} marked reviewed`, () => reviewDiscrepancy(rma.id))}>Mark reviewed</Button> : undefined} />,
    );
  }
  if (dnr) {
    alerts.push(
      <Alert key="dnr" type="warning" showIcon title={`Do Not Repair in ${territory}`}
        description={`${rma.productName} is not repaired in ${territory}. Offer a replacement or credit: change the work order with Amend.`} />,
    );
  }
  if (rma.status === 'DECLINED' && rma.declineReason) {
    alerts.push(<Alert key="declined" type="info" showIcon title="Declined" description={rma.declineReason} />);
  }

  const estimateRow: [ReactNode, ReactNode][] = seesCosts(me) && est
    ? [['Estimate sent', `${money(est.parts + est.labour + est.shipping, est.currency)} (parts ${money(est.parts, est.currency)}, labour ${money(est.labour, est.currency)}, shipping ${money(est.shipping, est.currency)})`]]
    : [];
  const h = rma.handoff;
  const outcome = h ? `${h.type}: ${h.reason}${h.processed ? ` - processed${h.processedBy ? ` by ${h.processedBy}` : ''}${h.sapOrder ? `, SAP order ${h.sapOrder}` : ''}` : ' - waiting to be processed'}` : null;

  const details = (
    <Flex vertical gap={24}>
      <Group title="Request">
        <Kv rows={[
          ['Request number', rma.reqNo],
          ['RMA number', rma.rmaNo || 'Issued on approval'],
          ['Raised', `${fmtDateTime(rma.createdAt)} by ${rma.raisedBy}, via the ${VIA[rma.raisedVia]}`],
          ['Freshdesk ticket', rma.ticketNo ? `#${rma.ticketNo}` : 'None (internal job)'],
          ['Customer reference', rma.customerRef],
          ['Work order requested', rma.workOrder],
          ['Fault description', rma.faultDescription],
          ['Condition', rma.conditionComment ? `${rma.condition} - ${rma.conditionComment}` : rma.condition],
          ['Accessories sent', rma.accessories.join(', ') || 'None listed'],
          ['Notes from the requester', rma.notes],
          ['Decision', rma.approvedAt ? `Approved ${fmtDateTime(rma.approvedAt)} by ${rma.approvedBy}` : rma.declineReason ? `Declined: ${rma.declineReason}` : 'Not decided yet'],
        ]} />
      </Group>
      <Group title="Product and warranty">
        <Kv rows={[
          ['Product', <ProductCell key="product" product={product} />],
          ['Serial number', <SerialText key="serial" serial={rma.serial} />],
          ['Sold as', rma.soldAs],
          ['Purchase date', fmtDate(rma.purchaseDate)],
          ['Warranty', WARRANTY_LABEL[rma.warranty]],
          ['Warranty check', w.ageMonths === null ? 'No purchase date and no readable serial' : `${w.ageMonths} months old by the ${w.basis}; ${w.months}-month warranty in ${rma.country}`],
          ['Do Not Repair', dnr ? `Yes, in ${territory}` : `No - repairable in ${territory}`],
          ['Fault categories', faultOf(rma)],
          ...estimateRow,
        ]} />
      </Group>
      <Group title="Customer">
        <Kv rows={[
          ['Customer', rma.customerName],
          ['Organisation', rma.proformaId ? `PROFORMA contact ${rma.proformaId}` : rma.orgName],
          ['Store', store ? `${store.name}, ${store.zip}` : null],
          ['Email', rma.email],
          ['Phone', rma.phone],
          ['Country', rma.country],
          ['Address', rma.customerAddress],
          ['Return address', rma.returnAddress],
        ]} />
      </Group>
      <Group title="Logistics and dates">
        <Kv rows={[
          ['Service centre', centre ? `${centre.code} - ${centre.name}` : rma.serviceCentreId],
          ['Courier label', rma.courierLabel || (issued ? 'Not eligible: the sender arranges shipping' : 'Created on approval if eligible')],
          ['Tracking number', rma.trackingNo],
          ['Received', rma.dateReceived ? `${fmtDateTime(rma.dateReceived)} by ${rma.receivedBy}` : 'Not yet'],
          ['Location', rma.location],
          ['Technician', rma.techId ? `${userById(rma.techId)?.name || rma.techId}${rma.dateAssigned ? `, assigned ${fmtDate(rma.dateAssigned)}` : ''}` : 'Not assigned'],
          ['Repair time', rma.repairStartedAt ? `${fmtHours(rma.repairSeconds)} + clock running` : fmtHours(rma.repairSeconds)],
          ['Completed', fmtDate(rma.dateCompleted)],
          ['Outcome', outcome],
          ['Days in the system', <DaysHeat key="days" from={rma.dateReceived || rma.createdAt} closed={rma.status === 'COMPLETE' || rma.status === 'DECLINED'} />],
        ]} />
      </Group>
    </Flex>
  );

  const files = (
    <Flex vertical gap={24}>
      <Group title="Customer photos and videos">
        <Flex vertical gap={10} align="flex-start">
          <MediaStrip items={rma.media} />
          {!readOnly ? <AddMedia rma={rma} /> : null}
        </Flex>
      </Group>
      {rma.received ? (
        <Group title="Goods-in photos">
          <MediaStrip items={rma.received.photos} emptyText="Goods-in took no photos" />
        </Group>
      ) : null}
      <Group title="Engineer photos and videos">
        <MediaStrip items={rma.engineerMedia.map((m) => m.name)} emptyText="None from the technician yet" />
      </Group>
      {rma.kind === 'customer' ? (
        <Group title="Proof of purchase">
          <PopCheckView rma={rma} />
        </Group>
      ) : null}
    </Flex>
  );

  const sapRegion: SapRegion = SAP_REGION_OF[rma.country] || 'EU';
  const faultCounts: Record<string, number> = {};
  history.flatMap((x) => x.service.faultCategories).forEach((f) => { faultCounts[f] = (faultCounts[f] || 0) + 1; });
  const equipment = (
    <Flex vertical gap={24}>
      <p className="muted small" style={{ margin: 0 }}>
        Read only. The portal writes the service history, fault categories and repair dates to this SAP Business One card when an RMA closes.
      </p>
      <Group title="Equipment card">
        <Kv rows={[
          ['Equipment card', validSerial ? `EQ-${normSerial(rma.serial).slice(-9)}` : 'Created once the serial is known'],
          ['Serial number', <SerialText key="serial" serial={rma.serial} />],
          ['Item', product ? `${product.sapSkus[sapRegion] || product.sku} - ${product.name}` : rma.productName],
          ['Account', rma.orgName],
          ['Purchase date', fmtDate(rma.purchaseDate)],
          ['Last update from the portal', fmtDateTime(db.sapSync?.at || product?.sap.lastSync)],
        ]} />
      </Group>
      <Group title="Fault categories on this unit">
        {Object.keys(faultCounts).length ? (
          <ul className="reason-list">
            {Object.entries(faultCounts).sort((a, b) => b[1] - a[1]).map(([f, n]) => (
              <li key={f}><WarningOutlined /><span>{f} <span className="muted">- {plural(n, 'repair')}</span></span></li>
            ))}
          </ul>
        ) : <span className="muted small">No fault categories recorded yet.</span>}
      </Group>
      <Group title="Service history">
        <PhoneTable<Rma> keep={['ref', 'fault', 'done']} rowKey="id" size="small" pagination={false} scroll={{ x: 'max-content' }}
          dataSource={history.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
          columns={[
            { title: 'RMA', key: 'ref', width: 160, render: (_, r) => <span className="rma-ref">{refOf(r)}</span> },
            { title: 'Raised', key: 'raised', width: 120, render: (_, r) => <span className="nowrap small">{fmtDate(r.createdAt)}</span> },
            { title: 'Work order', dataIndex: 'workOrder', width: 110 },
            { title: 'Fault categories', key: 'fault', width: 220, render: (_, r) => <span className="small">{faultOf(r)}</span> },
            { title: 'Repaired', key: 'done', width: 120, render: (_, r) => <span className="nowrap small">{fmtDate(r.dateCompleted)}</span> },
          ]} />
      </Group>
    </Flex>
  );

  const tabs = [
    { key: 'details', label: 'Details', children: details },
    { key: 'notes', label: `Notes and messages (${rma.notesThread.length})`, children: <NotesPanel rma={rma} readOnly={readOnly} /> },
    { key: 'files', label: 'Photos and files', children: files },
    { key: 'history', label: `Unit history (${others.length})`, children: <UnitHistory serial={rma.serial} excludeId={rma.id} /> },
    { key: 'activity', label: 'Activity', children: <ActivityFeed rma={rma} /> },
    ...(inScope('Phase 2') && rma.kind === 'customer'
      ? [{ key: 'equipment', label: <span>Equipment card <PhasePill phase="Phase 2" /></span>, children: equipment }]
      : []),
  ];

  return (
    <div>
      <PageHeader
        back={{ label: 'RMA lookup', to: '/rmas' }}
        eyebrow={rma.kind === 'internal' ? 'Internal job' : rma.rmaNo ? `Request ${rma.reqNo}` : 'Request'}
        title={<Flex component="span" gap={12} align="center" wrap>{ref} <RmaStatus status={rma.status} /></Flex>}
        desc={<>{rma.productName} · {rma.orgName} · raised {fmtDate(rma.createdAt)}{readOnly ? ' · read only for your role' : ''}</>}
        extra={
          <>
            <FollowButton rma={rma} />
            {issued ? <Button icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>RMA document</Button> : null}
            {rma.courierLabel ? <Button icon={<TruckOutlined />} onClick={() => setDoc('label')}>Courier label</Button> : null}
            {!readOnly ? (
              <>
                <Tooltip title={rma.status === 'DECLINED' ? 'A declined request cannot be amended' : undefined}>
                  <Button icon={<EditOutlined />} disabled={rma.status === 'DECLINED'} onClick={() => { setAmendKey((k) => k + 1); setAmendOpen(true); }}>Amend</Button>
                </Tooltip>
                <Tooltip title={statusBlock || undefined}>
                  <span>
                    <Dropdown disabled={!!statusBlock} trigger={['click']}
                      menu={{
                        items: MANUAL.filter((s) => s !== rma.status).map((s) => ({ key: s, label: STATUS[s].label })),
                        onClick: ({ key }) => changeStatus(key as StatusKey),
                      }}>
                      <Button disabled={!!statusBlock}>Change status <DownOutlined /></Button>
                    </Dropdown>
                  </span>
                </Tooltip>
              </>
            ) : null}
          </>
        }
      />
      <Flex vertical gap={16}>
        {alerts.length ? <Flex vertical gap={8}>{alerts}</Flex> : null}
        {rma.kind === 'customer' ? <Card><RmaRail rma={rma} /></Card> : null}
        <Card>
          <Tabs activeKey={tab} onChange={setTab} items={tabs} />
        </Card>
      </Flex>
      {!readOnly ? <AmendDrawer key={amendKey} rma={rma} open={amendOpen} onClose={() => setAmendOpen(false)} /> : null}
      <RmaDocumentModal rma={rma} open={!!doc} kind={doc || 'rma'} onClose={() => setDoc(null)} />
    </div>
  );
}

// ------------------------------------------------------------------ partner view

function PartnerView({ rma }: { rma: Rma }) {
  const { me, productById, centreById, orgById, setStatus } = useStore();
  const { modal, message } = App.useApp();
  const [doc, setDoc] = useState<'rma' | 'label' | null>(null);
  const product = productById(rma.productId);
  const centre = centreById(rma.serviceCentreId);
  const org = orgById(rma.orgId);
  const store = org?.stores.find((s) => s.id === rma.storeId);
  const ref = refOf(rma);
  const issued = !!rma.rmaNo && !!rma.approvedAt;
  const est = rma.service.estimate;
  const cur = est?.currency || 'USD';
  const total = est ? est.parts + est.labour + est.shipping : 0;

  const accept = () => modal.confirm({
    title: `Accept the estimate of ${money(total, cur)} for ${ref}?`,
    content: `The repair starts and ${money(total, cur)} is invoiced to ${rma.orgName}.`,
    okText: `Accept ${money(total, cur)}`,
    onOk: () => {
      setStatus(rma.id, 'WITH_TECH', `estimate of ${money(total, cur)} accepted by ${me?.name || 'the partner'}`);
      message.success(`Estimate for ${ref} accepted - the repair starts`);
    },
  });
  const decline = () => modal.confirm({
    title: `Decline the estimate for ${ref}?`,
    content: 'The unit is not repaired. The CX team contacts you about sending it back.',
    okText: 'Decline estimate', okButtonProps: { danger: true },
    onOk: () => {
      setStatus(rma.id, 'AWAIT_CUST', `estimate declined by ${me?.name || 'the partner'}`);
      message.success(`Estimate for ${ref} declined - the CX team will contact you`);
    },
  });

  let next: ReactNode = null;
  switch (rma.status) {
    case 'PENDING':
      next = <Alert type="info" showIcon title="We are checking your request" description="The CX team reviews it. You get an email with the RMA document as soon as it is approved." />;
      break;
    case 'APPROVED':
      next = (
        <Alert type="info" showIcon title="Next step: send the unit"
          description={`Print the RMA document and put it in the box${rma.courierLabel ? ', then stick the courier label on the outside: the courier collects it' : ''}. Ship to ${centre ? `${centre.name}, ${centre.address}` : 'the service centre on the document'}.`}
          action={
            <Flex vertical gap={8}>
              <Button type="primary" icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>Print RMA document</Button>
              {rma.courierLabel ? <Button icon={<TruckOutlined />} onClick={() => setDoc('label')}>Courier label</Button> : null}
            </Flex>
          } />
      );
      break;
    case 'ESTIMATE':
      next = (
        <Alert type="warning" showIcon title={est ? `Repair estimate: ${money(total, cur)}` : 'Repair estimate sent'}
          description={`${est ? `Parts ${money(est.parts, cur)}, labour ${money(est.labour, cur)}, shipping ${money(est.shipping, cur)}. ` : ''}Accept to start the repair, or decline and the unit is not repaired.`}
          action={
            <Flex gap={8} wrap>
              <Button type="primary" onClick={accept}>Accept estimate</Button>
              <Button onClick={decline}>Decline</Button>
            </Flex>
          } />
      );
      break;
    case 'ISO_INFO':
      next = <Alert type="warning" showIcon title="The service team needs information from you" description="Read the latest message below and reply with Contact Support." />;
      break;
    case 'ISO_SPARES':
      next = <Alert type="info" showIcon title="Waiting for parts" description="The repair continues as soon as the parts arrive. You get an email when it does." />;
      break;
    case 'RECEIVED':
    case 'WITH_TECH':
      next = <Alert type="info" showIcon title="We have the unit" description="A technician checks and repairs it. You get an email at each step." />;
      break;
    case 'AWAIT_CUST':
      next = <Alert type="info" showIcon title="Waiting for you" description="The CX team needs a decision from you. Use Contact Support below if anything is unclear." />;
      break;
    case 'COMPLETE':
      next = <Alert type="success" showIcon title="Complete" description={rma.handoff ? `The unit could not be repaired, so a ${rma.handoff.type.toLowerCase()} was arranged.` : 'The repair is done and the unit is on its way back to you.'} />;
      break;
    case 'DECLINED':
      next = <Alert type="error" showIcon title="Declined" description={rma.declineReason || 'Contact Support for the reason.'} />;
      break;
  }

  return (
    <div>
      <PageHeader
        back={{ label: 'My RMAs', to: '/rmas' }}
        eyebrow={rma.rmaNo ? `Request ${rma.reqNo}` : 'Request'}
        title={<Flex component="span" gap={12} align="center" wrap>{ref} <RmaStatus status={rma.status} b2b /></Flex>}
        desc={<>{rma.productName}{rma.customerRef ? ` · your ref ${rma.customerRef}` : ''} · raised {fmtDate(rma.createdAt)}</>}
        extra={
          <>
            <FollowButton rma={rma} />
            {issued && rma.status !== 'APPROVED' ? <Button icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>RMA document</Button> : null}
          </>
        }
      />
      <Flex vertical gap={16}>
        <Card><RmaRail rma={rma} /></Card>
        {next}
        <Card title="Your request">
          <Kv rows={[
            ['Product', <ProductCell key="product" product={product} />],
            ['Serial number', <SerialText key="serial" serial={rma.serial} hover={false} />],
            ['Your reference', rma.customerRef],
            ['Customer', rma.customerName],
            ['Store', store?.name],
            ['Purchase date', fmtDate(rma.purchaseDate)],
            ['Fault', rma.faultDescription],
            ['Condition', rma.conditionComment ? `${rma.condition} - ${rma.conditionComment}` : rma.condition],
            ['Accessories sent', rma.accessories.join(', ') || 'None listed'],
            ['Work order', rma.workOrder],
            ['Ship to', centre ? `${centre.name}, ${centre.address}` : null],
            ['Tracking number', rma.trackingNo],
            ['Raised by', `${rma.raisedBy}, ${fmtDateTime(rma.createdAt)}`],
          ]} />
        </Card>
        <Card title="Contact Support">
          <NotesPanel rma={rma} />
        </Card>
        <Card title="Photos and videos" extra={<AddMedia rma={rma} />}>
          <MediaStrip items={rma.media} emptyText="No photos or videos yet. Photos of the fault or damage help the service team." />
        </Card>
        <Card title="Activity">
          <ActivityFeed rma={rma} partner />
        </Card>
      </Flex>
      <RmaDocumentModal rma={rma} open={!!doc} kind={doc || 'rma'} onClose={() => setDoc(null)} />
    </div>
  );
}

// ------------------------------------------------------------------ page

export default function RmaDetail() {
  const { id } = useParams();
  const { me, rmas } = useStore();
  const nav = useNavigate();
  const partner = me?.role === 'retailer';
  const rma = rmas().find((r) => r.id === id);
  if (!rma) {
    return (
      <Result status="404" title="RMA not found"
        subTitle={partner ? 'There is no RMA with this link in your organisation.' : 'There is no RMA with this link. It may have gone when the demo data was reset.'}
        extra={<Button type="primary" onClick={() => nav('/rmas')}>{partner ? 'Back to My RMAs' : 'Back to RMA lookup'}</Button>} />
    );
  }
  return partner ? <PartnerView key={rma.id} rma={rma} /> : <StaffView key={rma.id} rma={rma} />;
}
