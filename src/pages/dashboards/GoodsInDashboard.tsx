// Goods-in home: what is on its way to the centre, what came in today and what still needs a technician.
// No costs, repair data or product database here (row 29), only the product name.
import { Button, Card, Col, Flex, Row, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ArrowRightOutlined, ScanOutlined, WarningOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router';
import { useStore } from '../../store/StoreContext';
import { centresOf } from '../../store/scope';
import type { Rma } from '../../data/types';
import { DaysHeat, EmptyState, PageHeader, PhoneTable } from '../../components/common';
import StatusCount from '../../design/base/components/StatusCount';
import { useDesign } from '../../design/base/components/DesignProvider';
import { dayjs, fmtAgo, plural } from '../../lib/format';

const ref = (r: Rma) => r.rmaNo || r.reqNo;

function CheckResult({ r }: { r: Rma }) {
  if (!r.received) return <span className="small muted">Not checked yet</span>;
  const n = r.received.discrepancies.length;
  return n
    ? <Tooltip title={r.received.discrepancies.join('; ')}><span className="small nowrap"><WarningOutlined style={{ color: 'var(--ant-color-warning)' }} /> {plural(n, 'difference')}</span></Tooltip>
    : <span className="small nowrap"><CheckCircleOutlined style={{ color: 'var(--ant-color-success)' }} /> Matches</span>;
}

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function GoodsInDashboard() {
  const { db, me, centreById, userById } = useStore();
  const { gap } = useDesign();
  const nav = useNavigate();
  if (!me) return null;

  const mine = centresOf(db, me);
  const atMine = (r: Rma) => mine.length === 0 || mine.includes(r.serviceCentreId);
  const centreNames = mine.map((id) => centreById(id)?.name).filter(Boolean).join(', ') || 'all service centres';
  const today = dayjs().startOf('day');
  const weekAgo = dayjs().subtract(7, 'day');

  const expected = db.rmas.filter((r) => r.status === 'APPROVED' && atMine(r))
    .sort((a, b) => (a.approvedAt || '').localeCompare(b.approvedAt || ''));
  const waiting = db.rmas.filter((r) => r.status === 'RECEIVED' && r.kind === 'customer' && atMine(r) && !r.techId)
    .sort((a, b) => (a.dateReceived || '').localeCompare(b.dateReceived || ''));
  const todays = db.rmas.filter((r) => r.kind === 'customer' && atMine(r) && r.dateReceived && dayjs(r.dateReceived).isAfter(today))
    .sort((a, b) => (b.dateReceived || '').localeCompare(a.dateReceived || ''));
  const diffsWeek = db.rmas.filter((r) => atMine(r) && r.received && r.received.discrepancies.length > 0 && dayjs(r.received.at).isAfter(weekAgo));

  const openGoodsIn = (r: Rma) => nav(`/goods-in?rma=${r.id}`);

  const expectedCols: ColumnsType<Rma> = [
    { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{ref(r)}</span> },
    { title: 'Product', key: 'product', width: 240, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 230 }}>{r.brand} {r.productName}</div> },
    { title: 'Organisation', key: 'org', width: 200, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 190 }}>{r.orgName}</div> },
    {
      title: 'Courier and tracking', key: 'courier', width: 230,
      render: (_, r) => r.trackingNo
        ? <div style={{ lineHeight: 1.3 }}><div className="small">{centreById(r.serviceCentreId)?.courier} collection</div><div className="mono small muted">{r.trackingNo}</div></div>
        : <span className="small muted">Sender's own courier</span>,
    },
    { title: <Tooltip title="Days since the RMA was approved. 30 days = full bar.">Days</Tooltip>, key: 'days', width: 110, render: (_, r) => <DaysHeat from={r.approvedAt || r.createdAt} /> },
  ];

  const waitingCols: ColumnsType<Rma> = [
    { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{ref(r)}</span> },
    { title: 'Product', key: 'product', width: 240, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 230 }}>{r.brand} {r.productName}</div> },
    { title: 'Received', key: 'rec', width: 190, render: (_, r) => <span className="small">{fmtAgo(r.dateReceived)}{r.receivedBy ? ` by ${r.receivedBy}` : ''}</span> },
    { title: 'Check', key: 'check', width: 150, render: (_, r) => <CheckResult r={r} /> },
    { title: '', key: 'go', width: 140, align: 'right', render: (_, r) => <Button size="small" icon={<ArrowRightOutlined />} onClick={(e) => { e.stopPropagation(); openGoodsIn(r); }}>{r.received ? 'Book it' : 'Check it'}</Button> },
  ];

  const todayCols: ColumnsType<Rma> = [
    { title: 'RMA', key: 'ref', width: 170, render: (_, r) => <span className="rma-ref">{ref(r)}</span> },
    { title: 'Product', key: 'product', width: 230, render: (_, r) => <div className="ellipsis" style={{ maxWidth: 220 }}>{r.brand} {r.productName}</div> },
    { title: 'Time', key: 'time', width: 90, render: (_, r) => <span className="small nowrap">{dayjs(r.dateReceived).format('HH:mm')}</span> },
    { title: 'Received by', key: 'by', width: 150, render: (_, r) => <span className="small">{r.receivedBy || '-'}</span> },
    { title: 'Check', key: 'check', width: 140, render: (_, r) => <CheckResult r={r} /> },
    { title: 'Location', key: 'loc', width: 100, render: (_, r) => <span className="small">{r.location || '-'}</span> },
    { title: 'Technician', key: 'tech', width: 150, render: (_, r) => <span className="small">{userById(r.techId)?.name || 'Not yet'}</span> },
  ];

  const counts = [
    { key: 'expected', label: 'Expected parcels', n: expected.length, tone: 'processing', hint: 'Approved and on the way', go: () => scrollTo('gi-expected') },
    { key: 'today', label: 'Received today', n: todays.length, tone: 'success', hint: 'Scanned in since midnight', go: () => scrollTo('gi-today') },
    { key: 'waiting', label: 'Waiting for a technician', n: waiting.length, tone: waiting.length ? 'warning' : 'default', hint: 'Received but not booked to a technician', go: () => scrollTo('gi-waiting') },
    { key: 'diffs', label: 'Differences this week', n: diffsWeek.length, tone: diffsWeek.length ? 'error' : 'default', hint: 'Units that did not match the request; the CX team reviews them' },
  ] as const;

  return (
    <>
      <PageHeader
        title="Expected & received"
        desc={`Parcels on their way to ${centreNames}, what came in today and what still needs a technician.`}
        extra={<Button type="primary" icon={<ScanOutlined />} onClick={() => nav('/goods-in')}>Scan a parcel</Button>}
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          {counts.map((c) => (
            <Col xs={24} sm={12} lg={6} key={c.key}>
              <StatusCount label={c.label} value={c.n} tone={c.tone} hint={c.hint} onClick={'go' in c ? c.go : undefined} />
            </Col>
          ))}
        </Row>

        <div id="gi-expected">
          <Card title="Expected" extra={<span className="small muted">{plural(expected.length, 'parcel')}, oldest first</span>}>
            <PhoneTable<Rma> keep={['ref', 'product', 'courier']}
              rowKey="id" size="middle" columns={expectedCols} dataSource={expected}
              rowClassName={() => 'is-clickable'} onRow={(r) => ({ onClick: () => openGoodsIn(r) })}
              pagination={expected.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
              locale={{ emptyText: <EmptyState text="No parcels are on their way right now." /> }}
            />
          </Card>
        </div>

        <div id="gi-waiting">
          <Card title="Received, no technician yet" extra={<span className="small muted">Open one to check it or book it</span>}>
            <PhoneTable<Rma> keep={['ref', 'product', 'go']}
              rowKey="id" size="middle" columns={waitingCols} dataSource={waiting}
              rowClassName={() => 'is-clickable'} onRow={(r) => ({ onClick: () => openGoodsIn(r) })}
              pagination={waiting.length > 6 ? { pageSize: 6, showSizeChanger: false } : false}
              locale={{ emptyText: <EmptyState text="Every received unit has a technician." /> }}
            />
          </Card>
        </div>

        <div id="gi-today">
          <Card title="Today's receipts">
            <PhoneTable<Rma> keep={['ref', 'time', 'tech']}
              rowKey="id" size="middle" columns={todayCols} dataSource={todays}
              rowClassName={() => 'is-clickable'} onRow={(r) => ({ onClick: () => openGoodsIn(r) })}
              pagination={todays.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
              locale={{ emptyText: <EmptyState text="Nothing received yet today." action={<Button icon={<ScanOutlined />} onClick={() => nav('/goods-in')}>Scan a parcel</Button>} /> }}
            />
          </Card>
        </div>
      </Flex>
    </>
  );
}
