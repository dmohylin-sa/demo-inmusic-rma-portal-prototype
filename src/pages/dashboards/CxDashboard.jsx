import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Row, Col, Card, Button, Table, Tag, Empty, Space, Input } from 'antd';
import {
  AuditOutlined, InboxOutlined, AlertOutlined, SwapOutlined, PlusCircleOutlined, UserAddOutlined,
  SearchOutlined, ApiOutlined, MailOutlined, ArrowRightOutlined,
} from '@ant-design/icons';
import { useStore } from '../../store/StoreContext.jsx';
import MetricCard from '../../components/MetricCard.jsx';
import { WbsChips, HeatDays, ProductCell } from '../../components/common.jsx';
import { S } from '../../data/constants.js';
import { fmtAgo } from '../../lib/format.js';
import { G } from '../../theme.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function CxDashboard() {
  const { state, me, productById, myNotifications } = useStore();
  const nav = useNavigate();
  const rmas = state.rmas;

  const pending = useMemo(() => rmas.filter((r) => r.status === S.PENDING).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)), [rmas]);
  const awaiting = rmas.filter((r) => r.status === S.APPROVED);
  const mismatches = rmas.filter((r) => r.received?.discrepancies?.length && !r.received?.reviewed);
  const handoffs = rmas.filter((r) => r.erpHandoff && !r.erpHandoff.processed);
  const alerts = myNotifications().slice(0, 6);

  const feed = useMemo(() => rmas
    .flatMap((r) => (r.activity || []).filter((a) => a.type === 'freshdesk' || a.type === 'email').map((a) => ({ ...a, rma: r })))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 8), [rmas]);

  return (
    <div>
      <div className="hero" style={{ marginBottom: 18 }}>
        <span className="eyebrow">CX agent console</span>
        <h1>{greeting()}, {me.name.split(' ')[0]}</h1>
        <div className="sub">
          {pending.length} request{pending.length === 1 ? '' : 's'} waiting for a decision, {mismatches.length} goods-in discrepanc{mismatches.length === 1 ? 'y' : 'ies'} to follow up
          and {handoffs.length} replace / credit hand-off{handoffs.length === 1 ? '' : 's'} to process. Every action here is synced to the Freshdesk ticket.
        </div>
        <Space wrap style={{ marginTop: 16 }}>
          <Button type="primary" icon={<AuditOutlined />} onClick={() => nav('/queue')}>Open approval queue</Button>
          <Button ghost icon={<PlusCircleOutlined />} onClick={() => nav('/rma/new')}>Raise RMA for customer</Button>
          <Button ghost icon={<UserAddOutlined />} onClick={() => nav('/proforma')}>New PROFORMA contact</Button>
        </Space>
      </div>
      <WbsChips keys={['cxAccess', 'review', 'history', 'comms', 'proforma']} style={{ marginTop: -6, marginBottom: 14 }} />

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Pending approval" value={pending.length} sub="Failed the automatic checks" tone={pending.length ? 'warn' : 'pos'} icon={<AuditOutlined />} onClick={() => nav('/queue')} /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Awaiting delivery" value={awaiting.length} sub="Approved, unit on its way" tone="primary" icon={<InboxOutlined />} onClick={() => nav('/rmas')} /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Goods-in discrepancies" value={mismatches.length} sub="Condition / accessories differ" tone={mismatches.length ? 'neg' : 'pos'} icon={<AlertOutlined />} onClick={() => nav('/alerts')} /></Col>
        <Col xs={24} sm={12} lg={6}><MetricCard label="Replace / credit hand-offs" value={handoffs.length} sub="Process in the ERP (manual in MVP)" tone={handoffs.length ? 'warn' : 'pos'} icon={<SwapOutlined />} onClick={() => nav('/alerts')} /></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={15}>
          <Card title="Approval queue - oldest first" extra={<Button type="link" onClick={() => nav('/queue')}>View all <ArrowRightOutlined /></Button>}>
            {pending.length ? (
              <Table
                className="clickable-rows"
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={pending.slice(0, 5)}
                scroll={{ x: 640 }}
                onRow={(r) => ({ onClick: () => nav(`/queue?id=${r.id}`) })}
                columns={[
                  { title: 'Request', key: 'ref', render: (_, r) => <div><b style={{ color: G.accentPressed }}>{r.reqNo}</b><div className="muted small">{r.accountName}</div></div> },
                  { title: 'Product', key: 'p', render: (_, r) => <ProductCell product={productById(r.productId)} /> },
                  {
                    title: 'Why it is queued', key: 'why',
                    render: (_, r) => (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 280 }}>
                        {(r.autoDecision?.reasons || ['Manual review']).map((x) => (
                          <Tag key={x} style={{ background: 'var(--ant-color-warning-bg)', color: 'var(--ant-color-text-heading)', border: 'none', whiteSpace: 'normal', fontSize: 11.5 }}>{x}</Tag>
                        ))}
                      </div>
                    ),
                  },
                  { title: 'Age', key: 'age', render: (_, r) => <HeatDays from={r.createdAt} /> },
                ]}
              />
            ) : <Empty description="The approval queue is clear" />}
          </Card>
        </Col>
        <Col xs={24} xl={9}>
          <Card title="Alerts for CX" extra={<Button type="link" onClick={() => nav('/alerts')}>Alerts & hand-offs</Button>} style={{ height: '100%' }}>
            {alerts.length ? alerts.map((n) => {
              const unread = !n.readBy.includes(me.id);
              return (
                <div key={n.id} onClick={() => n.rmaId && nav(`/rmas/${n.rmaId}`)}
                  style={{ display: 'flex', gap: 10, padding: '9px 10px', borderRadius: 12, cursor: n.rmaId ? 'pointer' : 'default', background: unread ? 'var(--ant-color-fill-tertiary)' : 'transparent', marginBottom: 6 }}>
                  <span className="icon-chip" style={{ width: 34, height: 34, fontSize: 15, borderRadius: 10, background: n.kind === 'mismatch' ? 'var(--ant-color-error-bg)' : n.kind === 'handoff' ? 'var(--ant-color-warning-bg)' : 'var(--ant-color-primary-bg)', color: n.kind === 'mismatch' ? 'var(--ant-color-error-text)' : n.kind === 'handoff' ? 'var(--ant-color-text-heading)' : G.accentPressed }}>
                    {n.kind === 'mismatch' ? <AlertOutlined /> : n.kind === 'handoff' ? <SwapOutlined /> : <AuditOutlined />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{n.title}</div>
                    <div className="small" style={{ color: G.ink2 }}>{n.text}</div>
                    <div className="muted small">{fmtAgo(n.at)}</div>
                  </div>
                </div>
              );
            }) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No alerts" />}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Card title={<span><ApiOutlined /> Freshdesk sync feed</span>} extra={<span className="muted small">Ticket updates and emails sent by the portal</span>}>
            {feed.map((a, i) => (
              <div key={i} onClick={() => nav(`/rmas/${a.rma.id}`)} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderTop: i ? '1px solid var(--ant-color-fill-tertiary)' : 'none', cursor: 'pointer' }}>
                <span style={{ color: a.type === 'email' ? G.accent : G.ink3, fontSize: 15, marginTop: 2 }}>{a.type === 'email' ? <MailOutlined /> : <ApiOutlined />}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.text}</div>
                  <div className="muted small">{a.rma.rmaNo || a.rma.reqNo} · {a.rma.accountName} · {fmtAgo(a.at)}</div>
                </div>
              </div>
            ))}
          </Card>
        </Col>
        <Col xs={24} lg={9}>
          <Card title="Quick actions" style={{ height: '100%' }}>
            <div className="small muted" style={{ marginBottom: 6, fontWeight: 700 }}>Look up a unit by serial, RMA or account</div>
            <Input.Search placeholder="e.g. (21)B5... or RMA-US-104566" enterButton={<SearchOutlined />} onSearch={(v) => nav(`/rmas${v ? `?q=${encodeURIComponent(v)}` : ''}`)} />
            <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
              {[
                { icon: <PlusCircleOutlined />, title: 'Raise RMA for a customer', sub: 'Phone or email request, single unit', to: '/rma/new' },
                { icon: <UserAddOutlined />, title: 'Set up a PROFORMA contact', sub: 'End user or artist with no retailer', to: '/proforma' },
                { icon: <InboxOutlined />, title: 'Bulk upload for a retailer', sub: 'CSV, same approval logic per line', to: '/rma/bulk' },
              ].map((q) => (
                <Card key={q.to} hoverable size="small" onClick={() => nav(q.to)}>
                  <Space>
                    <span className="icon-chip" style={{ width: 36, height: 36, fontSize: 16, borderRadius: 10, background: 'var(--ant-color-fill-tertiary)', color: G.accentPressed }}>{q.icon}</span>
                    <div><div style={{ fontWeight: 700 }}>{q.title}</div><div className="muted small">{q.sub}</div></div>
                  </Space>
                </Card>
              ))}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
