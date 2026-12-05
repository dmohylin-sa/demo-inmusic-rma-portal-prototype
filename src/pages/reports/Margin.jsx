import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Card, Slider, Table, Alert, Tag, Tooltip, Space, Flex } from 'antd';
import { CalculatorOutlined, WarningOutlined, PercentageOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { S } from '../../data/constants.js';
import MetricCard from '../../components/MetricCard.jsx';
import { PageHeader, PhaseTag, StatusTag, ProductCell } from '../../components/common.jsx';
import { territoryOf } from '../../lib/rules.js';
import { dayjs, money } from '../../lib/format.js';
import { G } from '../../theme.js';
import { useDesign } from '../../design/base/components/DesignProvider';

// Assumed labour rates and shipping (USD equivalents) - placeholders until inMusic supplies real ones.
const LABOUR_RATE = { US: 60, CA: 60, AU: 60, JP: 60, UK: 55, IE: 55 };
const EU_RATE = 58;
const SHIPPING = { US: 25, CA: 30, UK: 18, IE: 20 };
const EU_SHIPPING = 22;
const REPAIR_MINS = { 1: 45, 2: 120, 3: 240 }; // repairability band -> typical labour
const SERVICE = [S.RECEIVED, S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST, S.COMPLETE];

const rateFor = (country) => LABOUR_RATE[country] ?? EU_RATE;
const shipFor = (country) => SHIPPING[country] ?? EU_SHIPPING;

// Phase 2: Profitability & Margin Analysis - repair or credit?
export default function Margin() {
  const { state, productById } = useStore();
  const nav = useNavigate();
  const { gap } = useDesign();
  const [threshold, setThreshold] = useState(40);

  const rows = useMemo(() => state.rmas
    .filter((r) => SERVICE.includes(r.status) && r.productId && (r.status !== S.COMPLETE || dayjs(r.dateCompleted).isAfter(dayjs().subtract(60, 'day'))))
    .map((r) => {
      const p = productById(r.productId);
      const terr = territoryOf(r.country);
      const partLines = [...(r.service?.partsUsed || []), ...(r.service?.partsNeeded || [])];
      const partsCost = partLines.reduce((s, x) => s + (p?.parts?.find((y) => y.sku === x.sku)?.cost || 0) * (x.qty || 1), 0);
      const loggedMins = r.service?.labourMins || Math.round((r.repairSeconds || 0) / 60);
      const mins = loggedMins || REPAIR_MINS[p?.repairability || 2];
      const labour = Math.round((mins / 60) * rateFor(r.country));
      const shipping = shipFor(r.country);
      const total = partsCost + labour + shipping;
      const costPrice = p?.cost?.[terr] || 0;
      const trade = p?.trade?.[terr] || 0;
      const pct = costPrice ? Math.round((total / costPrice) * 100) : 0;
      return { r, p, terr, partsCost, mins, labourEstimated: !loggedMins, labour, shipping, total, costPrice, trade, pct, dnr: !!p?.dnr?.[terr] };
    }), [state.rmas, productById]);

  const flagged = rows.filter((x) => x.pct > threshold);
  const avgPct = rows.length ? Math.round(rows.reduce((s, x) => s + x.pct, 0) / rows.length) : 0;

  // DNR suggestion per product and territory: typical repair (repairability band) + average stocked part cost vs cost price.
  const dnrRows = state.products.map((p) => {
    const avgPart = p.parts?.length ? p.parts.reduce((s, x) => s + x.cost, 0) / p.parts.length : 0;
    const cells = ['USA', 'Canada', 'Europe', 'Japan'].map((t) => {
      const rate = t === 'Europe' ? EU_RATE : 60;
      const typical = avgPart + (REPAIR_MINS[p.repairability] / 60) * rate + (t === 'Europe' ? EU_SHIPPING : 25);
      const cost = p.cost?.[t] || 0;
      const pct = cost ? Math.round((typical / cost) * 100) : 0;
      return { t, pct, suggest: pct > threshold, current: !!p.dnr?.[t] };
    });
    return { p, cells };
  });

  const columns = [
    // Fits its card at 1440 px (UX4): the cost breakdown and prices show from 1600 px (xxl) up; below that the
    // repair cost and % of cost carry them in their tooltips.
    { title: 'RMA', key: 'ref', width: 150, render: (_, x) => <div><b style={{ color: G.accentPressed, whiteSpace: 'nowrap' }}>{x.r.rmaNo || x.r.reqNo}</b><div className="muted small">{x.terr}</div></div> },
    { title: 'Product', key: 'p', width: 210, render: (_, x) => <ProductCell product={x.p} /> },
    { title: 'Status', key: 's', width: 240, render: (_, x) => <StatusTag status={x.r.status} /> },
    { title: 'Parts', key: 'pc', align: 'right', width: 80, responsive: ['xxl'], render: (_, x) => money(x.partsCost) },
    {
      title: 'Labour', key: 'l', align: 'right', width: 100, responsive: ['xxl'],
      render: (_, x) => (
        <Tooltip title={`${x.mins} min x ${money(rateFor(x.r.country))}/h${x.labourEstimated ? ' (estimated from the repairability band - no time logged yet)' : ''}`}>
          <span>{money(x.labour)}{x.labourEstimated ? <span className="muted small"> est.</span> : null}</span>
        </Tooltip>
      ),
    },
    { title: 'Shipping', key: 'sh', align: 'right', width: 90, responsive: ['xxl'], render: (_, x) => money(x.shipping) },
    {
      title: 'Repair cost', key: 't', align: 'right', width: 120,
      render: (_, x) => <Tooltip title={`Parts ${money(x.partsCost)} + labour ${money(x.labour)}${x.labourEstimated ? ' (est.)' : ''} + shipping ${money(x.shipping)}`}><b>{money(x.total)}</b></Tooltip>,
    },
    { title: 'Cost price', key: 'c', align: 'right', width: 100, responsive: ['xxl'], render: (_, x) => money(x.costPrice) },
    { title: 'Trade price', key: 'tr', align: 'right', width: 110, responsive: ['xxl'], render: (_, x) => money(x.trade) },
    {
      title: '% of cost', key: 'pct', width: 150, sorter: (a, b) => a.pct - b.pct, defaultSortOrder: 'descend',
      render: (_, x) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} title={`Cost price ${money(x.costPrice)} · trade price ${money(x.trade)}`}>
          <div style={{ flex: 1, height: 8, background: G.bg2, borderRadius: 999, overflow: 'hidden', minWidth: 50 }}>
            <div style={{ width: `${Math.min(100, x.pct)}%`, height: '100%', background: x.pct > threshold ? G.neg : G.accent, borderRadius: 999 }} />
          </div>
          <b className="small" style={{ minWidth: 38, textAlign: 'right' }}>{x.pct}%</b>
        </div>
      ),
    },
    {
      title: 'Recommendation', key: 'rec', width: 210,
      render: (_, x) => {
        if (x.pct <= threshold) return <Tag style={{ background: G.posMuted, color: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))', border: 'none' }}>Repair</Tag>;
        const credit = !x.r.proformaId;
        return <Tag icon={<WarningOutlined />} style={{ background: G.negMuted, color: G.negPressed, border: 'none' }}>{credit ? 'Credit customer' : 'Like-for-like replacement'}</Tag>;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Repair vs credit margin"
        desc="Is a repair worth it? Repair cost from the parts used (BOM cost), logged labour at the territory rate and shipping, compared with the product's cost and trade price."
        wbs={['margin', 'productDb']}
      />
      <Flex vertical gap={24}>
        <Alert type="warning" showIcon
          title={<span><b>Profitability &amp; Margin Analysis - Phase 2 in the WBS.</b> <PhaseTag phase="Phase 2" style={{ marginLeft: 6 }} /></span>}
          description={`Assumed rates (placeholders to confirm with inMusic): labour USD 60/h in the US, Canada and Japan, 55 in the UK, 58 in the EU; shipping USD 25 US, 30 CA, 18 UK, 22 EU. All amounts in USD equivalents.`} />

        <Card>
          <div style={{ maxWidth: '75ch' }}>
            <div className="metric-label">Flag repairs that cost more than</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 6 }}>
              <div className="metric-value" style={{ color: G.accentPressed, marginTop: 0, minWidth: 80 }}>{threshold}%</div>
              <Slider style={{ flex: 1 }} min={10} max={100} step={5} value={threshold} onChange={setThreshold} tooltip={{ formatter: (v) => `${v}% of cost price` }} />
            </div>
            <div className="metric-sub">of the product&apos;s cost price in that territory. Above it, the portal recommends crediting the customer instead of repairing.</div>
          </div>
        </Card>

        <Row gutter={[gap, gap]}>
          {/* Tiles keep tile size (UX11); the flagged count is the row's one accent (UX6). */}
          <Col xs={24} sm={12} lg={6}><MetricCard label="Flagged" value={`${flagged.length} / ${rows.length}`} sub="Repairs above the threshold" tone={flagged.length ? 'neg' : 'neutral'} icon={<WarningOutlined />} /></Col>
          <Col xs={24} sm={12} lg={6}><MetricCard label="Avg repair cost" value={`${avgPct}%`} sub="of cost price, across these units" icon={<PercentageOutlined />} /></Col>
        </Row>

        <Card title="Open and recently completed repairs" extra={<span className="muted small"><CalculatorOutlined /> Read-only analysis</span>}>
          <Table className="clickable-rows" rowKey={(x) => x.r.id} size="small" columns={columns} dataSource={rows}
            pagination={rows.length > 10 ? { pageSize: 10, showSizeChanger: false } : false} scroll={{ x: 'max-content' }}
            onRow={(x) => ({ onClick: () => nav(`/rmas/${x.r.id}`) })} />
        </Card>

        <Card title="Do Not Repair suggestions per territory"
          extra={<span className="muted small">Typical repair = average stocked part + labour for the repairability band + shipping</span>}>
          <Table size="small" rowKey={(x) => x.p.id} pagination={false} dataSource={dnrRows} scroll={{ x: 820 }}
            columns={[
              { title: 'Product', key: 'p', render: (_, x) => <ProductCell product={x.p} sub={`${x.p.brand} · repairability ${x.p.repairability}`} /> },
              ...['USA', 'Canada', 'Europe', 'Japan'].map((t, i) => ({
                title: t, key: t, align: 'center',
                render: (_, x) => {
                  const c = x.cells[i];
                  return (
                    <Tooltip title={`Typical repair is ${c.pct}% of cost price. ${c.current ? 'Currently flagged DNR.' : 'Currently repairable.'}`}>
                      <Space orientation="vertical" size={2}>
                        <span className="small" style={{ fontWeight: 700 }}>{c.pct}%</span>
                        {c.suggest && !c.current ? <Tag style={{ background: G.warnMuted, color: G.warnPressed, border: 'none', marginInlineEnd: 0 }}>Suggest DNR</Tag> : null}
                        {c.current ? <Tag style={{ background: G.bgMuted, color: G.ink2, border: 'none', marginInlineEnd: 0 }}>DNR set</Tag> : null}
                        {!c.suggest && !c.current ? <span className="muted small">repair</span> : null}
                      </Space>
                    </Tooltip>
                  );
                },
              })),
            ]}
          />
          <div className="muted small" style={{ marginTop: 8 }}>Suggestions only. The Super Admin sets the DNR flag per territory on the product record.</div>
        </Card>
      </Flex>
    </div>
  );
}
