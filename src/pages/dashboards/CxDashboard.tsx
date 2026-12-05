// CX dashboard: what waits for the agent now, each item one click from acting on it (B11), the parked work (B12),
// a quick RMA search and the latest Freshdesk sync (rows 42-45, 48, 53).
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Input, Row } from 'antd';
import { ApiOutlined, ArrowRightOutlined, AuditOutlined, MailOutlined, SearchOutlined, WarningOutlined } from '@ant-design/icons';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import ParkedWork from '../../components/ParkedWork';
import { useStore } from '../../store/StoreContext';
import { DaysHeat, EmptyState, ProductCell } from '../../components/common';
import type { ActivityItem, Rma } from '../../data/types';
import { dayjs, daysSince, fmtAgo, plural } from '../../lib/format';

const refOf = (r: Rma) => r.rmaNo || r.reqNo;

export default function CxDashboard() {
  const { me, rmas, productById } = useStore();
  const { gap } = useDesign();
  const nav = useNavigate();
  const [q, setQ] = useState('');

  const all = rmas();
  const pending = all.filter((r) => r.status === 'PENDING').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const awaiting = all.filter((r) => r.status === 'APPROVED');
  const diffs = all.filter((r) => r.received?.discrepancies.length && !r.received.reviewed);
  const handoffs = all.filter((r) => r.handoff && !r.handoff.processed);
  const sync = all
    .flatMap((r) => r.activity.filter((a) => a.type === 'freshdesk' || a.type === 'email').map((a) => ({ a, r })))
    .sort((x, y) => y.a.at.localeCompare(x.a.at))
    .slice(0, 8);

  const hour = dayjs().hour();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = me?.name.split(' ')[0] || '';
  const bits: string[] = [];
  if (pending.length) {
    bits.push(`${plural(pending.length, 'request')} ${pending.length === 1 ? 'waits' : 'wait'} for your decision, the oldest for ${plural(daysSince(pending[0].createdAt), 'day')}`);
  }
  const more = [diffs.length ? plural(diffs.length, 'goods-in difference') : '', handoffs.length ? plural(handoffs.length, 'hand-off') : ''].filter(Boolean);
  if (more.length) bits.push(`${more.join(' and ')} ${diffs.length + handoffs.length === 1 ? 'needs' : 'need'} a look`);
  const sentence = bits.length ? `${bits.join('; ')}.` : 'Nothing waits for you right now: the approval queue is empty and every hand-off is processed.';

  const counts = [
    { key: 'pending', label: 'Pending approval', value: pending.length, tone: 'warning', hint: 'Requests the automatic checks could not approve', to: '/queue' },
    { key: 'awaiting', label: 'Awaiting delivery', value: awaiting.length, tone: 'processing', hint: 'Approved, on the way to a service centre', to: '/rmas?status=APPROVED' },
    { key: 'diffs', label: 'Goods-in differences', value: diffs.length, tone: 'error', hint: 'Units that arrived different from the request', to: '/handoffs?tab=diffs' },
    { key: 'handoffs', label: 'Hand-offs to process', value: handoffs.length, tone: 'processing', hint: 'Replacements and credits to enter in the ERP', to: '/handoffs?tab=handoffs' },
  ];
  const search = () => nav(q.trim() ? `/rmas?q=${encodeURIComponent(q.trim())}` : '/rmas');
  const icon = (t: ActivityItem['type']) => (t === 'email' ? <MailOutlined /> : <ApiOutlined />);

  return (
    <Flex vertical gap={24}>
      <div className="hero">
        <div className="eyebrow">CX Agent · {dayjs().format('dddd D MMMM')}</div>
        <h1>{greeting}, {first}</h1>
        <p className="sub">{sentence}</p>
        <Button type="primary" size="large" icon={<AuditOutlined />} onClick={() => nav('/queue')} style={{ marginTop: 8 }}>Open approval queue</Button>
      </div>

      <ParkedWork />

      <Row gutter={[gap, gap]}>
        {counts.map((c) => (
          <Col xs={24} sm={12} lg={6} key={c.key}>
            <StatusCount label={c.label} value={c.value} tone={c.tone} hint={c.hint} onClick={() => nav(c.to)} />
          </Col>
        ))}
      </Row>

      <Card title="Find an RMA">
        <Flex gap={8} wrap>
          <Input allowClear prefix={<SearchOutlined />} value={q} onChange={(e) => setQ(e.target.value)} onPressEnter={search}
            placeholder="RMA number, serial, product, customer, ZIP or ticket" aria-label="Find an RMA" style={{ flex: '1 1 280px', maxWidth: 560 }} />
          <Button onClick={search}>Search</Button>
        </Flex>
      </Card>

      <Card title="Oldest in the queue"
        extra={pending.length ? <Button type="link" onClick={() => nav('/queue')}>See all {pending.length} <ArrowRightOutlined /></Button> : null}>
        {pending.length ? (
          <Flex vertical>
            {pending.slice(0, 5).map((r, i) => {
              const reasons = r.autoDecision?.reasons.length ? r.autoDecision.reasons : ['Manual review'];
              const open = () => nav(`/queue?id=${r.id}`);
              return (
                <div key={r.id} style={i ? { borderTop: '1px solid var(--ant-color-border-secondary)' } : undefined}>
                  <div className="clickable-row" role="button" tabIndex={0} aria-label={`Review ${r.reqNo}`} style={{ paddingBlock: 10 }}
                    onClick={open} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}>
                    <Row gutter={[16, 6]} align="middle">
                      <Col xs={24} md={9}>
                        <div className="rma-ref" style={{ marginBottom: 2 }}>{r.reqNo}</div>
                        <ProductCell product={productById(r.productId)} sub={r.proformaId ? `PROFORMA · ${r.customerName}` : r.orgName} />
                      </Col>
                      <Col xs={18} md={12}>
                        <ul className="reason-list">
                          {reasons.slice(0, 2).map((x) => <li key={x}><WarningOutlined /><span>{x}</span></li>)}
                          {reasons.length > 2 ? <li className="muted small" style={{ paddingLeft: 22 }}>and {plural(reasons.length - 2, 'more reason')}</li> : null}
                        </ul>
                      </Col>
                      <Col xs={6} md={3}><Flex justify="flex-end"><DaysHeat from={r.createdAt} /></Flex></Col>
                    </Row>
                  </div>
                </div>
              );
            })}
          </Flex>
        ) : <EmptyState text="The queue is empty: every request has a decision." />}
      </Card>

      <Card title="Recent Freshdesk sync">
        {sync.length ? (
          <Flex vertical gap={2}>
            {sync.map(({ a, r }, i) => (
              <Flex key={`${r.id}-${i}`} className="clickable-row" gap={12} align="flex-start" role="link" tabIndex={0}
                onClick={() => nav(`/rmas/${r.id}`)} onKeyDown={(e) => { if (e.key === 'Enter') nav(`/rmas/${r.id}`); }}>
                <span className="muted" style={{ marginTop: 2 }}>{icon(a.type)}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div>{a.text}</div>
                  <div className="muted small">{refOf(r)} · {r.orgName} · {fmtAgo(a.at)}</div>
                </div>
              </Flex>
            ))}
          </Flex>
        ) : <EmptyState text="No Freshdesk updates yet." />}
      </Card>
    </Flex>
  );
}
