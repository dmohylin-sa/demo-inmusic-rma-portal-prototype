import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Card, Row, Col, Button, Flex, Tabs, Dropdown, Modal, Form, Input, Select, Alert, Table, Popover, Tag, Result,
  App as AntdApp, Empty,
} from 'antd';
import {
  FilePdfOutlined, TagOutlined, EditOutlined, SwapOutlined, AuditOutlined, ArrowLeftOutlined, DownOutlined,
  WarningOutlined, LockOutlined, ClockCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useUndo } from '../../components/useUndo.jsx';
import { PageHeader, StatusTag, SerialText, Kv, MediaStrip, HeatDays, ProductThumb, repairSecondsNow, useNow, KvColumns } from '../../components/common.jsx';
import { RmaDocumentModal, ActivityFeed, NotesPanel, RmaRail, FollowButton } from '../../components/rma.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { S, STATUS, WORK_ORDERS, WARRANTY } from '../../data/constants.js';
import { fmtDate, fmtDateTime, fmtDuration, money } from '../../lib/format.js';
import { decodeSerial } from '../../lib/serial.js';
import { G } from '../../theme.js';

// One section of the RMA record. Sections stack at full width (useDesign gap apart); the fields
// inside a section may use two columns (KvColumns).
function Group({ title, children, extra }) {
  return (
    <Card size="small" title={title} extra={extra}>
      {children}
    </Card>
  );
}

function EditModal({ rma, open, onClose }) {
  const { state, productById, updateRma } = useStore();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm();
  const isProforma = !!rma.proformaId;
  const productId = Form.useWatch('productId', form);
  const serial = Form.useWatch('serial', form);
  const decoded = decodeSerial(serial);

  const save = async () => {
    const v = await form.validateFields();
    const p = productById(v.productId);
    const patch = {};
    const changes = [];
    const cmp = (key, label, value, show = (x) => x) => {
      if ((rma[key] || '') !== (value || '')) { patch[key] = value; changes.push(`${label}: ${show(rma[key]) || '-'} -> ${show(value) || '-'}`); }
    };
    cmp('serial', 'Serial', v.serial);
    if (v.productId !== rma.productId) {
      patch.productId = v.productId; patch.productName = p?.name; patch.brand = p?.brand;
      changes.push(`Product: ${rma.productName} -> ${p?.name}`);
    }
    cmp('serviceCentreId', 'Service centre', v.serviceCentreId, (id) => state.centres.find((c) => c.id === id)?.name);
    cmp('workOrder', 'Work order', v.workOrder);
    cmp('warranty', 'Warranty', v.warranty);
    cmp('customerRef', 'Customer ref', v.customerRef);
    cmp('returnAddress', 'Return address', v.returnAddress);
    if (!changes.length) { onClose(); return; }
    updateRma(rma.id, patch, {
      text: `Amended by agent - ${changes.join('; ')}`,
      freshdesk: 'ticket properties updated after agent amendment',
    });
    message.success(`Saved ${changes.length} change(s) - logged on the RMA and synced to Freshdesk`);
    onClose();
  };

  return (
    <Modal open={open} onCancel={onClose} onOk={save} okText="Save changes" width={720} title={`Amend ${rma.rmaNo || rma.reqNo}`} destroyOnHidden>
      <p style={{ color: G.ink2, marginTop: 0 }}>Correct retailer errors and route the unit to the right service centre. Every change is written to the activity log.</p>
      <Form form={form} layout="vertical" preserve={false}
        initialValues={{
          serial: rma.serial, productId: rma.productId, serviceCentreId: rma.serviceCentreId, workOrder: rma.workOrder,
          warranty: rma.warranty, customerRef: rma.customerRef, returnAddress: rma.returnAddress,
        }}>
        <Row gutter={12}>
          <Col xs={24} md={12}>
            <Form.Item name="serial" label="Product serial number" extra={decoded?.valid ? decoded.label : decoded?.tba ? 'TBA' : 'Not in the inMusic format'}>
              <Input className="mono" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="productId" label="Product" extra={`Brand: ${productById(productId)?.brand || '-'} (auto)`}>
              <Select showSearch optionFilterProp="label" options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="serviceCentreId" label="Assigned service centre / return location">
              <Select options={state.centres.map((c) => ({ value: c.id, label: `${c.name} (${c.type})` }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="workOrder" label="Work order">
              <Select options={WORK_ORDERS.filter((w) => !(isProforma && w === 'Credit')).map((w) => ({ value: w, label: w }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="warranty" label="Warranty status">
              <Select options={WARRANTY.map((w) => ({ value: w, label: w }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="customerRef" label="Customer ref"><Input /></Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="returnAddress" label="Return address (same country)"><Input.TextArea rows={2} /></Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}

function UnitHistory({ rma }) {
  const { state, userById } = useStore();
  const nav = useNavigate();
  const d = decodeSerial(rma.serial);
  if (!d || !d.valid) return <Empty description="Serial is TBA or not in the inMusic format - no unit history lookup possible." />;
  const rows = state.rmas.filter((r) => r.serial === rma.serial).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return (
    <div>
      <Alert type={rows.length > 1 ? 'warning' : 'info'} showIcon style={{ marginBottom: 12 }}
        title={rows.length > 1 ? `This unit has ${rows.length} RMAs - check for a recurring fault.` : 'First RMA for this unit.'}
        description={<span>Serial <SerialText serial={rma.serial} /> · {d.label}</span>} />
      <Table
        className="clickable-rows"
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={rows}
        scroll={{ x: 640 }}
        onRow={(r) => ({ onClick: () => r.id !== rma.id && nav(`/rmas/${r.id}`) })}
        columns={[
          {
            title: 'RMA', key: 'r',
            render: (_, r) => (
              <Popover title={r.rmaNo || r.reqNo} content={
                <div style={{ maxWidth: 300 }} className="small">
                  <div><b>Dealer / customer:</b> {r.accountName} - {r.customerName}</div>
                  <div><b>Status:</b> {STATUS[r.status]?.label}</div>
                  <div><b>Fault category:</b> {(r.service?.faultCategories || []).join(', ') || '-'}</div>
                  <div><b>Fault:</b> {r.faultDescription}</div>
                  <div><b>Technician:</b> {userById(r.techId)?.name || '-'}</div>
                </div>
              }>
                <b style={{ color: G.accentPressed }}>{r.rmaNo || r.reqNo}</b>{r.id === rma.id ? <Tag style={{ marginLeft: 6, border: 'none', background: 'var(--ant-color-primary-bg)', color: G.accentPressed }}>this RMA</Tag> : null}
              </Popover>
            ),
          },
          { title: 'Work order', dataIndex: 'workOrder', key: 'w' },
          { title: 'Status', key: 's', render: (_, r) => <StatusTag status={r.status} /> },
          { title: 'Fault category', key: 'f', render: (_, r) => (r.service?.faultCategories || []).join(', ') || '-' },
          { title: 'Raised', key: 'd', render: (_, r) => fmtDate(r.createdAt) },
        ]}
      />
    </div>
  );
}

export default function AgentRmaView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { me, rmaById, productById, accountById, centreById, userById, setStatus, updateRma, processHandoff, approveRma } = useStore();
  const { message, modal } = AntdApp.useApp();
  const undo = useUndo();
  const { gap } = useDesign();
  const [doc, setDoc] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const now = useNow();
  const rma = rmaById(id);
  const readOnly = me.role === 'manager';

  const product = rma ? productById(rma.productId) : null;
  const account = rma ? accountById(rma.accountId) : null;
  const centre = rma ? centreById(rma.serviceCentreId) : null;

  const statusItems = useMemo(() => Object.entries(STATUS).map(([k, v]) => ({ key: k, label: v.label, disabled: rma?.status === k })), [rma?.status]);

  if (!rma) {
    return <Result status="404" title="RMA not found" extra={<Button onClick={() => nav('/rmas')}>Back to RMA lookup</Button>} />;
  }

  const overrideStatus = (key) => {
    modal.confirm({
      title: `Change status to "${STATUS[key].label}"?`,
      content: 'Manual status changes post a public note to the Freshdesk ticket, which notifies the customer.',
      okText: 'Change status',
      onOk: () => {
        if (key === S.APPROVED && !rma.rmaNo) {
          approveRma(rma.id);
        } else if (key === S.COMPLETE) {
          updateRma(rma.id, { status: S.COMPLETE, dateCompleted: rma.dateCompleted || new Date().toISOString(), repairStartedAt: null }, { type: 'status', visibility: 'public', text: 'Status overridden to Complete by staff', freshdesk: 'public note - status Complete' });
        } else if (key === S.DECLINED) {
          updateRma(rma.id, { status: S.DECLINED, declineReason: rma.declineReason || 'Other (see notes)' }, { type: 'status', visibility: 'public', text: 'Status overridden to Declined by staff', freshdesk: 'public note - status Declined' });
        } else {
          setStatus(rma.id, key, 'manual override by staff');
        }
        message.success(`${rma.rmaNo || rma.reqNo}: status set to ${STATUS[key].label} - customer notified`);
      },
    });
  };

  const rec = rma.received;
  const disc = rec?.discrepancies || [];
  const accReceived = rec?.accessories;
  const svc = rma.service || {};
  const est = svc.estimate;
  // Back orders logged by the technician (service.partsNeeded); seed units in Awaiting Spares fall back to the first unused BOM part.
  const backOrder = svc.partsNeeded?.length ? svc.partsNeeded : rma.status === S.ISO_SPARES ? (product?.parts || []).filter((p) => !(svc.partsUsed || []).some((u) => u.sku === p.sku)).slice(0, 1) : [];

  const details = (
    <Flex vertical gap={gap}>
      <Group title="Identity and routing">
        <KvColumns rows={[
          ['RMA number', rma.rmaNo || <span className="muted">Issued on approval ({rma.reqNo})</span>],
          ['Assigned service centre', <span key="c">{centre?.name} <Tag style={{ border: 'none', background: 'var(--ant-color-fill-tertiary)' }}>{centre?.type}</Tag></span>],
          ['SAP reference', rma.sapRef || '-'],
          ['Raised by', `${rma.raisedBy} (${rma.raisedVia})`],
          ['Approved by', rma.approvedBy || '-'],
          ['Date raised', fmtDateTime(rma.createdAt)],
          ['Date received', fmtDateTime(rma.dateReceived)],
          ['Date assigned', fmtDateTime(rma.dateAssigned)],
          ['Last updated', fmtDateTime(rma.lastUpdated)],
          ['Date completed', fmtDateTime(rma.dateCompleted)],
          ['Tracking / consignment', [rma.trackingNo, rma.consignmentNo].filter(Boolean).join(' · ') || '-'],
        ]} />
      </Group>
      <Group title="Product and warranty">
        <KvColumns rows={[
          ['Serial number', <SerialText key="s" serial={rma.serial} />],
          ['Product', <span key="p" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ProductThumb product={product} size={26} /><a onClick={() => nav(`/products/${rma.productId}`)}>{rma.productName}</a></span>],
          ['Brand', rma.brand],
          ['Purchase date', fmtDate(rma.purchaseDate)],
          ['Proof of purchase', rma.popFile ? <span key="pop"><FilePdfOutlined /> {rma.popFile}</span> : <span style={{ color: G.negPressed, fontWeight: 700 }}>Missing</span>],
          ['Warranty status', <Tag key="w" style={{ border: 'none', background: rma.warranty === 'Warranty' ? 'var(--ant-color-success-bg)' : 'var(--ant-color-warning-bg)', color: rma.warranty === 'Warranty' ? 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' : 'var(--ant-color-text-heading)' }}>{rma.warranty}</Tag>],
        ]} />
        {product?.recall?.active ? <div className="banner-recall" style={{ marginTop: 10 }}><WarningOutlined /> Active recall: {product.recall.reason}</div> : null}
      </Group>
      <Group title="The problem">
        <KvColumns rows={[
          ['Fault description', rma.faultDescription],
          ['Condition (customer)', `${rma.condition}${rma.conditionComment ? ` - ${rma.conditionComment}` : ''}`],
          ['Condition (goods-in)', rec ? <span key="cg" style={{ fontWeight: 700, color: rec.condition !== rma.condition ? G.negPressed : G.ink }}>{rec.condition}{rec.conditionComment ? ` - ${rec.conditionComment}` : ''}</span> : 'Not received yet'],
          ['Sold as', rma.soldAs],
          ['Accessories requested', (rma.accessories || []).join(', ') || '-'],
          ['Accessories received', accReceived ? (
            <span key="ar">
              {(rma.accessories || []).concat(accReceived.filter((a) => !(rma.accessories || []).includes(a))).map((a) => {
                const got = accReceived.includes(a);
                const listed = (rma.accessories || []).includes(a);
                const bad = !got || !listed;
                return <Tag key={a} style={{ border: 'none', marginBottom: 4, background: bad ? 'var(--ant-color-error-bg)' : 'var(--ant-color-success-bg)', color: bad ? 'var(--ant-color-error-text)' : 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))' }}>{got ? '' : 'Missing: '}{!listed ? 'Extra: ' : ''}{a}</Tag>;
              })}
            </span>
          ) : 'Not received yet'],
          ['Work order requested', rma.workOrder],
          ['Other notes', rma.notes || '-'],
        ]} />
        {disc.length ? (
          <Alert style={{ marginTop: 12 }} type="error" showIcon title="Goods-in found discrepancies"
            description={<ul style={{ margin: 0, paddingLeft: 18 }}>{disc.map((x) => <li key={x}>{x}</li>)}</ul>} />
        ) : null}
        <div style={{ marginTop: 12 }}>
          <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>User-submitted media</div>
          <MediaStrip items={rma.media} />
        </div>
      </Group>
      <Group title="Customer">
        <KvColumns rows={[
          ['Account name', <span key="a"><b>{rma.accountName}</b>{rma.proformaId ? <Tag style={{ marginLeft: 6, border: 'none', background: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))', color: G.ink }}>PROFORMA</Tag> : null}</span>],
          ['Account no.', account?.id || rma.proformaId || '-'],
          ['Store location / ref', rma.storeLocation],
          ['Customer ref', rma.customerRef || '-'],
          ['Customer name', rma.customerName],
          ['Billing address', account?.billing || rma.customerAddress],
          ['Return address', rma.returnAddress],
          ['Telephone', rma.phone],
          ['Email', rma.email],
          ['Freshdesk ticket', `#${rma.ticketNo}`],
        ]} />
      </Group>
    </Flex>
  );

  const service = (
    <Flex vertical gap={gap}>
      <Group title="Service information" extra={<span className="muted small">Populated by the service team</span>}>
        <KvColumns rows={[
          ['Assigned engineer', userById(rma.techId)?.name || '-'],
          ['Warehouse location', rma.location || '-'],
          ['Repair time', <span key="t"><ClockCircleOutlined /> {fmtDuration(repairSecondsNow(rma, now))}{rma.repairStartedAt ? <Tag style={{ marginLeft: 6, border: 'none', background: G.accent, color: G.onAccent }}>clock running</Tag> : null}</span>],
          ['Labour logged', svc.labourMins ? `${svc.labourMins} min` : '-'],
          ['Fault categories', (svc.faultCategories || []).join(', ') || '-'],
          ['Parts used', (svc.partsUsed || []).length ? (svc.partsUsed || []).map((p) => `${p.qty} x ${p.desc} (${p.sku})`).join('; ') : '-'],
          ['Parts on back order', backOrder.length ? backOrder.map((p) => `${p.desc} (${p.sku})`).join('; ') : '-'],
        ]} />
      </Group>
      <Group title="Estimate pricing">
        {est ? (
          <Kv rows={[
            ['Parts', money(est.parts, est.currency || 'USD')],
            ['Labour', money(est.labour, est.currency || 'USD')],
            ['Shipping', money(est.shipping, est.currency || 'USD')],
            ['Total', <b key="t">{money((est.parts || 0) + (est.labour || 0) + (est.shipping || 0), est.currency || 'USD')}</b>],
          ]} />
        ) : <span className="muted small">No estimate - only used for out-of-warranty cost estimates.</span>}
      </Group>
      <Group title="Notes from the service team">
        <Row gutter={[24, 12]}>
          <Col xs={24} xl={12}>
            <div className="small muted" style={{ fontWeight: 700 }}>External notes (customer can see)</div>
            <div>{svc.externalNotes || '-'}</div>
          </Col>
          <Col xs={24} xl={12}>
            <div className="small muted" style={{ fontWeight: 700 }}><LockOutlined /> Internal notes</div>
            <div>{svc.internalNotes || '-'}</div>
          </Col>
        </Row>
      </Group>
      <Group title="Engineer-submitted media">
        <MediaStrip items={rma.engineerMedia} />
      </Group>
      {rma.dateCompleted ? (
        <Group title="Copy of invoice">
          <span className="small">{rma.warranty === 'Warranty' ? 'Warranty repair - no charge to the customer.' : <span><FilePdfOutlined /> Invoice generated on close (chargeable repair)</span>}</span>
        </Group>
      ) : null}
    </Flex>
  );

  // Next-step alerts for this RMA, grouped in one block under the page header.
  const alerts = [
    rma.status === S.PENDING ? (
      <Alert key="pending" type="warning" showIcon title="This request is waiting for approval"
        description={(rma.autoDecision?.reasons || []).join('; ') || 'Manual review'}
        action={!readOnly ? <Button type="primary" icon={<AuditOutlined />} onClick={() => nav(`/queue?id=${rma.id}`)}>Review in queue</Button> : null} />
    ) : null,
    rma.status === S.DECLINED ? <Alert key="declined" type="error" showIcon title={`Declined: ${rma.declineReason}`} /> : null,
    rma.erpHandoff && !rma.erpHandoff.processed ? (
      <Alert key="erp" type="warning" showIcon
        title={`${rma.erpHandoff.type} hand-off - repair not possible`}
        description={`Process the ${rma.erpHandoff.type.toLowerCase()} in the ERP. This is a manual step in the MVP; SAP Business One automation (Automated Financial Processing) is Phase 2.`}
        action={!readOnly ? <Button type="primary" onClick={() => undo(`${rma.rmaNo}: ${rma.erpHandoff.type.toLowerCase()} marked as processed in the ERP`, () => processHandoff(rma.id))}>Mark processed in ERP</Button> : null} />
    ) : null,
    rma.erpHandoff?.processed ? (
      <Alert key="erp-done" type="success" showIcon title={`${rma.erpHandoff.type} processed in the ERP by ${rma.erpHandoff.processedBy || 'admin'} (ref ${rma.sapRef})`} />
    ) : null,
  ].filter(Boolean);

  return (
    <div>
      <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => nav(-1)} style={{ paddingLeft: 0, marginBottom: 6 }}>Back</Button>
      <PageHeader
        eyebrow={`${rma.accountName} · ${rma.productName}`}
        title={<span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>{rma.rmaNo || rma.reqNo} <StatusTag status={rma.status} /></span>}
        desc={`Agent view - every field from the scope's agent field list. ${readOnly ? 'Read-only for department admins.' : 'Amend data, re-assign the service centre or override the status.'}`}
        wbs={['correction', 'history', 'comms', 'docs', readOnly ? 'deptAdmin' : 'cxAccess']}
        extra={[
          <FollowButton key="follow" rma={rma} />,
          rma.rmaNo ? <Button key="pdf" icon={<FilePdfOutlined />} onClick={() => setDoc('rma')}>RMA PDF</Button> : null,
          rma.rmaNo ? <Button key="lbl" icon={<TagOutlined />} onClick={() => setDoc('label')}>Return label</Button> : null,
          !readOnly ? <Button key="edit" icon={<EditOutlined />} onClick={() => setEditOpen(true)}>Amend</Button> : null,
          !readOnly ? (
            <Dropdown key="st" trigger={['click']} menu={{ items: statusItems, onClick: ({ key }) => overrideStatus(key) }}>
              <Button type="primary" icon={<SwapOutlined />}>Status <DownOutlined /></Button>
            </Dropdown>
          ) : null,
        ].filter(Boolean)}
      />

      <Flex vertical gap={24}>
        {alerts.length ? <Flex vertical gap={12}>{alerts}</Flex> : null}

        <Card>
          <Flex vertical gap={12}>
            <RmaRail rma={rma} />
            <Flex align="center" gap={12} wrap>
              <span className="small muted" style={{ fontWeight: 700 }}>Days in the system</span>
              {rma.status === S.COMPLETE || rma.status === S.DECLINED ? <span className="small">Closed</span> : <HeatDays from={rma.dateReceived || rma.createdAt} />}
            </Flex>
          </Flex>
        </Card>

        <Tabs
          items={[
            { key: 'd', label: 'Details', children: details },
            { key: 's', label: 'Service', children: service },
            { key: 'n', label: `Notes & Freshdesk (${(rma.notesThread || []).length})`, children: <Card><NotesPanel rma={rma} mode="staff" readOnly={readOnly} /></Card> },
            { key: 'h', label: 'Unit history', children: <Card><UnitHistory rma={rma} /></Card> },
            { key: 'a', label: 'Activity', children: <Card><ActivityFeed rma={rma} audience="internal" /></Card> },
          ]}
        />
      </Flex>

      <RmaDocumentModal rma={rma} open={!!doc} kind={doc || 'rma'} onClose={() => setDoc(null)} />
      {editOpen ? <EditModal rma={rma} open={editOpen} onClose={() => setEditOpen(false)} /> : null}
    </div>
  );
}
