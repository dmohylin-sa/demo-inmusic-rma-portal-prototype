import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Card, Table, Segmented, Button, Select, Modal, Form, Input, Radio, Tooltip, Alert, Space, Empty, Flex, App as AntdApp } from 'antd';
import {
  ClockCircleOutlined, PlusOutlined,
  WarningFilled, StopOutlined, UserAddOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { useUi } from '../../components/UiContext.jsx';
import { useUndo } from '../../components/useUndo.jsx';
import { useViewState } from '../../store/useViewState.js';
import { S } from '../../data/constants.js';
import MetricCard from '../../components/MetricCard.jsx';
import StatusCount from '../../design/base/components/StatusCount';
import { PageHeader, StatusTag, HeatDays, ProductThumb, PhaseTag, WbsOnly } from '../../components/common.jsx';
import { useDesign } from '../../design/base/components/DesignProvider';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { territoryOf } from '../../lib/rules.js';
import { makeSerial } from '../../lib/serial.js';
import { dayjs, fmtHours, nowIso, uid } from '../../lib/format.js';
import { G } from '../../theme.js';

const MINE_OPEN = [S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST];
const SERVICE_STATUSES = [...MINE_OPEN, S.COMPLETE];

// Technician home: the personal "Jobs Waiting" list (WBS: Technician diagnosis).
export default function Jobs() {
  const { state, me, visibleRmas, productById, centreById, userById, assignRma, update } = useStore();
  const { message } = AntdApp.useApp();
  const { showWbs } = useUi();
  const undo = useUndo();
  const nav = useNavigate();
  const { gap } = useDesign();
  const isAdmin = me.role === 'admin';
  const [centreFilter, setCentreFilter] = useViewState('jobs.centre', 'all');
  const [view, setView] = useViewState('jobs.view', isAdmin ? 'open' : 'mine');
  const [refurbOpen, setRefurbOpen] = useState(false);
  const [form] = Form.useForm();

  const centre = centreById(me.centreId);
  const pool = useMemo(() => {
    const base = isAdmin ? state.rmas : visibleRmas();
    return base.filter((r) => SERVICE_STATUSES.includes(r.status) && (!isAdmin || centreFilter === 'all' || r.serviceCentreId === centreFilter));
  }, [state.rmas, isAdmin, centreFilter, visibleRmas]);

  const mine = isAdmin ? pool : pool.filter((r) => r.techId === me.id);
  const cutoff = dayjs().subtract(30, 'day');
  const completed30 = mine.filter((r) => r.status === S.COMPLETE && r.dateCompleted && dayjs(r.dateCompleted).isAfter(cutoff));
  const allCompleted = mine.filter((r) => r.status === S.COMPLETE && r.repairSeconds > 0);
  const avgRepair = allCompleted.length ? allCompleted.reduce((s, r) => s + r.repairSeconds, 0) / allCompleted.length : 0;

  const lists = {
    mine: mine.filter((r) => MINE_OPEN.includes(r.status)),
    open: pool.filter((r) => MINE_OPEN.includes(r.status)),
    unassigned: pool.filter((r) => r.status === S.RECEIVED && !r.techId),
    iso: mine.filter((r) => r.status === S.ISO_SPARES || r.status === S.ISO_INFO),
    est: mine.filter((r) => r.status === S.ESTIMATE || r.status === S.AWAIT_CUST),
    done: mine.filter((r) => r.status === S.COMPLETE).sort((a, b) => (a.dateCompleted < b.dateCompleted ? 1 : -1)),
  };
  const rows = lists[view] || [];

  const pickUp = (r) => {
    const loc = r.location || centreById(r.serviceCentreId)?.locations?.[0];
    undo(`${r.rmaNo} picked up - it is now in your Jobs Waiting list`, () => assignRma(r.id, { location: loc, techId: me.id }));
  };

  const createRefurb = (v) => {
    const centreId = isAdmin ? v.centreId : me.centreId;
    const c = centreById(centreId);
    const product = productById(v.productId);
    const id = uid('r');
    const ref = `REF-${c?.code || 'INT'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = nowIso();
    const running = v.status === S.WITH_TECH;
    update((d) => {
      d.rmas.unshift({
        id, reqNo: ref.replace('REF', 'INT'), rmaNo: ref, status: v.status, createdAt: now, lastUpdated: now,
        raisedVia: 'internal', raisedBy: me.name, accountId: null, accountName: 'Internal - B-Stock refurb', proformaId: null,
        storeLocation: '-', customerRef: v.note ? v.note.slice(0, 24) : 'UBS to B-Stock', customerName: 'inMusic stock',
        customerAddress: c?.address, returnAddress: c?.address, phone: '-', email: '-', country: c?.country,
        ticketNo: 'internal', serial: v.serial || makeSerial(product.pid, 10, Math.floor(10000 + Math.random() * 80000)),
        productId: product.id, productName: product.name, brand: product.brand, purchaseDate: null, popFile: null,
        faultDescription: v.note || 'Unrepaired B-Stock (UBS) unit - inspect and refurbish to sellable B-Stock.',
        condition: 'Used', conditionComment: 'Returned stock', soldAs: 'B-Stock', accessories: [], media: [], workOrder: 'Repair', notes: v.note || '',
        serviceCentreId: centreId, warranty: 'Out Of Warranty - GOGW Repair', autoDecision: { approved: true, reasons: [], checks: [] },
        declineReason: null, sapRef: null, approvedAt: now, approvedBy: me.name, dateReceived: now, receivedBy: me.name,
        location: c?.locations?.[0] || null, dateAssigned: now, techId: isAdmin ? (c?.techIds?.[0] || null) : me.id,
        repairStartedAt: running ? now : null, repairSeconds: 0, dateCompleted: null, received: null,
        service: { partsUsed: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '' },
        engineerMedia: [], trackingNo: null, consignmentNo: null, erpHandoff: null, notesThread: [],
        activity: [
          { at: now, who: me.name, type: 'created', text: 'Internal refurb job created (UBS to B-Stock) - no customer, no Freshdesk ticket', visibility: 'internal' },
          ...(running ? [{ at: now, who: me.name, type: 'status', text: 'Job started - status With Technician, repair clock running', visibility: 'internal' }] : []),
        ],
      });
    });
    setRefurbOpen(false);
    form.resetFields();
    message.success(`Internal job ${ref} created`);
    nav(`/jobs/${id}`);
  };

  const columns = [
    {
      title: 'RMA', key: 'ref', width: 150,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 800, color: G.accentPressed }}>{r.rmaNo || r.reqNo}</div>
          <div className="muted small">{r.raisedVia === 'internal' ? 'internal refurb' : r.workOrder}</div>
        </div>
      ),
    },
    {
      title: 'Product', key: 'product', width: 230,
      render: (_, r) => {
        const p = productById(r.productId);
        const terr = territoryOf(r.country);
        const dnr = p?.dnr?.[terr];
        return (
          <Space size={10}>
            <ProductThumb product={p} size={34} />
            <div style={{ lineHeight: 1.25 }}>
              <div style={{ fontWeight: 700 }}>
                {p?.name}{' '}
                {p?.recall?.active ? <Tooltip title="Active recall notice"><WarningFilled style={{ color: G.neg }} /></Tooltip> : null}{' '}
                {dnr ? <Tooltip title={`Do Not Repair in ${terr}`}><StopOutlined style={{ color: G.warnPressed }} /></Tooltip> : null}
              </div>
              <div className="muted small">{p?.brand}</div>
            </div>
          </Space>
        );
      },
    },
    // Fault has no width: it takes the space left and ends in an ellipsis. The other columns are sized, and the
    // table fits its card at 1440 px (UX4); the Super Admin's centre and location columns show from 1600 px up.
    { title: 'Fault', dataIndex: 'faultDescription', key: 'fault', ellipsis: true, render: (v) => <span className="small">{v}</span> },
    { title: 'Status', key: 'status', width: 280, render: (_, r) => <StatusTag status={r.status} /> },
    (isAdmin || view === 'unassigned') && { title: 'Technician', key: 'tech', width: 130, render: (_, r) => <span className="small">{userById(r.techId)?.name || 'Unassigned'}</span> },
    isAdmin && { title: 'Centre', key: 'centre', width: 170, responsive: ['xxl'], render: (_, r) => <span className="small">{centreById(r.serviceCentreId)?.name?.replace('inMusic ', '')}</span> },
    { title: 'Location', dataIndex: 'location', key: 'loc', width: 100, responsive: isAdmin ? ['xxl'] : undefined, render: (v) => <span className="small">{v || '-'}</span> },
    {
      title: 'Days', key: 'days', width: 130,
      render: (_, r) => (r.status === S.COMPLETE ? <span className="muted small">{dayjs(r.dateCompleted).format('DD MMM')}</span> : <HeatDays from={r.dateReceived || r.createdAt} />),
    },
    view === 'unassigned' && !isAdmin && {
      title: '', key: 'act', align: 'right',
      render: (_, r) => <Button size="small" icon={<UserAddOutlined />} onClick={(e) => { e.stopPropagation(); pickUp(r); }}>Pick up</Button>,
    },
  ].filter(Boolean);

  const segOptions = [
    isAdmin ? { value: 'open', label: `All open (${lists.open.length})` } : { value: 'mine', label: `My jobs (${lists.mine.length})` },
    { value: 'unassigned', label: `Unassigned at ${isAdmin ? 'centre' : 'my centre'} (${lists.unassigned.length})` },
    { value: 'iso', label: `In isolation (${lists.iso.length})` },
    { value: 'est', label: `Estimates & awaiting customer (${lists.est.length})` },
    { value: 'done', label: `Completed (${lists.done.length})` },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isAdmin ? 'All service centres' : centre?.name}
        title={isAdmin ? 'All service jobs' : `Jobs waiting - ${me.name}`}
        desc={isAdmin
          ? 'Every unit in the repair lifecycle across internal and 3P service centres. Super Admin can open and override any job.'
          : `Units assigned to you at ${centre?.name}. Open a job to start the repair clock, log parts and faults, and close it out.`}
        wbs={['diagnosis', 'techAccess', 'serviceData', 'outcome']}
        extra={<Button icon={<PlusOutlined />} onClick={() => setRefurbOpen(true)}>Create internal refurb job (UBS to B-Stock)</Button>}
      />

      <Flex vertical gap={24}>
        {me.thirdParty ? (
          <Alert
            type="info"
            showIcon
            title={<span><b>3P service centre view</b> - only RMAs routed to {centre?.name} are visible. <WbsOnly><PhaseTag phase="Open question" style={{ marginLeft: 6 }} /></WbsOnly></span>}
            description={showWbs ? "The WBS does not yet say whether 3P technicians are limited to their own centre's RMAs. The prototype assumes they are; to confirm with inMusic." : undefined}
          />
        ) : null}

        {/* Status counts in one row (UX5), the one measure under them (different kinds stack, UX15). */}
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Waiting" hint={isAdmin ? 'Received, not started' : 'Assigned to me, not started'} value={mine.filter((r) => r.status === S.RECEIVED).length} tone="processing" onClick={() => setView(isAdmin ? 'open' : 'mine')} /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="In progress" hint="With Technician" value={mine.filter((r) => r.status === S.WITH_TECH).length} tone="processing" /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="In isolation" hint="Spares or more info" value={lists.iso.length} tone="warning" onClick={() => setView('iso')} /></Col>
          <Col xs={24} sm={12} lg={6}><StatusCount label="Completed (30 days)" hint="Date Completed in the last 30 days" value={completed30.length} tone="success" onClick={() => setView('done')} /></Col>
        </Row>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}><MetricCard label={isAdmin ? 'Avg repair time' : 'My avg repair time'} value={fmtHours(avgRepair)} sub="With Technician to Complete" icon={<ClockCircleOutlined />} /></Col>
        </Row>

        <Card>
          {/* List toolbar: the job lists as tabs; the service-centre filter (Super Admin only) behind one Filter button. */}
          <Flex justify="space-between" align="center" gap={10} wrap style={{ marginBottom: 14 }}>
            <div style={{ overflowX: 'auto', minWidth: 0, maxWidth: '100%' }}>
              <Segmented value={view} onChange={setView} options={segOptions} />
            </div>
            {isAdmin ? (
              <FilterDrawer activeCount={centreFilter !== 'all' ? 1 : 0} onReset={() => setCentreFilter('all')}>
                <div>
                  <div className="small muted" style={{ fontWeight: 700, marginBottom: 4 }}>Service centre</div>
                  <Select value={centreFilter} onChange={setCentreFilter} style={{ width: '100%' }}
                    options={[{ value: 'all', label: 'All service centres' }, ...state.centres.map((c) => ({ value: c.id, label: c.name }))]} />
                </div>
              </FilterDrawer>
            ) : null}
          </Flex>
          {view === 'unassigned' && !isAdmin ? (
            <div className="muted small" style={{ marginBottom: 10 }}>The scope says technicians choose the RMA they work on; goods-in can also assign. Pick a unit up to move it to your list.</div>
          ) : null}
          <Table
            className="clickable-rows"
            rowKey="id"
            columns={columns}
            dataSource={rows}
            pagination={rows.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
            onRow={(r) => ({ onClick: () => nav(`/jobs/${r.id}`) })}
            scroll={{ x: 960 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No jobs in this list" /> }}
          />
        </Card>
      </Flex>

      <Modal open={refurbOpen} onCancel={() => setRefurbOpen(false)} title="Create internal refurb job" okText="Create job" onOk={() => form.submit()}>
        <p style={{ marginTop: 0, color: G.ink2 }}>
          For units in Unrepaired B-Stock (UBS) that need work before they can be sold as B-Stock. No customer and no Freshdesk ticket.
        </p>
        <WbsOnly><div style={{ marginBottom: 12 }}><PhaseTag phase="Not estimated" /> <span className="small muted">In the scope, but there is no WBS story for it yet.</span></div></WbsOnly>
        <Form form={form} layout="vertical" onFinish={createRefurb} initialValues={{ status: S.RECEIVED, centreId: 'US-RNO' }} requiredMark={false}>
          {isAdmin ? (
            <Form.Item name="centreId" label="Service centre" rules={[{ required: true }]}>
              <Select options={state.centres.map((c) => ({ value: c.id, label: c.name }))} />
            </Form.Item>
          ) : null}
          <Form.Item name="productId" label="Product" rules={[{ required: true, message: 'Pick the product' }]}>
            <Select showSearch optionFilterProp="label" placeholder="Pick the product"
              options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} />
          </Form.Item>
          <Form.Item name="serial" label="Serial number" extra="Leave empty to generate a sample serial.">
            <Input placeholder="(21)B5..." />
          </Form.Item>
          <Form.Item name="note" label="What needs doing">
            <Input.TextArea rows={2} placeholder="e.g. cosmetic refurb, replace scratched top panel, full test" />
          </Form.Item>
          <Form.Item name="status" label="Start">
            <Radio.Group options={[{ value: S.RECEIVED, label: 'Add to my waiting list' }, { value: S.WITH_TECH, label: 'Start now (clock runs)' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
