// The retail partner's own reports: its RMAs by status, repair progress, turnaround and customer feedback.
import { useNavigate } from 'react-router';
import { App, Button, Card, Col, Flex, Progress, Row, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DownloadOutlined, ClockCircleOutlined, ThunderboltOutlined, SmileOutlined } from '@ant-design/icons';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../../store/StoreContext';
import { orgOf } from '../../store/scope';
import { useDesign } from '../../design/base/components/DesignProvider';
import MetricCard from '../../design/base/components/MetricCard';
import BarList from '../../design/base/components/BarList';
import { DaysHeat, EmptyState, PageHeader, ProductCell, RmaStatus, PhoneTable } from '../../components/common';
import { OPEN_STATUSES, STAGES, STATUS, stageIndex } from '../../data/constants';
import type { CsatPoint, Rma, StatusKey } from '../../data/types';
import { dayjs, fmtDate, plural } from '../../lib/format';
import { downloadText, toCsv } from '../../lib/csv';

const ref = (r: Rma) => r.rmaNo || r.reqNo;
const b2bLabel = (s: StatusKey) => STATUS[s].b2b || STATUS[s].label;
const monthLabel = (m: string) => (/^\d{4}-\d{2}/.test(m) ? dayjs(`${m.slice(0, 7)}-01`).format('MMM YYYY') : m);
const monthShort = (m: string) => (/^\d{4}-\d{2}/.test(m) ? dayjs(`${m.slice(0, 7)}-01`).format('MMM') : m);

export default function PartnerReports() {
  const { db, me, rmas, productById } = useStore();
  const nav = useNavigate();
  const { message } = App.useApp();
  const { gap } = useDesign();
  const org = orgOf(db, me);
  const mine = rmas().filter((r) => r.kind === 'customer');

  // Turnaround: request to complete.
  const done = mine.filter((r) => r.status === 'COMPLETE' && r.dateCompleted);
  const avgDays = done.length
    ? done.reduce((n, r) => n + Math.max(0, dayjs(r.dateCompleted).diff(dayjs(r.createdAt), 'day', true)), 0) / done.length
    : null;
  const decided = mine.filter((r) => r.autoDecision);
  const autoShare = decided.length ? decided.filter((r) => r.autoDecision?.approved).length / decided.length : null;

  // Customer satisfaction from Freshdesk feedback, last 6 months.
  const csat: CsatPoint[] = db.csat.filter((p) => p.orgId === org?.id).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  const maxScore = Math.max(0, ...csat.map((p) => p.score));
  const scale = maxScore <= 5 ? 5 : maxScore <= 10 ? 10 : 100;
  // The y-axis starts one step under the lowest month, so a change of a few tenths stays readable.
  const step = scale === 100 ? 10 : 1;
  const yMin = csat.length ? Math.max(0, Math.floor(Math.min(...csat.map((p) => p.score)) / step) * step - step) : 0;
  const fmtScore = (v: number) => (scale === 100 ? `${Math.round(v)}%` : `${v.toFixed(1)} / ${scale}`);
  const last = csat[csat.length - 1];
  const prev = csat[csat.length - 2];
  const delta = last && prev ? last.score - prev.score : null;
  const chartData = csat.map((p) => ({ month: monthShort(p.month), full: monthLabel(p.month), score: p.score, responses: p.responses }));

  // RMAs by status, in the order of the process.
  const byStatus = (Object.keys(STATUS) as StatusKey[])
    .map((s) => ({ label: b2bLabel(s), value: mine.filter((r) => r.status === s).length }))
    .filter((d) => d.value > 0);

  const open = mine.filter((r) => OPEN_STATUSES.includes(r.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const exportCsv = () => {
    const csv = toCsv<Rma>(mine, [
      { label: 'RMA number', get: (r) => r.rmaNo || '' },
      { label: 'Request', get: (r) => r.reqNo },
      { label: 'Your ref', get: (r) => r.customerRef },
      { label: 'Product', get: (r) => `${r.brand} ${r.productName}` },
      { label: 'Serial', get: (r) => r.serial },
      { label: 'Status', get: (r) => b2bLabel(r.status) },
      { label: 'Work order', get: (r) => r.workOrder },
      { label: 'Raised', get: (r) => fmtDate(r.createdAt) },
      { label: 'Approved', get: (r) => (r.approvedAt ? fmtDate(r.approvedAt) : '') },
      { label: 'Received', get: (r) => (r.dateReceived ? fmtDate(r.dateReceived) : '') },
      { label: 'Completed', get: (r) => (r.dateCompleted ? fmtDate(r.dateCompleted) : '') },
      { label: 'Decline reason', get: (r) => r.declineReason || '' },
    ]);
    const name = (org?.name || 'my').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadText(`${name}-rmas-${dayjs().format('YYYY-MM-DD')}.csv`, csv);
    message.success(`${plural(mine.length, 'RMA')} of ${org?.name || 'your organisation'} exported to CSV`);
  };

  const columns: ColumnsType<Rma> = [
    {
      title: 'RMA', key: 'ref', width: 160,
      render: (_, r) => (
        <div>
          <div className="rma-ref">{ref(r)}</div>
          <div className="muted small">{r.rmaNo ? r.reqNo : 'request'}</div>
        </div>
      ),
    },
    { title: 'Product', key: 'product', width: 220, render: (_, r) => <ProductCell product={productById(r.productId)} /> },
    { title: 'Your ref', key: 'cref', width: 130, render: (_, r) => <span className="small nowrap">{r.customerRef || '-'}</span> },
    { title: 'Status', key: 'status', width: 210, render: (_, r) => <RmaStatus status={r.status} b2b /> },
    {
      title: 'Progress', key: 'progress', width: 170,
      render: (_, r) => {
        const i = stageIndex(r.status);
        return (
          <div style={{ minWidth: 140 }} aria-label={`Stage ${i + 1} of ${STAGES.length}: ${STAGES[i].label}`}>
            <Progress percent={((i + 1) / STAGES.length) * 100} steps={STAGES.length} size="small" showInfo={false} />
            <div className="muted small nowrap">{STAGES[i].label} · {i + 1} of {STAGES.length}</div>
          </div>
        );
      },
    },
    { title: 'Days', key: 'days', width: 110, render: (_, r) => <DaysHeat from={r.dateReceived || r.createdAt} /> },
  ];

  return (
    <div>
      <PageHeader
        title="My reports"
        desc={`${org?.name || 'Your organisation'} only: your RMAs, how far each repair has got, and what your customers said.`}
        extra={
          <Tooltip title={mine.length ? undefined : 'There are no RMAs to export yet.'}>
            <Button type="primary" icon={<DownloadOutlined />} onClick={exportCsv} disabled={!mine.length}>Export my RMAs (CSV)</Button>
          </Tooltip>
        }
      />
      <Flex vertical gap={24}>
        <Row gutter={[gap, gap]}>
          <Col xs={24} sm={12} lg={8}>
            <MetricCard label="Request to complete" icon={<ClockCircleOutlined />}
              value={avgDays === null ? '-' : `${avgDays.toFixed(1)} days`}
              sub={done.length ? `Average over ${plural(done.length, 'completed RMA')}` : 'No completed RMAs yet'} />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <MetricCard label="Approved at once" icon={<ThunderboltOutlined />}
              value={autoShare === null ? '-' : `${Math.round(autoShare * 100)}%`}
              sub={decided.length ? `of ${plural(decided.length, 'request')} passed every check` : 'No requests yet'} />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <MetricCard label="Customer satisfaction" icon={<SmileOutlined />}
              value={last ? fmtScore(last.score) : '-'}
              sub={last ? `${monthLabel(last.month)}, ${plural(last.responses, 'response')}${delta !== null ? ` · ${delta >= 0 ? 'up' : 'down'} ${scale === 100 ? Math.abs(Math.round(delta)) + ' points' : Math.abs(delta).toFixed(1)} on the month before` : ''}` : 'No feedback yet'} />
          </Col>
        </Row>

        <Card title="RMAs by status" extra={<span className="muted small">{plural(mine.length, 'RMA')} in all</span>}>
          <BarList title="RMAs by status" data={byStatus} labelWidth={220} emptyText="No RMAs yet" />
        </Card>

        <Card title={`Open RMAs (${open.length})`} extra={<span className="muted small">Oldest first</span>}>
          <PhoneTable<Rma> keep={['ref', 'status', 'progress']}
            rowKey="id"
            columns={columns}
            dataSource={open}
            size="middle"
            rowClassName={() => 'is-clickable'}
            onRow={(r) => ({ onClick: () => nav(`/rmas/${r.id}`) })}
            pagination={open.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <EmptyState text="No open RMAs. Every request is complete or declined." /> }}
          />
        </Card>

        <Card title="Customer satisfaction" extra={<span className="muted small">From Freshdesk feedback · last 6 months</span>}>
          {chartData.length ? (
            <>
              <div style={{ width: '100%', height: 260 }} role="img"
                aria-label={`Customer satisfaction by month: ${chartData.map((d) => `${d.full} ${fmtScore(d.score)}`).join(', ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 12, right: 24, bottom: 4, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--ant-color-border-secondary)" strokeWidth={1} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: 'var(--ant-color-border)' }}
                      tick={{ fill: 'var(--ant-color-text-secondary)', fontSize: 12 }} />
                    <YAxis domain={[yMin, scale]} allowDecimals={scale !== 100} tickLine={false} axisLine={false} width={40}
                      tick={{ fill: 'var(--ant-color-text-secondary)', fontSize: 12 }} />
                    <ChartTooltip
                      cursor={{ stroke: 'var(--ant-color-border)', strokeWidth: 1 }}
                      content={({ active, payload }) => {
                        const d = active && payload?.length ? (payload[0].payload as (typeof chartData)[number]) : null;
                        if (!d) return null;
                        return (
                          <div style={{ background: 'var(--ant-color-bg-elevated)', color: 'var(--ant-color-text)', padding: '8px 10px', borderRadius: 8, boxShadow: 'var(--ant-box-shadow-secondary)' }}>
                            <div style={{ fontWeight: 600 }}>{d.full}</div>
                            <div className="small">{fmtScore(d.score)} · {plural(d.responses, 'response')}</div>
                          </div>
                        );
                      }}
                    />
                    <Line type="monotone" dataKey="score" stroke="var(--ds-cat-1)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                      dot={{ r: 4, fill: 'var(--ds-cat-1)', stroke: 'var(--ant-color-bg-container)', strokeWidth: 2 }}
                      activeDot={{ r: 5, fill: 'var(--ds-cat-1)', stroke: 'var(--ant-color-bg-container)', strokeWidth: 2 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <Flex gap={16} wrap className="small muted" style={{ marginTop: 8 }}>
                {chartData.map((d) => <span key={d.full} className="nowrap">{d.full}: <b style={{ color: 'var(--ant-color-text)' }}>{fmtScore(d.score)}</b></span>)}
              </Flex>
            </>
          ) : <EmptyState text="No customer feedback linked from Freshdesk yet. Scores show here once your customers rate a closed ticket." />}
        </Card>
      </Flex>
    </div>
  );
}
