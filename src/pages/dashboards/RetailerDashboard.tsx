// The retail partner's first screen: what its rights mean, what needs a reply, and its latest RMAs.
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Col, Flex, Row, Tooltip } from 'antd';
import { PlusOutlined, CloudUploadOutlined, ArrowRightOutlined, ExclamationCircleOutlined, CloseCircleOutlined, MessageOutlined } from '@ant-design/icons';
import { useStore } from '../../store/StoreContext';
import { orgOf } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import StatusCount, { type StatusTone } from '../../design/base/components/StatusCount';
import ParkedWork from '../../components/ParkedWork';
import { RmaTable } from '../../components/rma';
import { EmptyState, RmaStatus } from '../../components/common';
import type { Rma, StatusKey } from '../../data/types';
import { daysSince, fmtAgo } from '../../lib/format';

const COUNTS: { key: string; label: string; statuses: StatusKey[]; tone: StatusTone; hint: string }[] = [
  { key: 'wait', label: 'Waiting for approval', statuses: ['PENDING'], tone: 'default', hint: 'With an inMusic CX agent for a decision' },
  { key: 'ship', label: 'On the way to inMusic', statuses: ['APPROVED'], tone: 'processing', hint: 'Approved, not yet received at the service centre' },
  { key: 'repair', label: 'In repair', statuses: ['RECEIVED', 'WITH_TECH', 'ISO_SPARES'], tone: 'processing', hint: 'Received, on the bench or waiting for parts' },
  { key: 'reply', label: 'Needs your reply', statuses: ['ESTIMATE', 'AWAIT_CUST', 'ISO_INFO'], tone: 'warning', hint: 'An estimate or a question from inMusic is waiting for you' },
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

interface Attention { rma: Rma; icon: ReactNode; title: string; text: string; action: string }

export default function RetailerDashboard() {
  const { db, me, rmas } = useStore();
  const nav = useNavigate();
  const { gap } = useDesign();
  if (!me) return null;
  const org = orgOf(db, me);
  const mine = rmas();
  const first = me.name.split(/\s+/)[0];

  const lastPublicNote = (r: Rma) => [...r.notesThread].reverse().find((n) => n.visibility === 'public' && n.role !== 'retailer')?.text;
  const attention: Attention[] = [
    ...mine.filter((r) => r.status === 'ESTIMATE').map((r) => ({
      rma: r, icon: <ExclamationCircleOutlined style={{ color: 'var(--ant-color-warning)' }} />, title: 'Estimate to answer',
      text: 'The technician sent a repair estimate. Accept or decline it so the repair can go on.', action: 'Answer estimate',
    })),
    ...mine.filter((r) => r.status === 'AWAIT_CUST' || r.status === 'ISO_INFO').map((r) => ({
      rma: r, icon: <MessageOutlined style={{ color: 'var(--ant-color-warning)' }} />, title: 'inMusic needs information',
      text: lastPublicNote(r) || 'The service team asked for more information before it can continue.', action: 'Reply',
    })),
    ...mine.filter((r) => r.status === 'DECLINED' && daysSince(r.lastUpdated) <= 30).map((r) => ({
      rma: r, icon: <CloseCircleOutlined style={{ color: 'var(--ant-color-error)' }} />, title: `Declined ${fmtAgo(r.lastUpdated)}`,
      text: r.declineReason || 'See the RMA for the reason.', action: 'See why',
    })),
  ];
  const recent = [...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  const canRaise = !!org?.returnRights;
  const noRights = 'Your organisation has no return rights, so it cannot raise RMAs.';
  const rights: string[] = [];
  if (!org) rights.push('Your account is not linked to a partner organisation yet. Ask inMusic CX to link it.');
  else if (!org.returnRights) rights.push('Your organisation cannot raise RMAs at the moment. You can still follow your existing RMAs and use the product library.');
  else {
    rights.push(org.repairRights
      ? 'Repair rights are on: requests that pass the checks are approved at once, with the RMA number and paperwork straight away.'
      : 'Every request goes to an inMusic CX agent for approval. You are emailed as soon as it is decided.');
    if (org.labelEligible) rights.push('inMusic pays the courier collection: the label comes with the approval.');
  }

  return (
    <Flex vertical gap={24}>
      <div className="hero">
        <Flex justify="space-between" align="flex-start" gap={16} wrap>
          <div style={{ minWidth: 0, flex: '1 1 420px' }}>
            <div className="eyebrow">{org ? `${org.name} · retail partner` : 'Retail partner'}</div>
            <h1>{greeting()}, {first}</h1>
            <div className="sub">
              {rights.map((t) => <div key={t}>{t}</div>)}
              {org?.brands.length ? <div style={{ marginTop: 6 }}>Brands you can return: {org.brands.join(', ')}.</div> : null}
            </div>
          </div>
          <Flex gap={8} wrap>
            <Tooltip title={canRaise ? undefined : noRights}>
              <Button icon={<CloudUploadOutlined />} disabled={!canRaise} onClick={() => nav('/rma/bulk')}>Bulk upload</Button>
            </Tooltip>
            <Tooltip title={canRaise ? undefined : noRights}>
              <Button type="primary" icon={<PlusOutlined />} disabled={!canRaise} onClick={() => nav('/rma/new')}>New RMA request</Button>
            </Tooltip>
          </Flex>
        </Flex>
      </div>

      <ParkedWork />

      <Row gutter={[gap, gap]}>
        {COUNTS.map((c) => (
          <Col xs={24} sm={12} lg={6} key={c.key}>
            <StatusCount label={c.label} hint={c.hint} tone={c.tone}
              value={mine.filter((r) => c.statuses.includes(r.status)).length}
              onClick={() => nav(`/rmas?status=${c.statuses.join(',')}`)} />
          </Col>
        ))}
      </Row>

      <Card title="Needs your attention" extra={attention.length ? <span className="muted small">{attention.length} to look at</span> : null}>
        {attention.length ? (
          <Flex vertical gap={6}>
            {attention.map((a) => (
              <Flex key={`${a.rma.id}-${a.title}`} justify="space-between" align="center" gap={12} wrap className="clickable-row"
                role="link" tabIndex={0} onClick={() => nav(`/rmas/${a.rma.id}`)}
                onKeyDown={(e) => { if (e.key === 'Enter') nav(`/rmas/${a.rma.id}`); }}>
                <Flex gap={10} align="baseline" style={{ minWidth: 0, flex: '1 1 420px' }}>
                  {a.icon}
                  <div style={{ minWidth: 0 }}>
                    <div><b>{a.title}</b> <span className="muted small">· {a.rma.rmaNo || a.rma.reqNo} · {a.rma.productName}{a.rma.customerRef ? ` · your ref ${a.rma.customerRef}` : ''}</span></div>
                    <div className="small copy">{a.text}</div>
                  </div>
                </Flex>
                <Flex gap={12} align="center">
                  <RmaStatus status={a.rma.status} b2b />
                  <Button size="small" onClick={(e) => { e.stopPropagation(); nav(`/rmas/${a.rma.id}`); }}>{a.action}</Button>
                </Flex>
              </Flex>
            ))}
          </Flex>
        ) : <EmptyState text="Nothing needs you right now. Estimates, questions from inMusic and declined requests show here." />}
      </Card>

      <Card title="Recent RMAs" extra={<Button type="link" onClick={() => nav('/rmas')}>See all <ArrowRightOutlined /></Button>}>
        <RmaTable rows={recent} audience="partner" compact pageSize={5} onOpen={(r) => nav(`/rmas/${r.id}`)}
          emptyText={canRaise ? 'No RMAs yet. Raise your first request with New RMA request.' : 'No RMAs yet.'} />
      </Card>
    </Flex>
  );
}
