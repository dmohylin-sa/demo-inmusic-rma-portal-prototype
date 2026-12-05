// Jobs waiting (technicians and the Super Admin): the bench list, quick pick-up and new internal jobs.
// Technicians never see costs or vendor data here (row 26); 3P technicians only see their own centre's jobs.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { App, Button, Card, Checkbox, Col, Flex, Input, Modal, Radio, Row, Segmented, Select, Space, Switch, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AlertOutlined, ClockCircleOutlined, FieldTimeOutlined, CheckCircleOutlined, PlusOutlined, SearchOutlined, StopOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { centresOf, isThirdParty } from '../../store/scope';
import type { Rma } from '../../data/types';
import { TECH_OPEN } from '../../data/constants';
import { FieldError, FieldLabel, PageHeader } from '../../components/common';
import { RmaTable } from '../../components/rma';
import { useUndo } from '../../components/useUndo';
import StatusCount from '../../design/base/components/StatusCount';
import MetricCard from '../../design/base/components/MetricCard';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import { useDesign } from '../../design/base/components/DesignProvider';
import { territoryOf } from '../../lib/rules';
import { decodeSerial, makeSerial, normSerial } from '../../lib/serial';
import { dayjs, fmtHours, plural } from '../../lib/format';

type TabKey = 'mine' | 'centre' | 'unassigned' | 'isolation' | 'estimates' | 'done';
type Flag = 'clock' | 'dnr' | 'recall';
interface Filters { brands: string[]; kind: 'all' | 'customer' | 'internal'; flags: Flag[] }
const NO_FILTERS: Filters = { brands: [], kind: 'all', flags: [] };

interface JobForm { productId?: string; serial: string; centreId?: string; purpose: 'B-Stock' | 'rework'; what: string; start: boolean }

const ref = (r: Rma) => r.rmaNo || r.reqNo;

export default function Jobs() {
  const { db, me, rmas, products, productById, userById, centreById, assignRma, createInternalJob, snapshot } = useStore();
  const { message } = App.useApp();
  const { gap } = useDesign();
  const nav = useNavigate();
  const undo = useUndo();
  const isAdmin = me?.role === 'superadmin';

  const [tab, setTab] = useViewState<TabKey>('jobs.tab', isAdmin ? 'centre' : 'mine');
  const [q, setQ] = useViewState<string>('jobs.q', '');
  const [filters, setFilters] = useViewState<Filters>('jobs.filters', NO_FILTERS);

  // New internal job (row 36)
  const myCentres = me ? centresOf(db, me) : [];
  const fixedCentre = !isAdmin && myCentres.length > 0 ? myCentres[0] : undefined;
  const blankJob = (): JobForm => ({ serial: '', centreId: fixedCentre || myCentres[0], purpose: 'B-Stock', what: '', start: true });
  const [jobOpen, setJobOpen] = useState(false);
  const [job, setJob] = useState<JobForm>(blankJob);
  const [jobTried, setJobTried] = useState(false);

  if (!me) return null;
  const threeP = isThirdParty(me);
  const centreName = myCentres.map((id) => centreById(id)?.name).filter(Boolean).join(', ') || 'every service centre';

  // ------------------------------------------------------------------ data
  const base = rmas();
  const flagsOf = (r: Rma): Flag[] => {
    const p = productById(r.productId);
    const out: Flag[] = [];
    if (r.repairStartedAt) out.push('clock');
    if (p?.dnr[territoryOf(r.country)]) out.push('dnr');
    if (p?.recall) out.push('recall');
    return out;
  };
  const open = base.filter((r) => TECH_OPEN.includes(r.status));
  const lists: Record<TabKey, Rma[]> = {
    mine: open.filter((r) => r.techId === me.id),
    centre: open,
    unassigned: open.filter((r) => !r.techId),
    isolation: open.filter((r) => r.status === 'ISO_SPARES' || r.status === 'ISO_INFO'),
    estimates: open.filter((r) => r.status === 'ESTIMATE' || r.status === 'AWAIT_CUST'),
    done: base.filter((r) => r.status === 'COMPLETE' && (isAdmin || r.techId === me.id)),
  };
  const activeTab: TabKey = isAdmin && tab === 'mine' ? 'centre' : tab;

  const term = q.trim().toLowerCase();
  const rows = lists[activeTab].filter((r) => {
    if (filters.brands.length && !filters.brands.includes(r.brand)) return false;
    if (filters.kind !== 'all' && r.kind !== filters.kind) return false;
    if (filters.flags.length) { const f = flagsOf(r); if (!filters.flags.every((x) => f.includes(x))) return false; }
    if (!term) return true;
    return [ref(r), r.reqNo, r.productName, r.brand, r.orgName, r.customerRef, r.location || ''].some((v) => v.toLowerCase().includes(term))
      || normSerial(r.serial).toLowerCase().includes(normSerial(term).toLowerCase());
  });
  const activeFilters = filters.brands.length + (filters.kind !== 'all' ? 1 : 0) + filters.flags.length;
  const brandsInUse = Array.from(new Set(base.map((r) => r.brand))).sort();

  // Measures over the person's own completed jobs (all technicians for the Super Admin).
  const finished = lists.done;
  const timed = finished.filter((r) => r.repairSeconds > 0);
  const avgSeconds = timed.length ? timed.reduce((s, r) => s + r.repairSeconds, 0) / timed.length : 0;
  const last30 = finished.filter((r) => r.dateCompleted && dayjs(r.dateCompleted).isAfter(dayjs().subtract(30, 'day'))).length;

  // ------------------------------------------------------------------ actions
  const pickUp = (r: Rma) => {
    const loc = r.location || centreById(r.serviceCentreId)?.locations[0] || 'Bench';
    undo(`${ref(r)} picked up - it is on your Jobs waiting list`, () => assignRma(r.id, loc, me.id));
  };

  const product = productById(job.productId);
  const decoded = decodeSerial(job.serial);
  const jobErr = {
    product: !job.productId ? 'Choose the product you are working on.' : null,
    serial: !job.serial.trim() ? 'Type the serial from the unit, or press Generate for a unit without one.' : null,
    centre: !job.centreId ? 'Choose the service centre that does the work.' : null,
    what: !job.what.trim() ? 'Say what needs doing, for example "B-Stock refurb: replace pads, full test".' : null,
  };
  const serialHint = job.serial.trim()
    ? decoded?.valid
      ? product && decoded.pid !== product.pid ? `This serial belongs to product ID ${decoded.pid}, not ${product.name}. Check the label.` : decoded.label
      : 'Not in the inMusic serial format - check the label.'
    : null;
  const closeJob = () => { setJobOpen(false); setJobTried(false); };
  const createJob = () => {
    setJobTried(true);
    if (jobErr.product || jobErr.serial || jobErr.centre || jobErr.what || !job.productId || !job.centreId) return;
    const id = createInternalJob({
      productId: job.productId, serial: job.serial.trim(), serviceCentreId: job.centreId, faultDescription: job.what.trim(),
      soldAs: job.purpose === 'B-Stock' ? 'B-Stock' : 'New', start: job.start,
    });
    const no = snapshot().rmas.find((x) => x.id === id)?.rmaNo || 'Internal job';
    message.success(`${no} created for the ${product?.name}${job.start ? ' - repair clock running' : ''}`);
    closeJob();
    setJob(blankJob());
    nav(`/jobs/${id}`);
  };

  // ------------------------------------------------------------------ table extras
  const extraColumns: ColumnsType<Rma> = [
    {
      title: 'Assigned', key: 'assigned', width: 80,
      render: (_, r) => {
        if (r.techId) {
          const u = userById(r.techId);
          const label = r.techId === me.id ? 'You' : (u?.name || '-').split(' ')[0];
          return <Tooltip title={u?.name}><span className="small nowrap">{label}</span></Tooltip>;
        }
        if (r.status === 'COMPLETE') return <span className="small muted">-</span>;
        return isAdmin ? (
          <Tooltip title="Technicians pick up jobs themselves; goods-in assigns them when booking a unit in.">
            <Button size="small" disabled onClick={(e) => e.stopPropagation()}>Pick up</Button>
          </Tooltip>
        ) : (
          <Button size="small" onClick={(e) => { e.stopPropagation(); pickUp(r); }}>Pick up</Button>
        );
      },
    },
    {
      title: 'Flags', key: 'flags', width: 56,
      render: (_, r) => {
        const p = productById(r.productId);
        const f = flagsOf(r);
        if (!f.length) return <span className="small muted">-</span>;
        return (
          <Space size={6}>
            {f.includes('clock') ? <Tooltip title={`Repair clock running since ${dayjs(r.repairStartedAt).format('HH:mm')}`}><ClockCircleOutlined aria-label="Repair clock running" style={{ color: 'var(--ant-color-primary)' }} /></Tooltip> : null}
            {f.includes('dnr') ? <Tooltip title={`Do Not Repair in ${territoryOf(r.country)} - switch to Replacement or Credit`}><StopOutlined aria-label="Do Not Repair" style={{ color: 'var(--ant-color-error)' }} /></Tooltip> : null}
            {f.includes('recall') ? <Tooltip title={`Active recall: ${p?.recall?.title}`}><AlertOutlined aria-label="Active recall" style={{ color: 'var(--ant-color-warning)' }} /></Tooltip> : null}
          </Space>
        );
      },
    },
  ];

  // ------------------------------------------------------------------ render
  const tabs: { key: TabKey; label: string; title: string }[] = [
    ...(isAdmin ? [] : [{ key: 'mine' as const, label: 'Mine waiting', title: 'Open jobs assigned to you' }]),
    { key: 'centre', label: 'All open', title: `All open jobs at ${centreName}` },
    { key: 'unassigned', label: 'Unassigned', title: 'Open jobs nobody has picked up' },
    { key: 'isolation', label: 'In isolation', title: 'Waiting for spares or information' },
    { key: 'estimates', label: 'Estimates', title: 'Estimate sent or waiting for the customer' },
    { key: 'done', label: 'Done', title: isAdmin ? 'Completed jobs' : 'Jobs you completed' },
  ];
  const counts: { key: TabKey; label: string; tone: 'processing' | 'warning' | 'default'; hint: string }[] = [
    isAdmin
      ? { key: 'centre', label: 'All open jobs', tone: 'processing', hint: 'Open at every service centre' }
      : { key: 'mine', label: 'Mine waiting', tone: 'processing', hint: 'Open jobs assigned to you' },
    { key: 'unassigned', label: 'Unassigned', tone: lists.unassigned.length ? 'warning' : 'default', hint: 'Nobody has picked these up yet' },
    { key: 'isolation', label: 'In isolation', tone: lists.isolation.length ? 'warning' : 'default', hint: 'Waiting for spares or information - the clock is paused' },
    { key: 'estimates', label: 'Estimates out', tone: 'default', hint: 'Estimate sent or waiting for the customer' },
  ];
  const emptyText: Record<TabKey, string> = {
    mine: 'Nothing on your bench. Pick up an unassigned job or start an internal one.',
    centre: 'No open jobs at your centre.',
    unassigned: 'Every open job has a technician.',
    isolation: 'No job is waiting for spares or information.',
    estimates: 'No estimates are out.',
    done: 'No completed jobs yet.',
  };

  const centreOptions = (isAdmin || myCentres.length === 0 ? db.centres : db.centres.filter((c) => myCentres.includes(c.id)))
    .map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }));

  return (
    <>
      <PageHeader
        title="Jobs waiting"
        desc={threeP
          ? `Only jobs routed to ${centreName} are shown here.`
          : isAdmin ? 'Open jobs at every service centre. Open a job to see its repair record.'
            : `Jobs at ${centreName}. Open a job to start the repair clock and log the work.`}
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => { setJob(blankJob()); setJobOpen(true); }}>New internal job</Button>}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          {counts.map((c) => (
            <Col xs={24} sm={12} lg={6} key={c.key}>
              <StatusCount label={c.label} value={lists[c.key].length} tone={c.tone} hint={c.hint} active={activeTab === c.key} onClick={() => setTab(c.key)} />
            </Col>
          ))}
        </Row>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}>
            <MetricCard label="Average repair time" value={timed.length ? fmtHours(avgSeconds) : '-'} icon={<FieldTimeOutlined />}
              sub={timed.length ? `over ${plural(timed.length, 'completed job')}${isAdmin ? ', all technicians' : ''}` : 'No completed jobs yet'} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <MetricCard label="Completed, last 30 days" value={last30} icon={<CheckCircleOutlined />} sub={isAdmin ? 'all technicians' : 'by you'} />
          </Col>
        </Row>
        <Card
          title={
            <Segmented<TabKey>
              value={activeTab}
              onChange={setTab}
              options={tabs.map((t) => ({ value: t.key, label: <span title={t.title}>{t.label} <span className="muted">{lists[t.key].length}</span></span> }))}
              aria-label="Which jobs"
            />
          }
          extra={
            <Flex gap={8}>
              <Input allowClear prefix={<SearchOutlined />} placeholder="Search RMA, serial, product" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 230 }} aria-label="Search jobs" />
              <FilterDrawer activeCount={activeFilters} onReset={() => setFilters(NO_FILTERS)} title="Filter jobs">
                <div>
                  <FieldLabel hint="Jobs for products of these brands.">Brand</FieldLabel>
                  <Select mode="multiple" allowClear placeholder="Any brand" value={filters.brands} onChange={(v: string[]) => setFilters({ ...filters, brands: v })}
                    options={brandsInUse.map((b) => ({ value: b, label: b }))} style={{ width: '100%' }} aria-label="Brand" />
                </div>
                <div>
                  <FieldLabel hint="Customer RMAs or internal jobs.">Job type</FieldLabel>
                  <Radio.Group optionType="button" value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value as Filters['kind'] })}
                    options={[{ value: 'all', label: 'All' }, { value: 'customer', label: 'Customer RMAs' }, { value: 'internal', label: 'Internal jobs' }]} />
                </div>
                <div>
                  <FieldLabel hint="Jobs that need extra care.">Flags</FieldLabel>
                  <Checkbox.Group value={filters.flags} onChange={(v) => setFilters({ ...filters, flags: v as Flag[] })}
                    options={[{ value: 'clock', label: 'Repair clock running' }, { value: 'dnr', label: 'Do Not Repair' }, { value: 'recall', label: 'Active recall' }]}
                    style={{ display: 'grid', gap: 8 }} />
                </div>
              </FilterDrawer>
            </Flex>
          }
        >
          <RmaTable rows={rows} audience="tech" onOpen={(r) => nav(`/jobs/${r.id}`)} extraColumns={extraColumns}
            emptyText={term || activeFilters ? 'No jobs match the search or filters.' : emptyText[activeTab]} />
        </Card>
      </Flex>

      <Modal
        open={jobOpen}
        title="New internal job"
        onCancel={closeJob}
        okText="Create internal job"
        onOk={createJob}
        destroyOnHidden
        width={620}
      >
        <Flex vertical gap={16}>
          <p className="muted small" style={{ margin: 0 }}>For B-Stock refurbishment or internal rework. No customer, no proof of purchase and no Freshdesk ticket; parts, faults and photos are logged as on any job.</p>
          <div>
            <FieldLabel hint="The unit the job is for." required>Product</FieldLabel>
            <Select
              showSearch={{ optionFilterProp: 'label' }}
              placeholder="Search a product"
              value={job.productId}
              onChange={(v: string) => setJob({ ...job, productId: v })}
              options={products().map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))}
              status={jobTried && jobErr.product ? 'error' : undefined}
              style={{ width: '100%' }}
              aria-label="Product"
            />
            <FieldError show={jobTried} text={jobErr.product} />
          </div>
          <div>
            <FieldLabel hint="From the label on the unit." required>Serial number</FieldLabel>
            <Space.Compact style={{ width: '100%' }}>
              <Input className="mono" value={job.serial} onChange={(e) => setJob({ ...job, serial: e.target.value })} placeholder="(21)B5 2509 1234 00066"
                status={jobTried && jobErr.serial ? 'error' : undefined} aria-label="Serial number" />
              <Tooltip title={product ? 'Make a serial for a unit whose label is missing' : 'Choose the product first'}>
                <Button icon={<ThunderboltOutlined />} disabled={!product}
                  onClick={() => { if (product) { const s = makeSerial(product.pid, 2, 90000 + Math.floor(Math.random() * 9999)); setJob({ ...job, serial: s }); message.success(`Serial ${s} generated for the ${product.name}`); } }}>
                  Generate
                </Button>
              </Tooltip>
            </Space.Compact>
            <FieldError show={jobTried} text={jobErr.serial} />
            {serialHint ? <div className="small muted" style={{ marginTop: 4 }}>{serialHint}</div> : null}
          </div>
          <div>
            <FieldLabel required hint={fixedCentre ? (threeP ? 'Jobs are logged at your organisation\'s centre.' : 'Jobs are logged at your own centre.') : undefined}>Service centre</FieldLabel>
            <Tooltip title={fixedCentre ? 'Internal jobs are created at the centre you work at' : undefined}>
              <Select value={job.centreId} disabled={!!fixedCentre} onChange={(v: string) => setJob({ ...job, centreId: v })} options={centreOptions}
                placeholder="Choose a centre" status={jobTried && jobErr.centre ? 'error' : undefined} style={{ width: '100%' }} aria-label="Service centre" />
            </Tooltip>
            <FieldError show={jobTried} text={jobErr.centre} />
          </div>
          <div>
            <FieldLabel hint="Refurbish for B-Stock sale, or rework in-house." required>Purpose</FieldLabel>
            <Radio.Group optionType="button" value={job.purpose} onChange={(e) => setJob({ ...job, purpose: e.target.value as JobForm['purpose'] })}
              options={[{ value: 'B-Stock', label: 'B-Stock refurbishment' }, { value: 'rework', label: 'Internal rework' }]} />
          </div>
          <div>
            <FieldLabel hint="The steps for the technician." required>What needs doing</FieldLabel>
            <Input.TextArea rows={3} value={job.what} onChange={(e) => setJob({ ...job, what: e.target.value })} placeholder="Replace worn pads, update firmware, full function test"
              status={jobTried && jobErr.what ? 'error' : undefined} aria-label="What needs doing" />
            <FieldError show={jobTried} text={jobErr.what} />
          </div>
          <Flex align="center" gap={10}>
            <Switch checked={job.start} onChange={(v) => setJob({ ...job, start: v })} aria-label="Start now" />
            <span>Start now <span className="muted small">- the job opens with the repair clock running</span></span>
          </Flex>
        </Flex>
      </Modal>
    </>
  );
}
