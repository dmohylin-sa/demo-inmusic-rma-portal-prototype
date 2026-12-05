import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Row, Col, Card, Tabs, Button, Dropdown, Modal, Input, InputNumber, Select, DatePicker, Radio, Space, Flex, Alert, Result,
  Table, Upload, Tag, Empty, App as AntdApp,
} from 'antd';
import {
  PlayCircleOutlined, PauseCircleOutlined, CheckCircleOutlined, SendOutlined, SwapOutlined, ClockCircleOutlined,
  DownOutlined, ArrowLeftOutlined, PlusOutlined, DeleteOutlined, CameraOutlined, SaveOutlined, WarningFilled,
  StopOutlined, ReadOutlined, UserAddOutlined, HourglassOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useUndo } from '../../components/useUndo.jsx';
import { S, WARRANTY, FAULT_CATEGORIES, STATUS } from '../../data/constants.js';
import { modelFaults } from '../../data/repairStats.js';
import {
  PageHeader, StatusTag, SerialText, MediaStrip, FileList, PhaseTag, useNow, repairSecondsNow, ProductThumb,
  KvColumns, WbsOnly } from '../../components/common.jsx';
import { ActivityFeed, NotesPanel, RmaRail } from '../../components/rma.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import { territoryOf } from '../../lib/rules.js';
import { decodeSerial } from '../../lib/serial.js';
import { dayjs, fmtDate, fmtDateTime, fmtDuration } from '../../lib/format.js';
import { G } from '../../theme.js';

const LABOUR_RATE = { USA: 60, Canada: 60, Europe: 58, Japan: 60 };
const CURRENCY = { USA: 'USD', Canada: 'USD', Europe: 'EUR', Japan: 'USD' };

// Technician job workspace (WBS: Technician diagnosis, Service Data Entry, Repair Outcome & Hand-off).
export default function TechWorkspace() {
  const { id } = useParams();
  const nav = useNavigate();
  const { message } = AntdApp.useApp();
  const undo = useUndo();
  const { gap } = useDesign();
  const {
    state, me, rmaById, productById, centreById, userById, startRepair, setStatus, saveService, sendEstimate,
    completeRepair, switchOutcome, updateRma, assignRma, update,
  } = useStore();
  const now = useNow();
  const r = rmaById(id);

  // ---- local editable copies
  const [ovSerial, setOvSerial] = useState('');
  const [ovProduct, setOvProduct] = useState(null);
  const [ovDop, setOvDop] = useState(null);
  const [ovWarranty, setOvWarranty] = useState(null);
  const [parts, setParts] = useState([]);
  const [partsNeeded, setPartsNeeded] = useState([]);
  const [labour, setLabour] = useState(0);
  const [faults, setFaults] = useState([]);
  const [extNotes, setExtNotes] = useState('');
  const [intNotes, setIntNotes] = useState('');
  const [pickSku, setPickSku] = useState(null);
  const [pickQty, setPickQty] = useState(1);
  const [modal, setModal] = useState(null); // 'estimate' | 'complete' | 'outcome' | { status, title }
  const [est, setEst] = useState({ parts: 0, labour: 0, shipping: 25, currency: 'USD' });
  const [outcome, setOutcome] = useState({ type: 'Replace', reason: '' });
  const [statusNote, setStatusNote] = useState('');

  const loadFrom = (x) => {
    setOvSerial(x.serial || '');
    setOvProduct(x.productId);
    setOvDop(x.purchaseDate ? dayjs(x.purchaseDate) : null);
    setOvWarranty(x.warranty);
    setParts(x.service?.partsUsed || []);
    setPartsNeeded(x.service?.partsNeeded || []);
    setLabour(x.service?.labourMins || 0);
    setFaults(x.service?.faultCategories || []);
    setExtNotes(x.service?.externalNotes || '');
    setIntNotes(x.service?.internalNotes || '');
  };
  // Reload the local form only when a different RMA is opened.
  useEffect(() => { if (r) loadFrom(r); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  const product = r ? productById(r.productId) : null;
  const history = useMemo(() => {
    if (!r || !r.serial || r.serial === 'TBA') return [];
    return state.rmas.filter((x) => x.serial === r.serial && x.id !== r.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [state.rmas, r]);

  if (!r) return <Card><Result status="404" title="Job not found" extra={<Button onClick={() => nav('/dashboard')}>Back to jobs</Button>} /></Card>;
  if (me.role === 'tech' && r.serviceCentreId !== me.centreId) {
    return (
      <Card>
        <Result status="403" title="Not routed to your service centre"
          subTitle={`${r.rmaNo || r.reqNo} is handled by ${centreById(r.serviceCentreId)?.name}. Technicians see only the jobs routed to their own centre (WBS: Internal & 3P Technician Control).`}
          extra={<Button type="primary" onClick={() => nav('/dashboard')}>Back to my jobs</Button>} />
      </Card>
    );
  }
  if (me.role === 'tech' && (r.status === S.PENDING || r.status === S.DECLINED)) {
    return <Card><Result status="info" title="This request has not been approved" subTitle="It is not a service job yet." extra={<Button onClick={() => nav('/dashboard')}>Back to my jobs</Button>} /></Card>;
  }

  const centre = centreById(r.serviceCentreId);
  const territory = territoryOf(r.country);
  const dnr = !!product?.dnr?.[territory];
  const secs = repairSecondsNow(r, now);
  const running = r.status === S.WITH_TECH && !!r.repairStartedAt;
  const closed = r.status === S.COMPLETE;
  const common = modelFaults(product, state.rmas, r.id);
  const notReceived = r.status === S.APPROVED;
  const assignedTo = userById(r.techId);
  const canPickUp = me.role === 'tech' && r.status === S.RECEIVED && !r.techId;
  const isProforma = !!r.proformaId;

  // ---- actions
  const saveOverrides = () => {
    const patch = {};
    const changes = [];
    if (ovSerial.trim() && ovSerial.trim() !== r.serial) { patch.serial = ovSerial.trim(); changes.push(`serial ${r.serial} -> ${patch.serial}`); }
    if (ovProduct && ovProduct !== r.productId) {
      const p = productById(ovProduct);
      Object.assign(patch, { productId: p.id, productName: p.name, brand: p.brand });
      changes.push(`product ${r.productName} -> ${p.name}`);
    }
    const newDop = ovDop ? ovDop.toISOString() : null;
    if ((newDop ? dayjs(newDop).format('YYYY-MM-DD') : null) !== (r.purchaseDate ? dayjs(r.purchaseDate).format('YYYY-MM-DD') : null)) {
      patch.purchaseDate = newDop;
      changes.push(`purchase date ${fmtDate(r.purchaseDate)} -> ${fmtDate(newDop)} (evidence in the box)`);
    }
    if (ovWarranty && ovWarranty !== r.warranty) { patch.warranty = ovWarranty; changes.push(`warranty ${r.warranty} -> ${ovWarranty}`); }
    if (!changes.length) { message.info('Nothing changed'); return; }
    updateRma(r.id, patch, { text: `Technician override: ${changes.join('; ')}` });
    message.success(`${r.rmaNo || r.reqNo}: overrides saved and logged on the RMA`);
  };

  // Appends on the latest state, so several files picked at once are all kept.
  const addMedia = (name) => update((d) => {
    const x = d.rmas.find((y) => y.id === r.id);
    if (!x) return;
    x.engineerMedia = [...(x.engineerMedia || []), name];
    x.activity.push({ at: new Date().toISOString(), who: me.name, type: 'edit', text: `Engineer media uploaded: ${name}`, visibility: 'internal' });
    x.lastUpdated = new Date().toISOString();
  });

  const addPart = (target) => {
    if (!pickSku) return;
    const p = product?.parts?.find((x) => x.sku === pickSku);
    const row = { sku: pickSku, desc: p?.desc || pickSku, qty: pickQty || 1 };
    if (target === 'needed') setPartsNeeded((l) => [...l.filter((x) => x.sku !== row.sku), row]);
    else setParts((l) => [...l.filter((x) => x.sku !== row.sku), row]);
    setPickSku(null); setPickQty(1);
  };

  const saveRecord = () => {
    saveService(r.id, { partsUsed: parts, partsNeeded, labourMins: labour || 0, faultCategories: faults, externalNotes: extNotes, internalNotes: intNotes },
      `Service record updated: ${parts.length} part(s) used, ${partsNeeded.length} on back order, ${labour || 0} min labour${faults.length ? `, ${faults.join(', ')}` : ''}`);
    message.success(`${r.rmaNo || r.reqNo}: service record saved`);
  };

  const openEstimate = () => {
    const partsPrice = parts.reduce((s, x) => s + (product?.parts?.find((p) => p.sku === x.sku)?.price || 0) * (x.qty || 1), 0);
    const mins = labour || Math.round(secs / 60) || 60;
    setEst({ parts: partsPrice, labour: Math.round((mins / 60) * (LABOUR_RATE[territory] || 60)), shipping: 25, currency: CURRENCY[territory] || 'USD' });
    setModal('estimate');
  };

  const doStatus = (status, title) => { setStatusNote(''); setModal({ status, title }); };

  const actionBar = () => {
    if (notReceived) return <Alert type="info" showIcon title="Awaiting delivery - goods-in has not scanned this unit in yet." />;
    if (closed) {
      return (
        <Alert type="success" showIcon
          title={r.erpHandoff ? `Closed as ${r.erpHandoff.type} - ${r.erpHandoff.processed ? 'processed in the ERP' : 'waiting for the admin / CX team to process in the ERP'}` : `Repair complete ${fmtDateTime(r.dateCompleted)}`}
          description={r.erpHandoff ? 'Manual hand-off in the MVP; automated through SAP Business One in Phase 2 (Automated Financial Processing).' : 'Clock stopped and Date Completed stamped. The customer was notified through Freshdesk.'} />
      );
    }
    const iso = (
      <Dropdown key="iso" disabled={r.status !== S.WITH_TECH} menu={{
        items: [{ key: S.ISO_SPARES, label: 'In Isolation - Awaiting Spares' }, { key: S.ISO_INFO, label: 'In Isolation - Awaiting More Information' }],
        onClick: ({ key }) => doStatus(key, STATUS[key].label),
      }}>
        <Button icon={<PauseCircleOutlined />}>Put in isolation <DownOutlined /></Button>
      </Dropdown>
    );
    // One primary button: the forward step for the current status (pick up, start, resume, or complete).
    // The bar sits at the bottom right of the job card, the side actions first and the forward step last.
    const resumable = [S.ISO_SPARES, S.ISO_INFO, S.AWAIT_CUST].includes(r.status);
    return (
      <Flex wrap gap={8} justify="flex-end">
        {r.status !== S.RECEIVED ? <Button danger icon={<SwapOutlined />} onClick={() => { setOutcome({ type: 'Replace', reason: '' }); setModal('outcome'); }}>Cannot repair - Replace / Credit</Button> : null}
        {r.status !== S.RECEIVED ? iso : null}
        {r.status !== S.RECEIVED ? <Button icon={<SendOutlined />} disabled={![S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO].includes(r.status)} onClick={openEstimate}>Send estimate</Button> : null}
        {r.status !== S.RECEIVED ? <Button icon={<HourglassOutlined />} disabled={![S.WITH_TECH, S.ESTIMATE].includes(r.status)} onClick={() => doStatus(S.AWAIT_CUST, 'Awaiting Customer')}>Awaiting customer</Button> : null}
        {r.status !== S.RECEIVED ? <Button type={resumable || r.status === S.ESTIMATE ? 'default' : 'primary'} icon={<CheckCircleOutlined />} onClick={() => setModal('complete')}>Complete repair</Button> : null}
        {canPickUp ? <Button type="primary" icon={<UserAddOutlined />} onClick={() => undo(`${r.rmaNo || r.reqNo} picked up - it is now in your Jobs Waiting list`, () => assignRma(r.id, { location: r.location || centre?.locations?.[0], techId: me.id }))}>Pick up this job</Button> : null}
        {r.status === S.RECEIVED ? <Button type={canPickUp ? 'default' : 'primary'} icon={<PlayCircleOutlined />} onClick={() => { startRepair(r.id); message.success(`${r.rmaNo || r.reqNo} started - repair clock running`); }}>Start job</Button> : null}
        {resumable ? <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => { setStatus(r.id, S.WITH_TECH, 'Resumed'); message.success(`${r.rmaNo || r.reqNo} back with the technician - clock running`); }}>Resume repair</Button> : null}
        {r.status === S.ESTIMATE ? <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => { setStatus(r.id, S.WITH_TECH, 'Customer accepted the estimate'); message.success(`${r.rmaNo || r.reqNo}: estimate accepted - clock running`); }}>Customer accepted - resume</Button> : null}
      </Flex>
    );
  };

  const partOptions = (product?.parts || []).map((p) => ({ value: p.sku, label: `${p.sku} - ${p.desc} (${p.status})`, disabled: p.status === 'EOL' }));
  const partCols = (setter) => [
    { title: 'SKU', dataIndex: 'sku', key: 'sku', render: (v) => <span className="mono">{v}</span> },
    { title: 'Description', dataIndex: 'desc', key: 'desc' },
    { title: 'Status', key: 'st', render: (_, x) => <span className="small">{product?.parts?.find((p) => p.sku === x.sku)?.status || '-'}</span> },
    { title: 'Qty', dataIndex: 'qty', key: 'qty', width: 70 },
    !closed && { title: '', key: 'x', width: 50, render: (_, x) => <Button type="text" size="small" icon={<DeleteOutlined />} onClick={() => setter((l) => l.filter((y) => y.sku !== x.sku))} aria-label="Remove part" /> },
  ].filter(Boolean);

  const f = product?.files || {};
  const openFile = (file) => message.info(`Simulated ${file.kind === 'video' ? 'play' : 'download'}: ${file.name}`);
  const decoded = decodeSerial(ovSerial);
  const rec = r.received;

  const tabs = [
    {
      key: 'details', label: 'Job details',
      children: (
        // The request as reported, what goods-in found, then the override form: stacked, full width.
        <Flex vertical gap={gap}>
          <Card title="Request" size="small">
            <KvColumns rows={[
              ['Account', r.accountName],
              ['Customer', r.customerName],
              ['Store / ref', `${r.storeLocation} · ${r.customerRef || '-'}`],
              ['Raised', `${fmtDate(r.createdAt)} by ${r.raisedBy}`],
              ['Ticket', r.ticketNo === 'internal' ? 'Internal job - no ticket' : `Freshdesk #${r.ticketNo}`],
              ['Work order', r.workOrder],
              ['Warranty', r.warranty],
              ['Purchase date', fmtDate(r.purchaseDate)],
              ['Proof of purchase', r.popFile || 'Not provided'],
              ['Fault reported', r.faultDescription],
            ]} />
            <div className="small" style={{ fontWeight: 700, margin: '12px 0 6px' }}>Customer media</div>
            <MediaStrip items={r.media} emptyText="No customer photos or videos" />
          </Card>
          <Card title="Condition and accessories" size="small">
            <Table size="small" pagination={false} rowKey="k" scroll={{ x: 560 }}
              dataSource={[
                { k: 'Condition', a: `${r.condition}${r.conditionComment ? ` - ${r.conditionComment}` : ''}`, b: rec ? `${rec.condition}${rec.conditionComment ? ` - ${rec.conditionComment}` : ''}` : 'Not verified yet' },
                { k: 'Accessories', a: (r.accessories || []).join(', ') || 'None listed', b: rec ? (rec.accessories || []).join(', ') || 'None' : 'Not verified yet' },
                { k: 'Serial', a: r.serial, b: rec?.serial || '-' },
              ]}
              columns={[
                { title: '', dataIndex: 'k', key: 'k', width: 120, render: (v) => <b>{v}</b> },
                { title: 'Reported by the customer', dataIndex: 'a', key: 'a' },
                { title: 'Found at goods-in', dataIndex: 'b', key: 'b' },
              ]}
            />
            {rec?.discrepancies?.length ? (
              <Alert type="warning" showIcon style={{ marginTop: 12 }} title="Discrepancies flagged to CX at goods-in"
                description={<ul style={{ margin: 0, paddingLeft: 18 }}>{rec.discrepancies.map((d) => <li key={d}>{d}</li>)}</ul>} />
            ) : null}
            {rec?.photos?.length ? <div style={{ marginTop: 12 }}><div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Goods-in photos</div><MediaStrip items={rec.photos} /></div> : null}
          </Card>
          <Card title="Overrides (with evidence)" size="small">
            <Row gutter={[24, 12]}>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Serial number on the unit</div>
                <Input value={ovSerial} onChange={(e) => setOvSerial(e.target.value)} disabled={closed} />
                <div className="small" style={{ marginTop: 4, color: decoded?.valid ? G.posText : G.ink3 }}>
                  {decoded?.valid ? decoded.label : decoded?.tba ? 'TBA' : 'Not in the inMusic format'}
                  {ovSerial && ovSerial !== r.serial ? <b style={{ color: G.warnPressed }}> · differs from the record</b> : null}
                </div>
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Product</div>
                <Select value={ovProduct} onChange={setOvProduct} disabled={closed} style={{ width: '100%' }} showSearch optionFilterProp="label"
                  options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Purchase date <span className="muted">(override only with evidence, e.g. a receipt in the box)</span></div>
                <DatePicker value={ovDop} onChange={setOvDop} disabled={closed} style={{ width: '100%' }} format="DD MMM YYYY" />
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Warranty status <span className="muted">(e.g. liquid damage found once opened)</span></div>
                <Select value={ovWarranty} onChange={setOvWarranty} disabled={closed} style={{ width: '100%' }} options={WARRANTY.map((w) => ({ value: w, label: w }))} />
              </Col>
            </Row>
            <Flex justify="flex-end" style={{ marginTop: 16 }}>
              <Button type="primary" icon={<SaveOutlined />} onClick={saveOverrides} disabled={closed}>Save overrides</Button>
            </Flex>
          </Card>
        </Flex>
      ),
    },
    {
      key: 'service', label: 'Service record',
      children: (
        // Parts, then diagnosis and notes with the form's save at the bottom right, then engineer media.
        <Flex vertical gap={gap}>
          <Card size="small" title="Parts" extra={<span className="small muted">From the product&apos;s stocked BOM</span>}>
            {!closed ? (
              <Flex wrap gap={8} style={{ marginBottom: 10 }}>
                <Select value={pickSku} onChange={setPickSku} placeholder={partOptions.length ? 'Pick a part' : 'No stocked parts for this product'} options={partOptions} style={{ flex: '1 1 280px', minWidth: 0 }} />
                <Space.Compact>
                  <InputNumber min={1} value={pickQty} onChange={setPickQty} style={{ width: 70 }} aria-label="Quantity" />
                  <Button icon={<PlusOutlined />} onClick={() => addPart('used')} disabled={!pickSku}>Used</Button>
                  <Button onClick={() => addPart('needed')} disabled={!pickSku}>Back order</Button>
                </Space.Compact>
              </Flex>
            ) : null}
            <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Parts used</div>
            <Table size="small" rowKey="sku" pagination={false} dataSource={parts} columns={partCols(setParts)} locale={{ emptyText: 'No parts used yet' }} scroll={{ x: 480 }} />
            <div className="small" style={{ fontWeight: 700, margin: '12px 0 6px' }}>Parts needed (on back order)</div>
            <Table size="small" rowKey="sku" pagination={false} dataSource={partsNeeded} columns={partCols(setPartsNeeded)} locale={{ emptyText: 'Nothing on back order' }} scroll={{ x: 480 }} />
            <div className="panel small" style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <PhaseTag phase="Phase 2" /> Live spare-parts stock and prices from SAP Business One, and automatic stock deduction on completion (Live Inventory &amp; Spare Parts).
            </div>
          </Card>
          <Card size="small" title="Diagnosis and labour">
            <Row gutter={[24, 12]}>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Fault categories</div>
                <Select mode="multiple" value={faults} onChange={setFaults} disabled={closed} style={{ width: '100%' }} placeholder="Pick one or more"
                  options={FAULT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
                {/* What colleagues found on this model, one click to add (ux-behaviour B13, B8). */}
                {!closed && common.top.length ? (
                  <div className="small" style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <span className="muted">Most found on this model, {common.repairs} earlier repairs:</span>
                    {common.top.map(({ cat, n }) => (
                      <Tag.CheckableTag key={cat} checked={faults.includes(cat)} style={{ marginInlineEnd: 0, ...(faults.includes(cat) ? {} : { background: 'var(--ant-color-fill-tertiary)' }) }}
                        onChange={(on) => setFaults((f) => (on ? [...f, cat] : f.filter((x) => x !== cat)))}>
                        {cat} · {n}
                      </Tag.CheckableTag>
                    ))}
                  </div>
                ) : null}
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Labour time (minutes)</div>
                <Space.Compact style={{ width: '100%' }}>
                  <InputNumber min={0} value={labour} onChange={setLabour} disabled={closed} style={{ flex: 1 }} />
                  <Button icon={<ClockCircleOutlined />} disabled={closed} onClick={() => setLabour(Math.max(1, Math.round(secs / 60)))}>Fill from repair clock</Button>
                </Space.Compact>
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>External notes <span className="muted">(visible to the customer)</span></div>
                <Input.TextArea rows={3} value={extNotes} onChange={(e) => setExtNotes(e.target.value)} disabled={closed} />
              </Col>
              <Col xs={24} xl={12}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Internal notes <span className="muted">(staff and service centres only)</span></div>
                <Input.TextArea rows={3} value={intNotes} onChange={(e) => setIntNotes(e.target.value)} disabled={closed} />
              </Col>
            </Row>
            {!closed ? (
              <Flex justify="flex-end" style={{ marginTop: 16 }}>
                <Button type="primary" icon={<SaveOutlined />} onClick={saveRecord}>Save service record</Button>
              </Flex>
            ) : null}
          </Card>
          <Card size="small" title="Engineer media">
            <MediaStrip items={r.engineerMedia} emptyText="No engineer photos yet - damage must be photographed" />
            {!closed ? (
              <Space wrap style={{ marginTop: 10 }}>
                <Upload showUploadList={false} multiple accept="image/*,video/*" beforeUpload={(file) => {
                  addMedia(file.name);
                  message.success(`${file.name} added`);
                  return false;
                }}>
                  <Button icon={<CameraOutlined />}>Upload photo / video</Button>
                </Upload>
                <Button type="link" onClick={() => addMedia(`Bench photo ${(r.engineerMedia || []).length + 1}.jpg`)}>Add sample photo</Button>
              </Space>
            ) : null}
          </Card>
        </Flex>
      ),
    },
    {
      key: 'kb', label: 'Knowledge',
      children: (
        <Card size="small" title={<span><ReadOutlined /> Service information for {product?.brand} {product?.name}</span>}
          extra={<Space><PhaseTag phase="Phase 2" /><Button size="small" onClick={() => nav('/knowledge')}>Open knowledge base</Button></Space>}>
          {product ? (
            <Tabs size="small" items={[
              { key: 'man', label: 'Service manuals & schematics', children: <FileList files={(f.service || []).filter((x) => ['Service Manuals & Schematics', 'Inspection Procedure'].includes(x.type))} onOpen={openFile} /> },
              { key: 'test', label: 'Test applications', children: <FileList files={(f.testApps || []).map((x) => ({ ...x, type: 'Test application' }))} onOpen={openFile} /> },
              { key: 'ecn', label: 'ECNs & BOM', children: <FileList files={(f.service || []).filter((x) => ['ECNs', 'BOM (excel files)'].includes(x.type))} onOpen={openFile} /> },
              { key: 'howto', label: 'How-to repair videos & docs', children: <FileList files={(f.repairGuides || []).map((x) => ({ ...x, type: x.kind === 'video' ? 'How-to video' : 'Repair guide / FAQ' }))} onOpen={openFile} /> },
            ]} />
          ) : <Empty />}
          <div className="muted small" style={{ marginTop: 10 }}>The searchable repair Wiki is Phase 2 (Engineering Knowledge Base (Wiki)). Marketing assets are never shown to technicians.</div>
        </Card>
      ),
    },
    { key: 'notes', label: `Notes (${(r.notesThread || []).length})`, children: <Card size="small"><NotesPanel rma={r} mode="staff" /></Card> },
    {
      key: 'history', label: `Unit history (${history.length})`,
      children: (
        <Card size="small" title={<span>Other RMAs for serial <SerialText serial={r.serial} /></span>}>
          <Table size="small" rowKey="id" className="clickable-rows" pagination={false} dataSource={history} scroll={{ x: 640 }}
            onRow={(x) => ({ onClick: () => nav(`/jobs/${x.id}`) })}
            locale={{ emptyText: 'No earlier RMAs for this unit' }}
            columns={[
              { title: 'RMA', key: 'ref', render: (_, x) => <b style={{ color: G.accentPressed }}>{x.rmaNo || x.reqNo}</b> },
              { title: 'Raised', key: 'd', render: (_, x) => fmtDate(x.createdAt) },
              { title: 'Work order', dataIndex: 'workOrder', key: 'wo' },
              { title: 'Status', key: 's', render: (_, x) => <StatusTag status={x.status} /> },
              { title: 'Fault category', key: 'fc', render: (_, x) => (x.service?.faultCategories || []).join(', ') || '-' },
              { title: 'Technician', key: 't', render: (_, x) => userById(x.techId)?.name || '-' },
            ]}
          />
        </Card>
      ),
    },
    { key: 'activity', label: 'Activity', children: <Card size="small"><ActivityFeed rma={r} audience="internal" /></Card> },
  ];

  // Product and assignment notices, one block under the page header (rendered only when there is one).
  const banners = [
    product?.recall?.active ? (
      <div key="recall" className="banner-recall"><WarningFilled /> RECALL NOTICE - {product.recall.title}: {product.recall.reason}</div>
    ) : null,
    dnr ? (
      <div key="dnr" className="banner-dnr"><StopOutlined /> {product.name} is flagged Do Not Repair in {territory}. Consider switching the work order to Replace or Credit.</div>
    ) : null,
    product?.eol ? (
      <div key="eol" className="banner-dnr" style={{ background: 'var(--ant-color-fill-secondary)', borderColor: G.bg3, color: G.ink }}>
        End of life{product.supersededBy ? ` - superseded by ${productById(product.supersededBy)?.name}` : ''}. Spare parts may be limited.
      </div>
    ) : null,
    me.role === 'tech' && r.techId && r.techId !== me.id ? <Alert key="assigned" type="info" showIcon title={`This job is assigned to ${assignedTo?.name}.`} /> : null,
  ].filter(Boolean);

  return (
    <div>
      <PageHeader
        eyebrow={`${centre?.name}${r.raisedVia === 'internal' ? ' · internal refurb job' : ''}`}
        title={`${r.rmaNo || r.reqNo} · ${r.brand} ${r.productName}`}
        desc={`${r.accountName}${r.customerName && r.customerName !== 'Store stock' ? ` · ${r.customerName}` : ''} · location ${r.location || '-'} · ${assignedTo ? `assigned to ${assignedTo.name}` : 'not assigned'}`}
        wbs={['diagnosis', 'serviceData', 'outcome', 'engKb', 'comms']}
        extra={[
          <StatusTag key="s" status={r.status} style={{ fontSize: 13, padding: '4px 12px' }} />,
          <Button key="b" icon={<ArrowLeftOutlined />} onClick={() => nav(me.role === 'tech' ? '/dashboard' : '/jobs')}>Jobs</Button>,
        ]}
      />

      <Flex vertical gap={24}>
        {banners.length ? <Flex vertical gap={10}>{banners}</Flex> : null}

        {/* The job: progress, repair clock and the one forward action, at full width. */}
        <Card>
          <Flex vertical gap={16}>
            <Flex gap={12} align="center">
              <ProductThumb product={product} size={40} />
              <div style={{ flex: 1, minWidth: 0 }}><RmaRail rma={r} /></div>
            </Flex>
            <div className="panel">
              <Row gutter={[24, 12]} align="middle">
                <Col xs={24} md={12}>
                  <div className="metric-label"><ClockCircleOutlined /> Repair clock</div>
                  <div className="timer" style={{ color: running ? G.accentPressed : G.ink, marginTop: 6 }}>{fmtDuration(secs)}</div>
                  <div className="small" style={{ marginTop: 4, color: running ? G.posText : G.ink3, fontWeight: 700 }}>
                    {running ? 'Running - With Technician' : closed ? 'Stopped - Complete' : 'Paused'}
                  </div>
                </Col>
                <Col xs={24} md={12}>
                  <div className="small">Date assigned: <b>{fmtDate(r.dateAssigned)}</b></div>
                  <div className="small">Date completed: <b>{fmtDate(r.dateCompleted)}</b></div>
                  <div className="muted small" style={{ marginTop: 8 }}>The clock runs only while the status is With Technician. It feeds the average repair time KPI.</div>
                </Col>
              </Row>
            </div>
            {r.service?.estimate && [S.ESTIMATE, S.AWAIT_CUST].includes(r.status) ? (
              <div className="panel small">
                Estimate sent: parts {r.service.estimate.parts}, labour {r.service.estimate.labour}, shipping {r.service.estimate.shipping} {r.service.estimate.currency}.
                <WbsOnly>The customer&apos;s accept / decline step is <PhaseTag phase="Not estimated" /> in the WBS. </WbsOnly>Use &quot;Customer accepted - resume&quot; when the customer replies.
              </div>
            ) : null}
            {actionBar()}
          </Flex>
        </Card>

        <Card styles={{ body: { paddingTop: 6 } }}>
          <Tabs items={tabs} />
        </Card>
      </Flex>

      {/* ---- status change with a note (isolation / awaiting customer) */}
      <Modal open={!!modal && typeof modal === 'object'} title={`Change status to ${modal?.title || ''}`} okText="Change status"
        onCancel={() => setModal(null)}
        onOk={() => { setStatus(r.id, modal.status, statusNote.trim()); setModal(null); message.success(`${r.rmaNo || r.reqNo}: ${modal.title}`); }}>
        <p style={{ marginTop: 0, color: G.ink2 }}>The repair clock pauses. A public note goes to the Freshdesk ticket so the customer is told.</p>
        <Input.TextArea rows={3} value={statusNote} onChange={(e) => setStatusNote(e.target.value)}
          placeholder={modal?.status === S.ISO_SPARES ? 'Which part, and the expected date' : modal?.status === S.ISO_INFO ? 'What information is needed from the customer' : 'Optional note'} />
      </Modal>

      {/* ---- estimate */}
      <Modal open={modal === 'estimate'} title="Send a cost estimate" okText="Send estimate" onCancel={() => setModal(null)}
        onOk={() => { sendEstimate(r.id, est); setModal(null); message.success(`${r.rmaNo || r.reqNo}: estimate sent - status Estimate Sent`); }}>
        <p style={{ marginTop: 0, color: G.ink2 }}>For out-of-warranty units. The breakdown is emailed through the Freshdesk ticket.</p>
        <Row gutter={[12, 12]}>
          <Col xs={12}><div className="small" style={{ fontWeight: 700 }}>Parts</div><InputNumber min={0} value={est.parts} onChange={(v) => setEst({ ...est, parts: v || 0 })} style={{ width: '100%' }} /></Col>
          <Col xs={12}><div className="small" style={{ fontWeight: 700 }}>Labour</div><InputNumber min={0} value={est.labour} onChange={(v) => setEst({ ...est, labour: v || 0 })} style={{ width: '100%' }} /></Col>
          <Col xs={12}><div className="small" style={{ fontWeight: 700 }}>Shipping</div><InputNumber min={0} value={est.shipping} onChange={(v) => setEst({ ...est, shipping: v || 0 })} style={{ width: '100%' }} /></Col>
          <Col xs={12}><div className="small" style={{ fontWeight: 700 }}>Currency</div><Select value={est.currency} onChange={(v) => setEst({ ...est, currency: v })} style={{ width: '100%' }} options={['USD', 'GBP', 'EUR'].map((c) => ({ value: c, label: c }))} /></Col>
        </Row>
        <div className="panel" style={{ marginTop: 14, fontWeight: 800 }}>Total {(est.parts || 0) + (est.labour || 0) + (est.shipping || 0)} {est.currency}</div>
        <div className="muted small" style={{ marginTop: 6 }}>Parts are prefilled from the parts used at customer price; labour from the logged minutes at the territory rate.</div>
      </Modal>

      {/* ---- complete */}
      <Modal open={modal === 'complete'} title="Complete the repair" okText="Mark Complete" onCancel={() => setModal(null)}
        okButtonProps={{ disabled: !faults.length }}
        onOk={() => {
          const mins = labour || Math.max(1, Math.round(secs / 60));
          saveService(r.id, { partsUsed: parts, partsNeeded, labourMins: mins, faultCategories: faults, externalNotes: extNotes, internalNotes: intNotes });
          completeRepair(r.id, extNotes);
          setLabour(mins);
          setModal(null);
          message.success(`${r.rmaNo || r.reqNo} repair complete - clock stopped, customer notified`);
        }}>
        <p style={{ marginTop: 0, color: G.ink2 }}>Stops the repair clock, stamps Date Completed and posts a public note to Freshdesk.</p>
        <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Fault categories (at least one)</div>
        <Select mode="multiple" value={faults} onChange={setFaults} style={{ width: '100%' }} options={FAULT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        {!faults.length ? <div className="small" style={{ color: G.negPressed, marginTop: 4 }}>Pick a fault category to complete the job.</div> : null}
        <div className="small" style={{ fontWeight: 700, margin: '12px 0 4px' }}>Outcome for the customer (external note)</div>
        <Input.TextArea rows={3} value={extNotes} onChange={(e) => setExtNotes(e.target.value)} placeholder="e.g. Pad assembly replaced, all pads calibrated and tested" />
        <div className="muted small" style={{ marginTop: 8 }}>Labour: {labour || Math.max(1, Math.round(secs / 60))} min · parts used: {parts.length}</div>
      </Modal>

      {/* ---- replace / credit */}
      <Modal open={modal === 'outcome'} title="Repair not possible" okText={`Switch to ${outcome.type}`} okButtonProps={{ danger: true, disabled: !outcome.reason.trim() }}
        onCancel={() => setModal(null)}
        onOk={() => { switchOutcome(r.id, outcome.type, outcome.reason.trim()); setModal(null); message.warning(`${r.rmaNo || r.reqNo}: work order switched to ${outcome.type} - CX / admin notified`); }}>
        <p style={{ marginTop: 0, color: G.ink2 }}>The work order changes and the CX / admin team is notified to process it in the ERP. In the MVP that step is manual; SAP B1 automates it in Phase 2.</p>
        <Radio.Group value={outcome.type} onChange={(e) => setOutcome({ ...outcome, type: e.target.value })} optionType="button" buttonStyle="solid"
          options={[{ value: 'Replace', label: 'Replacement' }, { value: 'Credit', label: 'Credit', disabled: isProforma }]} />
        {isProforma ? <div className="small muted" style={{ marginTop: 6 }}>Credit is not available for PROFORMA end users and artists.</div> : null}
        <div className="small" style={{ fontWeight: 700, margin: '12px 0 4px' }}>Reason</div>
        <Input.TextArea rows={3} value={outcome.reason} onChange={(e) => setOutcome({ ...outcome, reason: e.target.value })} placeholder="e.g. Main board failure, part EOL / Do Not Repair in this territory" />
        {dnr ? <Tag style={{ marginTop: 10, background: G.warnMuted, color: G.warnPressed, border: 'none' }}>DNR in {territory} - replacement or credit expected</Tag> : null}
      </Modal>
    </div>
  );
}
