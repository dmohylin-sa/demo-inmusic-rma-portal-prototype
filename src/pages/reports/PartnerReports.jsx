import { Row, Col, Card, Alert, Empty } from 'antd';
import { BarChartOutlined, ClockCircleOutlined, CheckCircleOutlined, SmileOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import { PageHeader, PhaseTag } from '../../components/common.jsx';
import MetricCard from '../../components/MetricCard.jsx';
import { STATUS, OPEN_STATUSES, S } from '../../data/constants.js';
import { dayjs } from '../../lib/format.js';
import { SERIES, G } from '../../theme.js';

function Bars({ data, color }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data" />;
  return (
    <div>
      {data.map((d, i) => (
        <div className="bar-row" key={d.label}>
          <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.label}>{d.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(d.value / max) * 100}%`, background: color || SERIES[i % SERIES.length], display: 'block' }} /></span>
          <b style={{ textAlign: 'right' }}>{d.display ?? d.value}</b>
        </div>
      ))}
    </div>
  );
}

export default function PartnerReports() {
  const { me, visibleRmas, accountById } = useStore();
  const acc = accountById(me.accountId);

  if (me.role === 'distributor') {
    return (
      <div>
        <PageHeader title="My reports" desc={`Own-account reporting for ${acc?.name}.`} wbs={['partnerPortal']} extra={[<PhaseTag key="p" phase="Phase 2" />]} />
        <Alert type="info" showIcon style={{ marginBottom: 16 }} message="Phase 2 - Partner Performance Portal"
          description="Partner reports are limited to the partner's own account. Distributors do not raise RMAs with inMusic, so there is no RMA data to report on here yet; RMA visibility for distributors is an open point in the WBS." />
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Card title="Document downloads by product" extra={<PhaseTag phase="Phase 2" />} style={{ height: '100%' }}>
              <p className="small" style={{ color: G.ink2, marginTop: 0 }}>Which compliance and sales documents your team downloaded, per product and month - useful for import audits.</p>
              <Bars data={[{ label: 'Prime 4+', value: 14 }, { label: 'MPC Live II', value: 11 }, { label: 'Rane ONE', value: 6 }, { label: 'Matriarch', value: 3 }]} />
              <div className="muted small" style={{ marginTop: 8 }}>Illustrative numbers.</div>
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card title="Quarterly parts-claim reports (APAC)" extra={<PhaseTag phase="Not estimated" />} style={{ height: '100%' }}>
              <p className="small" style={{ color: G.ink2, marginTop: 0 }}>
                Approved APAC distributors claim back the cost of certain parts each quarter with a repair report for the units they serviced.
                The scope describes it; no WBS story covers it yet.
              </p>
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Not in the current estimate" />
            </Card>
          </Col>
        </Row>
      </div>
    );
  }

  const rows = visibleRmas();
  const open = rows.filter((r) => OPEN_STATUSES.includes(r.status));
  const done = rows.filter((r) => r.status === S.COMPLETE && r.dateCompleted);
  const avgTurn = done.length ? done.reduce((s, r) => s + dayjs(r.dateCompleted).diff(dayjs(r.createdAt), 'day'), 0) / done.length : 0;
  const autoShare = rows.length ? Math.round((rows.filter((r) => r.approvedBy === 'Portal (auto-approved)').length / rows.length) * 100) : 0;
  const byStatus = Object.keys(STATUS).map((k) => ({ label: STATUS[k].b2b || STATUS[k].label, value: rows.filter((r) => r.status === k).length })).filter((d) => d.value);
  const products = {};
  rows.forEach((r) => { products[r.productName] = (products[r.productName] || 0) + 1; });
  const byProduct = Object.entries(products).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const turnByProduct = Object.entries(done.reduce((m, r) => {
    const d = dayjs(r.dateCompleted).diff(dayjs(r.createdAt), 'day');
    (m[r.productName] = m[r.productName] || []).push(d);
    return m;
  }, {})).map(([label, arr]) => {
    const v = arr.reduce((s, x) => s + x, 0) / arr.length;
    return { label, value: v, display: `${v.toFixed(1)}d` };
  });

  return (
    <div>
      <PageHeader title="My reports" desc={`Own-account dashboard for ${acc?.name}: only RMAs raised for your account are counted.`} wbs={['partnerPortal']} extra={[<PhaseTag key="p" phase="Phase 2" />]} />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="Phase 2 preview - Partner Performance Portal"
        description="The whole Analytics & Reporting epic moved to Phase 2 in the WBS. This preview uses your real demo data so you can judge what partners would get." />
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}><MetricCard label="RMAs raised" value={rows.length} sub="all time" icon={<UnorderedListOutlined />} tone="primary" /></Col>
        <Col xs={12} lg={6}><MetricCard label="Open now" value={open.length} sub="not yet complete" icon={<ClockCircleOutlined />} tone="warn" /></Col>
        <Col xs={12} lg={6}><MetricCard label="Avg turnaround" value={`${avgTurn.toFixed(1)} d`} sub="raised to complete" icon={<CheckCircleOutlined />} tone="pos" /></Col>
        <Col xs={12} lg={6}><MetricCard label="Auto-approved" value={`${autoShare}%`} sub="no agent review needed" icon={<BarChartOutlined />} tone="neutral" /></Col>
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}><Card title="RMAs by status" style={{ height: '100%' }}><Bars data={byStatus} /></Card></Col>
        <Col xs={24} lg={12}><Card title="RMAs by product" style={{ height: '100%' }}><Bars data={byProduct} color={G.accent} /></Card></Col>
        <Col xs={24} lg={12}><Card title="Average turnaround by product (days)" style={{ height: '100%' }}><Bars data={turnByProduct} color={G.pink} /></Card></Col>
        <Col xs={24} lg={12}>
          <Card title={<span><SmileOutlined /> Customer satisfaction trends</span>} extra={<PhaseTag phase="Phase 2" />} style={{ height: '100%' }}>
            <p className="small" style={{ color: G.ink2, marginTop: 0 }}>Satisfaction scores from Freshdesk feedback on your tickets, by month - only if the Freshdesk survey data is linked.</p>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Needs the Freshdesk satisfaction link" />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
