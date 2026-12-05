// Operations: open RMAs by stage, repair time and throughput, RMAs by status, the oldest RMAs and units on the
// shelf, and the parts needed across open units. One Filter drawer: centre, brand, region, agent, product.
import { useNavigate } from 'react-router';
import { Card, Col, Flex, Form, Grid, Row, Select, theme } from 'antd';
import type { TooltipContentProps } from 'recharts';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ClockCircleOutlined, CheckCircleOutlined, PauseCircleOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useDesign } from '../../design/base/components/DesignProvider';
import FilterDrawer from '../../design/base/components/FilterDrawer';
import StatusCount from '../../design/base/components/StatusCount';
import MetricCard from '../../design/base/components/MetricCard';
import BarList, { type BarDatum } from '../../design/base/components/BarList';
import { DaysHeat, EmptyState, FieldLabel, PageHeader, ProductCell, RmaStatus, PhoneTable } from '../../components/common';
import { OPEN_STATUSES, STATUS, TERRITORIES } from '../../data/constants';
import type { Rma, StatusKey, Territory } from '../../data/types';
import { territoryOf } from '../../lib/rules';
import { daysSince, fmtHours, plural } from '../../lib/format';

interface Filters { centres: string[]; brands: string[]; regions: Territory[]; agents: string[]; products: string[] }
const NO_FILTERS: Filters = { centres: [], brands: [], regions: [], agents: [], products: [] };
const ORDER = Object.keys(STATUS) as StatusKey[];
const IN_REPAIR: StatusKey[] = ['WITH_TECH', 'ISO_SPARES', 'ISO_INFO', 'ESTIMATE', 'AWAIT_CUST'];

interface StatusDatum { key: StatusKey; label: string; value: number }

export default function OpsDashboard() {
  const { db, rmas, productById } = useStore();
  const { gap } = useDesign();
  const { token } = theme.useToken();
  const screens = Grid.useBreakpoint();
  const nav = useNavigate();
  const [filters, setFilters] = useViewState<Filters>('ops.filters', NO_FILTERS);

  const agents = db.users.filter((u) => u.role === 'cx').map((u) => u.name);
  const rows = rmas()
    .filter((r) => !filters.centres.length || filters.centres.includes(r.serviceCentreId))
    .filter((r) => !filters.brands.length || filters.brands.includes(r.brand))
    .filter((r) => !filters.regions.length || filters.regions.includes(territoryOf(r.country)))
    .filter((r) => !filters.agents.length || filters.agents.some((a) => r.approvedBy === a || r.raisedBy === a))
    .filter((r) => !filters.products.length || filters.products.includes(r.productId));
  const activeCount = Object.values(filters).filter((v) => v.length > 0).length;

  const open = rows.filter((r) => OPEN_STATUSES.includes(r.status));
  const n = (keys: StatusKey[]) => rows.filter((r) => keys.includes(r.status)).length;
  const stages = [
    { key: 'req', label: 'Pending approval', value: n(['PENDING']), tone: 'warning' as const, hint: 'Requests waiting for a CX decision' },
    { key: 'app', label: 'Awaiting delivery', value: n(['APPROVED']), tone: 'processing' as const, hint: 'Approved, not yet at the service centre' },
    { key: 'rec', label: 'Received, not started', value: n(['RECEIVED']), tone: 'processing' as const, hint: 'On the shelf, waiting for a technician' },
    { key: 'tech', label: 'In repair', value: n(IN_REPAIR), tone: 'processing' as const, hint: 'With a technician, in isolation, estimate sent or awaiting the customer' },
  ];

  const timed = rows.filter((r) => r.status === 'COMPLETE' && r.repairSeconds > 0);
  const avgRepair = timed.length ? timed.reduce((s, r) => s + r.repairSeconds, 0) / timed.length : null;
  const done30 = rows.filter((r) => r.status === 'COMPLETE' && r.dateCompleted && daysSince(r.dateCompleted) <= 30).length;
  const spares = n(['ISO_SPARES']);
  const info = n(['ISO_INFO']);

  const byStatus: StatusDatum[] = ORDER.map((k) => ({ key: k, label: STATUS[k].label, value: rows.filter((r) => r.status === k).length }));

  const oldest = [...open].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 8);
  const shelf = open.filter((r) => r.dateReceived).sort((a, b) => (a.dateReceived || '').localeCompare(b.dateReceived || '')).slice(0, 8);

  const need = new Map<string, { desc: string; qty: number; units: Set<string> }>();
  open.forEach((r) => {
    const product = productById(r.productId);
    r.service.partsNeeded.forEach((pn) => {
      const cur = need.get(pn.sku) || { desc: product?.parts.find((x) => x.sku === pn.sku)?.desc || pn.sku, qty: 0, units: new Set<string>() };
      cur.qty += pn.qty;
      cur.units.add(r.rmaNo || r.reqNo);
      need.set(pn.sku, cur);
    });
  });
  const descCount = new Map<string, number>();
  need.forEach((v) => descCount.set(v.desc, (descCount.get(v.desc) || 0) + 1));
  const parts: BarDatum[] = [...need.entries()]
    .sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 12)
    .map(([sku, v]) => ({
      label: (descCount.get(v.desc) || 0) > 1 ? `${v.desc} (${sku})` : v.desc,
      value: v.qty,
      hint: `${sku} · needed on ${plural(v.units.size, 'unit')}: ${[...v.units].slice(0, 4).join(', ')}${v.units.size > 4 ? ' and more' : ''}`,
    }));

  const openRma = (r: Rma) => nav(`/rmas/${r.id}`);
  const labelW = screens.md ? 250 : 130;
  const axisTick = { fill: token.colorTextSecondary, fontSize: token.fontSizeSM };

  const statusTip = ({ active, payload }: TooltipContentProps) => {
    const d = active ? (payload?.[0]?.payload as StatusDatum | undefined) : undefined;
    if (!d) return null;
    return (
      <div style={{ background: token.colorBgElevated, boxShadow: token.boxShadowSecondary, borderRadius: token.borderRadius, padding: '8px 12px', color: token.colorText }}>
        <b>{d.label}</b>
        <div>{plural(d.value, 'RMA')}</div>
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        title="Operations"
        desc="Throughput and bottlenecks across the service centres: where RMAs wait, how long repairs take and which parts open units need."
        extra={
          <FilterDrawer activeCount={activeCount} onReset={() => setFilters(NO_FILTERS)}>
            <Form layout="vertical" component="div" requiredMark={false}>
              <Form.Item label={<FieldLabel hint="RMAs handled at any of these centres.">Service centre</FieldLabel>}>
                <Select mode="multiple" allowClear placeholder="All centres" value={filters.centres}
                  onChange={(v: string[]) => setFilters({ ...filters, centres: v })}
                  options={db.centres.map((c) => ({ value: c.id, label: `${c.code} - ${c.name}` }))} />
              </Form.Item>
              <Form.Item label={<FieldLabel hint="RMAs for products of these brands.">Brand</FieldLabel>}>
                <Select mode="multiple" allowClear placeholder="All brands" value={filters.brands}
                  onChange={(v: string[]) => setFilters({ ...filters, brands: v })}
                  options={[...new Set(db.products.map((p) => p.brand))].sort().map((b) => ({ value: b, label: b }))} />
              </Form.Item>
              <Form.Item label={<FieldLabel hint="RMAs from customers in these markets.">Region</FieldLabel>}>
                <Select mode="multiple" allowClear placeholder="All regions" value={filters.regions}
                  onChange={(v: Territory[]) => setFilters({ ...filters, regions: v })}
                  options={TERRITORIES.map((t) => ({ value: t, label: t }))} />
              </Form.Item>
              <Form.Item label={<FieldLabel hint="RMAs the agent raised or approved.">CX agent</FieldLabel>}>
                <Select mode="multiple" allowClear placeholder="All agents" value={filters.agents}
                  onChange={(v: string[]) => setFilters({ ...filters, agents: v })}
                  options={agents.map((a) => ({ value: a, label: a }))} />
              </Form.Item>
              <Form.Item label={<FieldLabel hint="RMAs for these products only.">Product</FieldLabel>}>
                <Select mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="All products" value={filters.products}
                  onChange={(v: string[]) => setFilters({ ...filters, products: v })}
                  options={db.products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))} />
              </Form.Item>
            </Form>
          </FilterDrawer>
        }
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          {stages.map((s) => (
            <Col xs={24} sm={12} lg={6} key={s.key}>
              <StatusCount label={s.label} value={s.value} tone={s.tone} hint={s.hint} />
            </Col>
          ))}
        </Row>
        <Row gutter={[gap, gap]}>
          <Col xs={24} md={8}>
            <MetricCard label="Average repair time" value={avgRepair === null ? '-' : fmtHours(avgRepair)} icon={<ClockCircleOutlined />}
              sub={timed.length ? `Repair clock, With Technician to Complete, ${plural(timed.length, 'repair')}` : 'No completed repairs match'} />
          </Col>
          <Col xs={24} md={8}>
            <MetricCard label="Completed in 30 days" value={done30} icon={<CheckCircleOutlined />} sub="Units finished in the last 30 days" />
          </Col>
          <Col xs={24} md={8}>
            <MetricCard label="Units in isolation" value={spares + info} icon={<PauseCircleOutlined />}
              sub={`${spares} awaiting spares · ${info} awaiting information`} />
          </Col>
        </Row>

        <Flex vertical gap={gap}>
          <Card title="RMAs by status" extra={<span className="muted small">{plural(rows.length, 'RMA')}{activeCount ? ' match the filters' : ' in total'}</span>}>
            <div role="img" aria-label={`RMAs by status: ${byStatus.map((d) => `${d.label} ${d.value}`).join(', ')}`}>
              <ResponsiveContainer width="100%" height={byStatus.length * 36 + 32}>
                <BarChart data={byStatus} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 0 }}>
                  <CartesianGrid horizontal={false} stroke={token.colorBorderSecondary} />
                  <XAxis type="number" allowDecimals={false} tick={axisTick} axisLine={{ stroke: token.colorBorderSecondary }} tickLine={false} />
                  <YAxis type="category" dataKey="label" width={labelW} tick={axisTick} axisLine={false} tickLine={false}
                    tickFormatter={(v: string) => (screens.md || v.length <= 18 ? v : `${v.slice(0, 17)}...`)} />
                  <Tooltip content={statusTip} cursor={{ fill: token.colorFillTertiary }} />
                  <Bar dataKey="value" fill="var(--ds-cat-1)" barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    <LabelList dataKey="value" position="right" fill={token.colorText} fontSize={token.fontSizeSM} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Oldest RMAs" extra={<span className="muted small">Open, by days since raised</span>}>
            <AgeTable rows={oldest} from="raised" onOpen={openRma} emptyText="No open RMAs match the filters" />
          </Card>
          <Card title="Oldest units on the shelf" extra={<span className="muted small">Received and still open</span>}>
            <AgeTable rows={shelf} from="received" onOpen={openRma} emptyText="No received units are waiting" />
          </Card>
          <Card title="Parts needed across open units" extra={<span className="muted small">Quantity still to fit</span>}>
            <BarList title="Parts needed across open units" data={parts} format={(v) => `${v} pcs`} labelWidth={260}
              emptyText="No open unit is waiting for parts" />
          </Card>
        </Flex>
      </Flex>
    </div>
  );
}

/** Oldest first, as the card says: RMA, product, status, centre (or shelf) and the age bar. */
function AgeTable({ rows, from, onOpen, emptyText }: { rows: Rma[]; from: 'raised' | 'received'; onOpen: (r: Rma) => void; emptyText: string }) {
  const { productById, centreById } = useStore();
  return (
    <PhoneTable<Rma> keep={['ref', 'status', 'centre']}
      rowKey="id"
      size="small"
      dataSource={rows}
      pagination={false}
      rowClassName={() => 'is-clickable'}
      onRow={(r) => ({ onClick: () => onOpen(r) })}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: <EmptyState text={emptyText} /> }}
      columns={[
        { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{r.rmaNo || r.reqNo}</span> },
        { title: 'Product', key: 'product', width: 240, render: (_, r) => <ProductCell product={productById(r.productId)} sub={r.orgName} /> },
        { title: 'Status', key: 'status', width: 250, render: (_, r) => <RmaStatus status={r.status} /> },
        from === 'received'
          ? { title: 'Shelf', key: 'loc', width: 140, render: (_, r) => <span className="small nowrap">{centreById(r.serviceCentreId)?.code} · {r.location || '-'}</span> }
          : { title: 'Centre', key: 'centre', width: 140, render: (_, r) => <span className="small nowrap">{centreById(r.serviceCentreId)?.code || '-'}</span> },
        {
          title: from === 'received' ? 'Days on shelf' : 'Days open', key: 'days', width: 130,
          render: (_, r) => <DaysHeat from={from === 'received' ? r.dateReceived : r.createdAt} />,
        },
      ]}
    />
  );
}
