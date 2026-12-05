// Repair or credit: for open and recent repairs, the cost of repair (parts at spare-part cost plus labour at the
// territory rate) against the product's trade price, a flag past the limit and the recommendation.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Col, Flex, Grid, Row, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TooltipContentProps } from 'recharts';
import { Bar, BarChart, CartesianGrid, Rectangle, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { useViewState } from '../../store/useViewState';
import { useDesign } from '../../design/base/components/DesignProvider';
import StatusCount from '../../design/base/components/StatusCount';
import { EmptyState, Kv, PageHeader, RmaStatus, PhoneTable } from '../../components/common';
import { LABOUR_RATE_USD, REPAIR_COST_LIMIT, TECH_OPEN, TERRITORIES } from '../../data/constants';
import type { Product, Rma, Territory } from '../../data/types';
import { territoryOf } from '../../lib/rules';
import { daysSince, money, plural } from '../../lib/format';

interface Job {
  id: string;
  ref: string;
  r: Rma;
  product?: Product;
  territory: Territory;
  rate: number;
  parts: number;
  labourMins: number;
  labourBasis: 'logged' | 'repair clock';
  labour: number;
  cost: number;
  trade: number;
  share: number | null;
  over: boolean;
}

type View = 'all' | 'credit' | 'repair';
const LIMIT_PCT = Math.round(REPAIR_COST_LIMIT * 100);
const pct = (v: number | null) => (v === null ? '-' : `${Math.round(v * 100)}%`);

export default function Margin() {
  const { rmas, productById, centreById } = useStore();
  const { gap } = useDesign();
  const { token } = theme.useToken();
  const screens = Grid.useBreakpoint();
  const nav = useNavigate();
  const [view, setView] = useViewState<View>('margin.view', 'all');
  const [now] = useState(() => Date.now());

  const jobs: Job[] = rmas()
    .filter((r) => r.kind === 'customer')
    .filter((r) => TECH_OPEN.includes(r.status) || (r.status === 'COMPLETE' && !!r.dateCompleted && daysSince(r.dateCompleted) <= 60))
    .map((r) => {
      const product = productById(r.productId);
      const centre = centreById(r.serviceCentreId);
      const territory = territoryOf(centre?.country || r.country);
      const rate = LABOUR_RATE_USD[territory];
      const lines = [...r.service.partsUsed, ...r.service.partsNeeded];
      const parts = lines.reduce((s, l) => s + l.qty * (product?.parts.find((x) => x.sku === l.sku)?.cost || 0), 0);
      const running = r.repairStartedAt ? Math.max(0, (now - new Date(r.repairStartedAt).getTime()) / 1000) : 0;
      const clockMins = Math.round((r.repairSeconds + running) / 60);
      const labourMins = r.service.labourMins || clockMins;
      const labour = (labourMins / 60) * rate;
      const cost = parts + labour;
      const trade = product?.sap.tradePrice || 0;
      const share = trade > 0 ? cost / trade : null;
      return {
        id: r.id, ref: r.rmaNo || r.reqNo, r, product, territory, rate, parts, labourMins,
        labourBasis: r.service.labourMins ? 'logged' as const : 'repair clock' as const,
        labour, cost, trade, share, over: share !== null && share > REPAIR_COST_LIMIT,
      };
    })
    .filter((j) => j.cost > 0)
    .sort((a, b) => (b.share ?? 0) - (a.share ?? 0));

  const credit = jobs.filter((j) => j.over);
  const repair = jobs.filter((j) => !j.over);
  const shown = view === 'credit' ? credit : view === 'repair' ? repair : jobs;
  const toggle = (v: View) => setView(view === v ? 'all' : v);
  const openJob = (id: string) => nav(`/rmas/${id}`);

  // The chart rows must not carry a `ref` field: the chart passes row fields on as props, and React reads `ref` as a ref.
  const chart = jobs.filter((j) => j.share !== null).map((j) => ({ id: j.id, rmaRef: j.ref, share: Math.round((j.share ?? 0) * 1000) / 10, over: j.over, job: j }));
  const maxShare = Math.max(LIMIT_PCT + 10, ...chart.map((d) => d.share));
  const axisTick = { fill: token.colorTextSecondary, fontSize: token.fontSizeSM };
  const warn = 'var(--ant-color-warning)';
  const base = 'var(--ds-cat-1)';

  const tip = ({ active, payload }: TooltipContentProps) => {
    const d = active ? (payload?.[0]?.payload as (typeof chart)[number] | undefined) : undefined;
    if (!d) return null;
    const j = d.job;
    return (
      <div style={{ background: token.colorBgElevated, boxShadow: token.boxShadowSecondary, borderRadius: token.borderRadius, padding: '8px 12px', color: token.colorText, maxWidth: 280 }}>
        <b>{j.ref}</b> <span style={{ color: token.colorTextSecondary }}>· {j.product?.name}</span>
        <div>Cost of repair {money(j.cost)} of {money(j.trade)} trade price: {pct(j.share)}</div>
        <div>{j.over ? <><WarningOutlined style={{ color: token.colorWarning }} /> Credit the customer</> : <><CheckCircleOutlined style={{ color: token.colorSuccess }} /> Repair</>}</div>
      </div>
    );
  };

  const columns: ColumnsType<Job> = [
    {
      title: 'RMA', key: 'ref', width: 210,
      render: (_, j) => (
        <div style={{ minWidth: 0 }}>
          <div className="rma-ref">{j.ref}</div>
          <div className="muted small ellipsis" style={{ maxWidth: 200 }}>{j.product?.name || j.r.productName}</div>
        </div>
      ),
    },
    {
      title: 'Territory', key: 'territory', width: 110,
      render: (_, j) => <div><div className="nowrap">{j.territory}</div><div className="muted small nowrap">{money(j.rate)} per hour</div></div>,
    },
    { title: 'Parts', key: 'parts', width: 90, align: 'right', render: (_, j) => money(j.parts) },
    {
      title: 'Labour', key: 'labour', width: 120, align: 'right',
      render: (_, j) => <div><div>{money(j.labour)}</div><div className="muted small nowrap">{(j.labourMins / 60).toFixed(1)} h {j.labourBasis}</div></div>,
    },
    { title: 'Cost of repair', key: 'cost', width: 120, align: 'right', sorter: (a, b) => a.cost - b.cost, render: (_, j) => <b>{money(j.cost)}</b> },
    { title: 'Trade price', key: 'trade', width: 100, align: 'right', render: (_, j) => (j.trade ? money(j.trade) : '-') },
    {
      title: 'Share', key: 'share', width: 80, align: 'right', defaultSortOrder: 'descend',
      sorter: (a, b) => (a.share ?? 0) - (b.share ?? 0), render: (_, j) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{pct(j.share)}</span>,
    },
    {
      title: 'Recommendation', key: 'rec', width: 210,
      render: (_, j) => j.over ? (
        <div>
          <div className="nowrap" style={{ fontWeight: 600 }}><WarningOutlined style={{ color: token.colorWarning }} /> Credit the customer</div>
          <div className="muted small nowrap">Over the {LIMIT_PCT}% limit</div>
        </div>
      ) : (
        <div>
          <div className="nowrap"><CheckCircleOutlined style={{ color: token.colorSuccess }} /> Repair</div>
          <div className="muted small nowrap">{j.trade ? `Within the ${LIMIT_PCT}% limit` : 'No trade price in SAP'}</div>
        </div>
      ),
    },
    { title: 'Status', key: 'status', width: 240, responsive: ['xxl'], render: (_, j) => <RmaStatus status={j.r.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Repair or credit"
        desc={`Cost of repair for open and recent repairs: parts at spare-part cost plus labour at the territory rate, against the trade price. Past ${LIMIT_PCT}% of the trade price, crediting the customer costs less than repairing.`}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Jobs costed" value={jobs.length} hint="Open repairs and repairs completed in the last 60 days" active={view === 'all'} onClick={() => setView('all')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Credit recommended" value={credit.length} tone="warning" hint={`Repair cost over ${LIMIT_PCT}% of the trade price`} active={view === 'credit'} onClick={() => toggle('credit')} />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <StatusCount label="Repair recommended" value={repair.length} tone="success" hint={`Repair cost within ${LIMIT_PCT}% of the trade price`} active={view === 'repair'} onClick={() => toggle('repair')} />
          </Col>
        </Row>

        <Flex vertical gap={gap}>
          <Card title="Cost of repair as a share of the trade price" extra={<span className="muted small">Click a bar to open the RMA</span>}>
            {chart.length ? (
              <>
                <Flex gap={16} wrap className="small" style={{ marginBottom: 12, color: token.colorTextSecondary }}>
                  <span><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: warn, marginRight: 6 }} />Over the limit: credit the customer</span>
                  <span><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: base, marginRight: 6 }} />Within the limit: repair</span>
                  <span><span aria-hidden="true" style={{ display: 'inline-block', width: 12, height: 2, background: token.colorTextSecondary, marginRight: 6, verticalAlign: 'middle' }} />Limit {LIMIT_PCT}%</span>
                </Flex>
                <div role="img" aria-label={`Share of trade price per job: ${chart.map((d) => `${d.rmaRef} ${d.share}%${d.over ? ' over the limit' : ''}`).join(', ')}`}>
                  <ResponsiveContainer width="100%" height={chart.length * 30 + 40}>
                    <BarChart data={chart} layout="vertical" margin={{ top: 16, right: 48, bottom: 4, left: 0 }}>
                      <CartesianGrid horizontal={false} stroke={token.colorBorderSecondary} />
                      <XAxis type="number" domain={[0, Math.ceil(maxShare / 10) * 10]} tickFormatter={(v: number) => `${v}%`} tick={axisTick}
                        axisLine={{ stroke: token.colorBorderSecondary }} tickLine={false} />
                      <YAxis type="category" dataKey="rmaRef" width={screens.md ? 150 : 110} tick={axisTick} axisLine={false} tickLine={false} />
                      <Tooltip content={tip} cursor={{ fill: token.colorFillTertiary }} />
                      <ReferenceLine x={LIMIT_PCT} stroke={token.colorTextSecondary} strokeWidth={1}
                        label={{ value: `Limit ${LIMIT_PCT}%`, position: 'top', fill: token.colorTextSecondary, fontSize: token.fontSizeSM }} />
                      <Bar dataKey="share" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} cursor="pointer"
                        onClick={(_, i) => { const d = chart[i]; if (d) openJob(d.id); }}
                        shape={(props) => <Rectangle {...props} fill={chart[props.index]?.over ? warn : base} />}
                        label={{ position: 'right', fill: token.colorText, fontSize: token.fontSizeSM, formatter: (v: unknown) => `${v}%` }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : <EmptyState text="No open or recent repair has parts or time logged yet." />}
          </Card>

          <Card title={view === 'credit' ? 'Jobs where credit is recommended' : view === 'repair' ? 'Jobs where repair is recommended' : 'Jobs'}
            extra={<span className="muted small">{plural(shown.length, 'job')}</span>}>
            <PhoneTable<Job> keep={['ref', 'share', 'rec']}
              rowKey="id"
              size="middle"
              columns={columns}
              dataSource={shown}
              rowClassName={() => 'is-clickable'}
              onRow={(j) => ({ onClick: () => openJob(j.id) })}
              pagination={shown.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
              scroll={{ x: 'max-content' }}
              locale={{ emptyText: <EmptyState text="No job in this group" /> }}
            />
          </Card>

          <Card title="Assumed rates">
            <p className="muted copy" style={{ marginTop: 0 }}>
              Sample values used by this view until inMusic confirms the labour rate per territory and the repair cost limit.
              Labour uses the time the technician logged, or the repair clock where no time was logged.
            </p>
            <Kv columns={2} rows={[
              ...TERRITORIES.map((t) => [`Labour rate, ${t}`, `${money(LABOUR_RATE_USD[t])} per hour (to confirm)`] as [string, string]),
              ['Repair cost limit', `${LIMIT_PCT}% of the trade price (to confirm)`],
            ]} />
          </Card>
        </Flex>
      </Flex>
    </div>
  );
}
