import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Select, Alert, Segmented, Table, Tooltip, Empty, Button, Space } from 'antd';
import { InboxOutlined, HistoryOutlined, FieldTimeOutlined, ClockCircleOutlined, CheckCircleOutlined, ReloadOutlined, ExportOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { S, STATUS, OPEN_STATUSES } from '../../data/constants.js';
import MetricCard from '../../components/MetricCard.jsx';
import { PageHeader, PhaseTag, StatusTag, HeatDays } from '../../components/common.jsx';
import { decodeSerial } from '../../lib/serial.js';
import { dayjs, daysSince, fmtHours, fmtDate } from '../../lib/format.js';
import { G, SERIES } from '../../theme.js';

const REGION_OF = { 'US-RNO': 'North America', 'CA-3P': 'North America', 'UK-ASV': 'UK & Ireland', 'DE-3P': 'Europe', 'BNL-3P': 'Europe', 'ES-3P': 'Europe' };
const STATUS_ORDER = [S.PENDING, S.APPROVED, S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST, S.COMPLETE, S.DECLINED];

/**
 * Single-series horizontal bar chart (dataviz skill specs): bars <= 18px, 4px rounded data-end and
 * square baseline, value at the tip in text ink, per-bar hover tooltip, and a table view toggle.
 * data: [{ label, value, display?, hint? }]
 */
export function HBarChart({ title, subtitle, data, color = SERIES[0], format = (v) => v, emptyText = 'No data for these filters', labelWidth = 170 }) {
  const [mode, setMode] = useState('chart');
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card
      title={<div style={{ lineHeight: 1.3, padding: '8px 0' }}><div>{title}</div>{subtitle ? <div className="muted small" style={{ fontWeight: 500 }}>{subtitle}</div> : null}</div>}
      extra={<Segmented size="small" value={mode} onChange={setMode} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />}
      style={{ height: '100%' }}
    >
      {!data.length ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} /> : mode === 'table' ? (
        <Table size="small" pagination={false} rowKey="label" dataSource={data}
          columns={[{ title: 'Category', dataIndex: 'label', key: 'l' }, { title: 'Value', key: 'v', align: 'right', render: (_, d) => d.display ?? format(d.value) }]} />
      ) : (
        <div role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.display ?? format(d.value)}`).join(', ')}`}>
          {data.map((d) => (
            <Tooltip key={d.label} title={<span><b>{d.label}</b>: {d.display ?? format(d.value)}{d.hint ? <div className="small">{d.hint}</div> : null}</span>}>
              <div style={{ display: 'grid', gridTemplateColumns: `${labelWidth}px 1fr`, gap: 10, alignItems: 'center', padding: '5px 0', cursor: 'default' }}>
                <div className="small" style={{ color: G.ink2, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, borderLeft: `1px solid ${G.border}` }}>
                  <div style={{ width: `${Math.max(1.5, (d.value / max) * 82)}%`, height: 16, background: color, borderRadius: '0 4px 4px 0' }} />
                  <span className="small" style={{ color: G.ink, fontWeight: 800, whiteSpace: 'nowrap' }}>{d.display ?? format(d.value)}</span>
                </div>
              </div>
            </Tooltip>
          ))}
        </div>
      )}
    </Card>
  );
}

// Phase 2: Service Center Operational Dashboard.
export default function OpsDashboard() {
  const { state, me, productById, centreById, userById } = useStore();
  const nav = useNavigate();
  const [centre, setCentre] = useState(null);
  const [brand, setBrand] = useState(null);
  const [region, setRegion] = useState(null);
  const [tech, setTech] = useState(null);
  const [product, setProduct] = useState(null);

  const rmas = useMemo(() => state.rmas.filter((r) =>
    (!centre || r.serviceCentreId === centre)
    && (!brand || r.brand === brand)
    && (!region || REGION_OF[r.serviceCentreId] === region)
    && (!tech || r.techId === tech)
    && (!product || r.productId === product)), [state.rmas, centre, brand, region, tech, product]);

  const open = rmas.filter((r) => OPEN_STATUSES.includes(r.status));
  const completed = rmas.filter((r) => r.status === S.COMPLETE);
  const timed = completed.filter((r) => r.repairSeconds > 0);
  const avgRepair = timed.length ? timed.reduce((s, r) => s + r.repairSeconds, 0) / timed.length : 0;
  const completed30 = completed.filter((r) => r.dateCompleted && dayjs(r.dateCompleted).isAfter(dayjs().subtract(30, 'day')));
  const oldestOpen = [...open].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))[0];
  const oldestUnit = open
    .map((r) => ({ r, d: decodeSerial(r.serial) }))
    .filter((x) => x.d?.valid)
    .sort((a, b) => (a.d.built < b.d.built ? -1 : 1))[0];

  const byStatus = STATUS_ORDER.map((s) => ({ label: STATUS[s].label, value: rmas.filter((r) => r.status === s).length })).filter((d) => d.value > 0);
  const perCentre = state.centres.map((c) => ({ label: c.name.replace('inMusic ', '').replace('3P Service Centre - ', '3P '), value: open.filter((r) => r.serviceCentreId === c.id).length }))
    .filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const techs = state.users.filter((u) => u.role === 'tech');
  const repairPerTech = techs.map((t) => {
    const list = timed.filter((r) => r.techId === t.id);
    return { label: t.name, value: list.length ? list.reduce((s, r) => s + r.repairSeconds, 0) / list.length : 0, n: list.length };
  }).filter((d) => d.n > 0).sort((a, b) => b.value - a.value)
    .map((d) => ({ ...d, display: fmtHours(d.value), hint: `${d.n} completed unit(s)` }));
  const completedPerTech = techs.map((t) => ({ label: t.name, value: completed.filter((r) => r.techId === t.id).length })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value);

  // Parts needed: back orders logged by technicians; units Awaiting Spares with nothing logged count against their first BOM part not yet used.
  const partsNeeded = useMemo(() => {
    const tally = {};
    open.forEach((r) => {
      let list = r.service?.partsNeeded || [];
      if (!list.length && r.status === S.ISO_SPARES) {
        const p = productById(r.productId);
        const used = (r.service?.partsUsed || []).map((x) => x.sku);
        const next = (p?.parts || []).find((x) => !used.includes(x.sku));
        if (next) list = [{ sku: next.sku, desc: next.desc, qty: 1 }];
      }
      list.forEach((x) => {
        const k = `${x.sku} - ${x.desc}`;
        tally[k] = (tally[k] || 0) + (x.qty || 1);
      });
    });
    return Object.entries(tally).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [open, productById]);

  const oldestList = [...open].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).slice(0, 5);
  const anyFilter = centre || brand || region || tech || product;

  return (
    <div>
      <PageHeader
        eyebrow={me.role === 'manager' ? `${me.dept} department admin` : 'Super Admin'}
        title="Operations dashboard"
        desc="Real-time view of every service centre, internal and 3P: throughput, backlog age, repair time and parts demand."
        wbs={['opsDash', 'deptAdmin']}
        extra={[<Button key="e" icon={<ExportOutlined />} onClick={() => nav('/reports/export')}>Custom export</Button>]}
      />
      <Alert type="warning" showIcon style={{ marginBottom: 16 }}
        message={<span><b>Service Center Operational Dashboard - Phase 2 in the WBS.</b> <PhaseTag phase="Phase 2" style={{ marginLeft: 6 }} /></span>}
        description="At MVP go-live there are no dashboards or report exports. This preview runs on the prototype's live sample data, so it reacts to anything you do in the other roles." />

      <Card size="small" style={{ marginBottom: 16 }}>
        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} sm={12} lg={5}><Select allowClear placeholder="Service centre" value={centre} onChange={setCentre} style={{ width: '100%' }} options={state.centres.map((c) => ({ value: c.id, label: c.name }))} /></Col>
          <Col xs={24} sm={12} lg={4}><Select allowClear placeholder="Brand" value={brand} onChange={setBrand} style={{ width: '100%' }} options={[...new Set(state.products.map((p) => p.brand))].map((b) => ({ value: b, label: b }))} /></Col>
          <Col xs={24} sm={12} lg={4}><Select allowClear placeholder="Region" value={region} onChange={setRegion} style={{ width: '100%' }} options={[...new Set(Object.values(REGION_OF))].map((x) => ({ value: x, label: x }))} /></Col>
          <Col xs={24} sm={12} lg={4}><Select allowClear placeholder="Technician" value={tech} onChange={setTech} style={{ width: '100%' }} options={techs.map((t) => ({ value: t.id, label: t.name }))} /></Col>
          <Col xs={24} sm={16} lg={5}><Select allowClear showSearch optionFilterProp="label" placeholder="Product" value={product} onChange={setProduct} style={{ width: '100%' }} options={state.products.map((p) => ({ value: p.id, label: `${p.brand} ${p.name}` }))} /></Col>
          <Col xs={24} sm={8} lg={2}><Button block icon={<ReloadOutlined />} disabled={!anyFilter} onClick={() => { setCentre(null); setBrand(null); setRegion(null); setTech(null); setProduct(null); }}>Clear</Button></Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={8} xl={{ flex: '20%' }}><MetricCard label="Open RMAs" value={open.length} sub="Pending approval to awaiting customer" tone="primary" icon={<InboxOutlined />} /></Col>
        <Col xs={12} md={8} xl={{ flex: '20%' }}><MetricCard label="Oldest open RMA" value={oldestOpen ? `${daysSince(oldestOpen.createdAt)} d` : '-'} sub={oldestOpen ? `${oldestOpen.rmaNo || oldestOpen.reqNo} · ${oldestOpen.productName}` : 'Nothing open'} icon={<HistoryOutlined />} tone={oldestOpen && daysSince(oldestOpen.createdAt) > 20 ? 'neg' : 'neutral'} onClick={oldestOpen ? () => nav(`/rmas/${oldestOpen.id}`) : undefined} /></Col>
        <Col xs={12} md={8} xl={{ flex: '20%' }}><MetricCard label="Oldest unit" value={oldestUnit ? `${dayjs().diff(dayjs(oldestUnit.d.built), 'month')} mo` : '-'} sub={oldestUnit ? `${oldestUnit.r.productName}, built ${dayjs(oldestUnit.d.built).format('MMM YYYY')}` : 'No valid serials'} icon={<FieldTimeOutlined />} /></Col>
        <Col xs={12} md={12} xl={{ flex: '20%' }}><MetricCard label="Avg repair time" value={fmtHours(avgRepair)} sub={`With Technician to Complete · ${timed.length} unit(s)`} icon={<ClockCircleOutlined />} /></Col>
        <Col xs={24} md={12} xl={{ flex: '20%' }}><MetricCard label="Completed (30 days)" value={completed30.length} sub="Date Completed in the last 30 days" icon={<CheckCircleOutlined />} tone="pos" /></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}><HBarChart title="RMAs by status" subtitle="All RMAs matching the filters" data={byStatus} labelWidth={200} /></Col>
        <Col xs={24} lg={12}><HBarChart title="Open RMAs per service centre" subtitle="Includes pending approval and awaiting delivery" data={perCentre} /></Col>
        <Col xs={24} lg={12}><HBarChart title="Average repair time per technician" subtitle="Hours on the repair clock, completed units only" data={repairPerTech} format={fmtHours} /></Col>
        <Col xs={24} lg={12}><HBarChart title="Units completed per technician" subtitle="All completed RMAs matching the filters" data={completedPerTech} /></Col>
        <Col xs={24} lg={12}><HBarChart title="Parts needed across open units" subtitle="Back-ordered parts for planning (units awaiting spares)" data={partsNeeded} labelWidth={230} emptyText="No parts on back order" /></Col>
        <Col xs={24} lg={12}>
          <Card title="Oldest open RMAs" style={{ height: '100%' }}>
            {oldestList.length ? oldestList.map((r) => (
              <div key={r.id} className="file-row" style={{ cursor: 'pointer' }} onClick={() => nav(`/rmas/${r.id}`)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{r.rmaNo || r.reqNo} · {r.productName}</div>
                  <div className="muted small">{centreById(r.serviceCentreId)?.name?.replace('inMusic ', '')} · raised {fmtDate(r.createdAt)}{r.techId ? ` · ${userById(r.techId)?.name}` : ''}</div>
                </div>
                <Space size={8} wrap><StatusTag status={r.status} /><HeatDays from={r.dateReceived || r.createdAt} /></Space>
              </div>
            )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing open" />}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
